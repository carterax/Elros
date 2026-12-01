// Where a new company is in kickoff, read from its brand/ folder (never committed). Pure apart from reading files.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const KICKOFF_STEPS = [
  'agree the company brief',
  'pick and check the name',
  'build the taste library',
  'pick the design directions',
  'run the variant rounds and pick one',
  'make the logo, images and DESIGN.md',
  'build the landing page through the loop',
].map((label, i) => ({ n: i + 1, label }));

/** @param {{brief: boolean, name: boolean, references: number, keptDirections: number, pickedVariant: boolean, design: boolean, live: boolean}} s */
export function kickoffStep(s) {
  const done = [s.brief, s.name, s.references > 0, s.keptDirections > 0, s.pickedVariant, s.design, s.live];
  const i = done.indexOf(false);
  return i === -1 ? null : KICKOFF_STEPS[i];
}

const json = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };

/** @param {string} root repo root @param {boolean} siteTracked site/public/index.html is committed */
export function readKickoff(root, siteTracked) {
  const brand = join(root, 'brand');
  if (!existsSync(brand)) return null;
  const data = join(brand, 'variation-app/data');
  const refs = json(join(data, 'references.json'))?.references;
  const dirs = json(join(data, 'directions.json'))?.directions;
  return kickoffStep({
    brief: existsSync(join(brand, 'brief.md')),
    name: existsSync(join(brand, 'name.md')),
    references: Array.isArray(refs) ? refs.length : 0,
    keptDirections: Array.isArray(dirs) ? dirs.filter((d) => d?.kept === true).length : 0,
    pickedVariant: Boolean(json(join(brand, 'picks.json'))?.variant),
    design: existsSync(join(brand, 'DESIGN.md')),
    live: siteTracked,
  });
}
