// Driver: reads <in>/<id>/cube.txt, writes <out>/<id>/solution.txt.
// Defaults are the harness paths (/input, /output); args override for local runs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { solve, moveName } from './search.ts';
const inDir = process.argv[2] || '/input';
const outDir = process.argv[3] || '/output';
const BUDGET = Number(process.argv[4] || 90000000); // per-cube node budget (90M: ~34s for 10 cubes)
for (let k = 1; k <= 10; k++) {
  const id = 'i' + String(k).padStart(3, '0');
  const facelets = readFileSync(inDir + '/' + id + '/cube.txt', 'utf8').trim();
  const sol = solve(facelets, 15, BUDGET);
  mkdirSync(outDir + '/' + id, { recursive: true });
  writeFileSync(outDir + '/' + id + '/solution.txt', sol ? sol.map(moveName).join(' ') : 'U');
}
