// Checks the variation app's data before the founder opens it, so a typo never shows up as a blank page.

const HEX = /^#[0-9a-f]{6}$/i;
const SLUG = /^[a-z0-9-]+$/;
const text = (v) => typeof v === 'string' && v.trim() !== '';
const list = (v) => Array.isArray(v);

/**
 * @param {{references: object, directions: object}} app the two data files
 * @param {(path: string) => boolean} fileExists checks a path relative to the app folder
 * @returns {string[]} problems in plain words, empty when fine
 */
export function checkVariationData(app, fileExists) {
  const out = [];
  const { company, categories = {}, references = [] } = app.references ?? {};
  if (!text(company)) out.push('references.json: the company name is empty.');
  for (const [k, c] of Object.entries(categories ?? {}))
    if (!text(c?.name) || !text(c?.desc) || !list(c?.vocab)) out.push(`category "${k}": needs a name, a desc and a vocab list.`);
  if (!list(references)) out.push('references.json: "references" must be a list.');
  for (const r of list(references) ? references : []) {
    const who = `reference "${r?.name ?? '?'}"`;
    for (const k of ['name', 'desc', 'brief', 'img']) if (!text(r?.[k])) out.push(`${who}: "${k}" is missing.`);
    if (!/^https?:\/\/\S+$/.test(r?.url ?? '')) out.push(`${who}: "url" must be a full web address starting with https://.`);
    if (!Object.hasOwn(categories ?? {}, r?.cat ?? '')) out.push(`${who}: category "${r?.cat}" is not one of ${Object.keys(categories).join(', ')}.`);
    if (!list(r?.tags)) out.push(`${who}: "tags" must be a list.`);
  }
  const directions = app.directions?.directions;
  if (!list(directions)) out.push('directions.json: "directions" must be a list.');
  for (const d of list(directions) ? directions : []) {
    const who = `direction "${d?.name ?? d?.id ?? '?'}"`;
    if (!SLUG.test(d?.id ?? '')) out.push(`${who}: id "${d?.id}" must be lowercase letters, numbers and dashes.`);
    for (const k of ['name', 'brief', 'img']) if (!text(d?.[k])) out.push(`${who}: "${k}" is missing.`);
    if (!list(d?.palette) || d.palette.length < 3) out.push(`${who}: needs at least 3 palette colours.`);
    for (const c of list(d?.palette) ? d.palette : []) if (!HEX.test(c)) out.push(`${who}: palette colour "${c}" is not a hex like #1a2b3c.`);
    if (!list(d?.vocab) || d.vocab.length < 3) out.push(`${who}: needs at least 3 vocabulary words.`);
    if (typeof d?.kept !== 'boolean') out.push(`${who}: "kept" must be true or false.`);
    if (!list(d?.variants)) out.push(`${who}: "variants" must be a list.`);
    for (const v of list(d?.variants) ? d.variants : [])
      if (!text(v?.file) || !fileExists(`public/${v.file.replace(/^\//, '')}`)) out.push(`${who}: variant file "${v?.file}" is not in public/.`);
  }
  return out;
}
