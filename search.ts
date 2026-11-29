// Two-phase IDA* search (from scratch) over the coordinates in cube.ts.
import { fromFacelets, toFacelets, invertState, moveName, invMove, applyPE, flipOf, twistOf, sliceOf, permOf, fM, tM, sM, cpM, epM, spM, ftPrun, fsPrun, tsPrun, slicePrun, cpPrun, epPrun, spPrun, P2 } from './cube.ts';

let nodes = 0, budget = 0, over = false;
let best = null, bestLen = Infinity;
let n1 = 0, n2 = 0, g1c = 0, c2 = 0, g1ok = 0, minSlack = 999; // diagnostics
export function nodeStats() { return { n1, n2, g1c, c2, g1ok, minSlack, total: nodes }; }
const ordD = []; // per-depth scratch for move ordering (packed h*32+m); depth <= 24
for (let d = 0; d <= 24; d++) ordD.push(new Int32Array(18));

// Phase 2: solve within G1 (coords cp, ep, sp) to depth maxD. Path is mutated.
function dfs2(cp, ep, sp, depth, maxD, path, lastFace) {
  if (over) return false;
  if (cp === 0 && ep === 0 && sp === 0) return true;
  const h = Math.max(cpPrun[cp], epPrun[ep], spPrun[sp]);
  if (h > maxD - depth || depth === maxD) return false;
  for (let pi = 0; pi < 10; pi++) {
    const m = P2[pi], face = (m / 3) | 0;
    if (face === lastFace) continue;
    if (++nodes > budget) { over = true; return false; }
    n2++;
    path.push(m);
    if (dfs2(cpM[cp * 18 + m], epM[ep * 18 + m], spM[sp * 18 + m], depth + 1, maxD, path, face)) return true;
    path.pop();
    if (over) return false;
  }
  return false;
}

// Phase 1: DFS over (f, t, s) + cp/ep arrays, limited to depth p1max.
// At G1 states, try phase 2 with a limit that would beat the current best total.
// Records the best total in best/bestLen; always returns false (keeps searching).
function dfs1(st, depth, p1max, path, lastFace) {
  if (over) return false;
  if (st.f === 0 && st.t === 0 && st.s === 0) {
    g1c++;
    const _cp = permOf(st.cp), _ep = permOf(st.ep.slice(0, 8)), _sp = permOf(st.ep.slice(8).map((x) => x - 8));
    const _h = Math.max(cpPrun[_cp], epPrun[_ep], spPrun[_sp]);
    const _slack = (p1max - depth) - _h;
    if (_slack < minSlack) minSlack = _slack;
    const p2lim = bestLen < Infinity ? bestLen - depth - 1 : 12;
    // Only attempt phase 2 on promising G1 states (short phase-2). This keeps
    // phase 2 cheap and avoids burning the budget on hard G1 states.
    if (_h <= p2lim && _h <= 9) {
      g1ok++;
      // Single phase-2 DFS (no IDA*): finds A solution within p2lim quickly.
      const p2 = [];
      c2++;
      if (dfs2(_cp, _ep, _sp, 0, p2lim, p2, -1)) {
        best = path.concat(p2);
        bestLen = best.length;
      }
    }
    if (over) return false;
  }
  if (depth >= p1max || depth >= bestLen) return false;
  if (Math.max(ftPrun[st.f * 2187 + st.t], fsPrun[st.f * 495 + st.s], tsPrun[st.t * 495 + st.s]) > p1max - depth) return false;
  // Order moves best-first by the heuristic after the move (greedy toward G1).
  // Packed (h*32+m) into a per-depth scratch array, insertion-sorted (no allocation).
  const ord = ordD[depth];
  let n = 0;
  for (let m = 0; m < 18; m++) {
    const face = (m / 3) | 0;
    if (face === lastFace) continue;
    const nf = fM[st.f * 18 + m], nt = tM[st.t * 18 + m], ns = sM[st.s * 18 + m];
    ord[n++] = Math.max(ftPrun[nf * 2187 + nt], slicePrun[ns]) * 32 + m;
  }
  for (let i = 1; i < n; i++) {
    const v = ord[i];
    let j = i - 1;
    while (j >= 0 && ord[j] > v) { ord[j + 1] = ord[j]; j--; }
    ord[j + 1] = v;
  }
  for (let i = 0; i < n; i++) {
    const m = ord[i] & 31;
    if ((ord[i] >> 5) > p1max - depth - 1) continue;
    if (++nodes > budget) { over = true; return false; }
    n1++;
    const face = (m / 3) | 0;
    st.f = fM[st.f * 18 + m]; st.t = tM[st.t * 18 + m]; st.s = sM[st.s * 18 + m];
    applyPE(st.cp, st.ep, m);
    path.push(m);
    dfs1(st, depth + 1, p1max, path, face);
    path.pop();
    const im = invMove(m);
    st.f = fM[st.f * 18 + im]; st.t = tM[st.t * 18 + im]; st.s = sM[st.s * 18 + im];
    applyPE(st.cp, st.ep, im);
    if (over) return false;
  }
  return false;
}

// Search one oriented cube: iterate phase-1 depth limit upward (shallow G1 first),
// keeping the best total (phase-1 + phase-2). Stops at targetLen or when the
// phase-1 limit alone reaches the best total.
function searchOne(facelets, targetLen) {
  const s = fromFacelets(facelets);
  if (!s) return null;
  const st0 = { f: flipOf(s.eo), t: twistOf(s.co), s: sliceOf(s.ep), cp: s.cp.slice(), ep: s.ep.slice() };
  best = null; bestLen = Infinity;
  const h1 = Math.max(ftPrun[st0.f * 2187 + st0.t], fsPrun[st0.f * 495 + st0.s], tsPrun[st0.t * 495 + st0.s]);
  for (let p1max = h1; p1max <= 14 && !over; p1max++) {
    if (p1max >= bestLen) break;
    const st = { f: st0.f, t: st0.t, s: st0.s, cp: st0.cp.slice(), ep: st0.ep.slice() };
    dfs1(st, 0, p1max, [], -1);
    if (bestLen <= targetLen) break;
  }
  return best;
}
export { moveName };

// ---- whole-cube rotations (facelet geometry) ----
const NRM = [[0,1,0],[1,0,0],[0,0,1],[0,-1,0],[-1,0,0],[0,0,-1]];
const RGT = [[1,0,0],[0,0,-1],[1,0,0],[1,0,0],[0,0,1],[-1,0,0]];
const UP = [[0,0,-1],[0,1,0],[0,1,0],[0,0,1],[0,1,0],[0,1,0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function makeRot(fn) {
  const perm = new Array(54), faceMap = new Array(6);
  for (let f = 0; f < 6; f++) {
    const n2 = fn(NRM[f]);
    let f2 = -1;
    for (let g = 0; g < 6; g++) if (NRM[g][0] === n2[0] && NRM[g][1] === n2[1] && NRM[g][2] === n2[2]) f2 = g;
    faceMap[f] = f2;
    for (let s = 0; s < 9; s++) {
      const r = (s / 3) | 0, c = s % 3;
      const t = [RGT[f][0] * (c - 1) + UP[f][0] * (1 - r), RGT[f][1] * (c - 1) + UP[f][1] * (1 - r), RGT[f][2] * (c - 1) + UP[f][2] * (1 - r)];
      const t2 = fn(t);
      const c2 = dot(t2, RGT[f2]) + 1, r2 = 1 - dot(t2, UP[f2]);
      perm[f2 * 9 + r2 * 3 + c2] = f * 9 + s;
    }
  }
  return { perm, faceMap };
}
function rotStr(str, perm) { let out = ''; for (let i = 0; i < 54; i++) out += str[perm[i]]; return out; }
function invFaceMap(fm) { const inv = new Array(6); for (let f = 0; f < 6; f++) inv[fm[f]] = f; return inv; }

// ---- driver: 3 axes x {cube, inverse}, one shared node budget ----
const VIEWS = [
  { fn: null },
  { fn: (v) => [v[0], -v[2], v[1]] },
  { fn: (v) => [v[1], -v[0], v[2]] },
];
export function solve(facelets, par, nodeBudget) {
  n1 = 0; n2 = 0; g1c = 0; c2 = 0; g1ok = 0; minSlack = 999;
  let gb = null, gbl = Infinity;
  const per = Math.max(1, Math.floor(nodeBudget / 6)); // each view/inverse gets its own share
  for (const view of VIEWS) {
    let fl = facelets, invFace = [0, 1, 2, 3, 4, 5];
    if (view.fn) { const rot = makeRot(view.fn); fl = rotStr(facelets, rot.perm); invFace = invFaceMap(rot.faceMap); }
    for (const useInv of [false, true]) {
      let target = fl, invert = false;
      if (useInv) { const st = fromFacelets(fl); if (!st) continue; target = toFacelets(invertState(st)); invert = true; }
      nodes = 0; budget = per; over = false;
      const sol = searchOne(target, par + 1);
      if (sol) {
        let out = invert ? sol.map(invMove).reverse() : sol.slice();
        out = out.map((m) => invFace[(m / 3) | 0] * 3 + (m % 3));
        if (out.length < gbl) { gb = out; gbl = out.length; }
      }
      if (gbl <= par + 1) break;
    }
    if (gbl <= par + 1) break;
  }
  return gb;
}
