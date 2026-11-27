import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitCommands } from '../lib/shell.mjs';

const argvs = (line) => splitCommands(line).map((c) => c.argv);

test('cd sets the folder for the commands after it', () => {
  assert.deepEqual(splitCommands('cd app && git push origin main'), [
    { argv: ['cd', 'app'], cwd: null },
    { argv: ['git', 'push', 'origin', 'main'], cwd: 'app' },
  ]);
});

test('bash -c is opened up', () => {
  assert.ok(argvs('bash -c "git push -f"').some((a) => a.join(' ') === 'git push -f'));
});

test('sh -c, zsh -c and eval are opened up too', () => {
  for (const line of ["sh -c 'git push -f'", "zsh -c 'git push -f'", "eval 'git push -f'"])
    assert.ok(argvs(line).some((a) => a.join(' ') === 'git push -f'), line);
});

test('wrappers are dropped', () => {
  assert.deepEqual(argvs('rtk git push origin main')[0], ['git', 'push', 'origin', 'main']);
  assert.deepEqual(argvs('sudo env time nohup command git status')[0], ['git', 'status']);
});

test('leading env assignments are dropped and quotes are honoured', () => {
  assert.deepEqual(argvs('FOO=1 BAR="x y" git commit -m "a b"')[0], ['git', 'commit', '-m', 'a b']);
});

test('separators inside quotes do not split', () => {
  assert.equal(splitCommands("echo 'a && b; c | d'").length, 1);
});

test('every separator splits', () => {
  assert.deepEqual(argvs('a; b && c || d | e\nf').map((a) => a[0]), ['a', 'b', 'c', 'd', 'e', 'f']);
});

test('backslash escapes a space', () => {
  assert.deepEqual(argvs('cat my\\ file')[0], ['cat', 'my file']);
});

test('a heredoc body stays on its command', () => {
  const [cmd] = splitCommands("psql <<'SQL'\nDROP TABLE x;\nSQL");
  assert.equal(cmd.argv[0], 'psql');
  assert.match(cmd.argv.at(-1), /DROP TABLE x;/);
});

test('a later cd changes the folder again', () => {
  const cmds = splitCommands('cd a && cd b && git status');
  assert.equal(cmds.at(-1).cwd, 'a/b');
});

test('redirects do not split or leak into argv', () => {
  assert.deepEqual(argvs('git push origin main 2>&1 | tail -3')[0], ['git', 'push', 'origin', 'main']);
  assert.deepEqual(argvs('git log > out.txt')[0], ['git', 'log']);
  assert.deepEqual(argvs('npm test &> log.txt')[0], ['npm', 'test']);
});
