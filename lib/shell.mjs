// Split a shell command line into simple commands, so the guard judges
// `cd x && rtk git push origin main` the same as `git push origin main`.
// ponytail: no $(...) or backtick expansion; a guarded command hidden inside one passes. Add a scan if it ever matters.

import { homedir } from 'node:os';

const WRAPPERS = new Set(['rtk', 'command', 'env', 'sudo', 'time', 'nohup', 'exec', 'nice', 'timeout', '{', '}', 'if', 'then', 'else', 'elif', 'do', 'while', 'until', '!']);
// wrapper flags that take a value, so the value isn't mistaken for the command
const VALUE_FLAGS = { env: ['-u', '-C', '-S'], sudo: ['-u', '-g', '-h', '-p', '-C', '-U', '-r', '-t'], nice: ['-n'], timeout: ['-s', '-k'] };
const SHELLS = new Set(['bash', 'sh', 'zsh']);
const ASSIGN = /^[A-Za-z_][A-Za-z0-9_]*=/;

// One pass over the characters. Returns raw word lists, one per simple command.
function scan(line) {
  const cmds = [];
  let words = [];
  let cur = null; // the word being built, null between words
  let skipNext = false; // next word is a redirect target
  const heredocs = []; // {delim, strip, words} waiting for the next newline

  const endWord = () => {
    if (cur === null) return;
    if (skipNext) skipNext = false;
    else words.push(cur);
    cur = null;
  };
  const endCmd = () => {
    endWord();
    if (words.length) cmds.push(words);
    words = [];
  };
  const readHeredocs = (i) => {
    // i points just past a newline; consume each pending heredoc body in order
    for (const h of heredocs) {
      const body = [];
      while (i < line.length) {
        let end = line.indexOf('\n', i);
        if (end === -1) end = line.length;
        const raw = line.slice(i, end);
        i = end + 1;
        if ((h.strip ? raw.replace(/^\t+/, '') : raw) === h.delim) break;
        body.push(raw);
      }
      h.words.push(body.join('\n'));
    }
    heredocs.length = 0;
    return i;
  };

  let i = 0;
  while (i < line.length) {
    const c = line[i];
    const next = line[i + 1];

    if (c === '\\') {
      if (next === '\n') { i += 2; continue; }
      cur = (cur ?? '') + (next ?? '');
      i += 2;
      continue;
    }
    if (c === "'") {
      const end = line.indexOf("'", i + 1);
      const stop = end === -1 ? line.length : end;
      cur = (cur ?? '') + line.slice(i + 1, stop);
      i = stop + 1;
      continue;
    }
    if (c === '"') {
      let j = i + 1;
      let s = '';
      while (j < line.length && line[j] !== '"') {
        if (line[j] === '\\' && '"\\$`\n'.includes(line[j + 1])) { s += line[j + 1]; j += 2; continue; }
        s += line[j++];
      }
      cur = (cur ?? '') + s;
      i = j + 1;
      continue;
    }
    if (c === '#' && cur === null) {
      while (i < line.length && line[i] !== '\n') i++;
      continue;
    }
    if (c === ' ' || c === '\t') { endWord(); i++; continue; }
    if (c === '\n') {
      endCmd();
      i++;
      if (heredocs.length) i = readHeredocs(i);
      continue;
    }
    if (c === '<' && next === '<' && line[i + 2] !== '<') {
      endWord();
      i += 2;
      const strip = line[i] === '-';
      if (strip) i++;
      while (line[i] === ' ') i++;
      let delim = '';
      while (i < line.length && !' \t\n;&|'.includes(line[i])) {
        if (line[i] === "'" || line[i] === '"') { i++; continue; }
        delim += line[i++];
      }
      heredocs.push({ delim, strip, words });
      continue;
    }
    if (c === '>' || c === '<' || (c === '&' && next === '>')) {
      if (cur !== null && /^\d+$/.test(cur)) cur = null; // fd number like 2>
      endWord();
      i += c === '&' ? 2 : 1;
      if (line[i] === '>' || line[i] === '<') i++;
      if (line[i] === '&' && /[\d-]/.test(line[i + 1] ?? '')) { i += 2; continue; }
      skipNext = true;
      continue;
    }
    if (c === ';' || c === '|' || c === '&' || c === '(' || c === ')') {
      endCmd();
      i += (c === '|' || c === '&') && (next === c || (c === '|' && next === '&')) ? 2 : 1;
      continue;
    }
    cur = (cur ?? '') + c;
    i++;
  }
  endCmd();
  return cmds;
}

/** Expand a leading ~ and $VAR / ${VAR} the way the shell would. Unknown variables are left as they are. */
export function expandPath(p) {
  const home = homedir();
  let out = p === '~' ? home : p.startsWith('~/') ? home + p.slice(1) : p;
  out = out.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}|\$([A-Za-z_][A-Za-z0-9_]*)/g, (m, a, b) => {
    const name = a ?? b;
    if (name === 'HOME') return home;
    return process.env[name] ?? m;
  });
  return out;
}

function joinCwd(cwd, dir) {
  if (!dir || dir === '-') return cwd;
  const d = expandPath(dir);
  if (cwd === null || d.startsWith('/')) return d;
  return `${cwd}/${d}`;
}

function stripWrappers(argv) {
  for (;;) {
    if (argv.length && ASSIGN.test(argv[0])) { argv = argv.slice(1); continue; }
    if (!argv.length || !WRAPPERS.has(argv[0])) return argv;
    const w = argv[0];
    argv = argv.slice(1);
    while (argv.length && argv[0].startsWith('-') && argv[0] !== '-') argv = argv.slice((VALUE_FLAGS[w] ?? []).includes(argv[0]) ? 2 : 1);
    if (w === 'timeout' && argv.length) argv = argv.slice(1); // the duration
  }
}

/**
 * @param {string} line
 * @param {string|null} [startCwd]
 * @returns {{argv: string[], cwd: string|null}[]}
 */
export function splitCommands(line, startCwd = null) {
  const out = [];
  let cwd = startCwd;
  for (let argv of scan(line)) {
    argv = stripWrappers(argv);
    if (!argv.length) continue;
    const [name] = argv;
    if (SHELLS.has(name)) {
      const flag = argv.findIndex((a, k) => k > 0 && /^-[a-z]*c[a-z]*$/.test(a));
      if (flag !== -1 && argv[flag + 1] !== undefined) {
        out.push(...splitCommands(argv[flag + 1], cwd));
        continue;
      }
    }
    if (name === 'eval') {
      out.push(...splitCommands(argv.slice(1).join(' '), cwd));
      continue;
    }
    out.push({ argv, cwd });
    if (name === 'cd') cwd = joinCwd(cwd, argv[1] ?? '~');
  }
  return out;
}
