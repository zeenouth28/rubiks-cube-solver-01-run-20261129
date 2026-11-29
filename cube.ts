// Cubie model + coordinates for a from-scratch two-phase solver.
// Faces U,R,F,D,L,B. Move number m = face*3 + power (0 quarter, 1 half, 2 counter).
export const FACES = 'URFDLB';
const CP = [[3,0,1,2,4,5,6,7],[4,1,2,0,7,5,6,3],[1,5,2,3,0,4,6,7],[0,1,2,3,5,6,7,4],[0,2,6,3,4,1,5,7],[0,1,3,7,4,5,2,6]];
const CO = [[0,0,0,0,0,0,0,0],[2,0,0,1,1,0,0,2],[1,2,0,0,2,1,0,0],[0,0,0,0,0,0,0,0],[0,1,2,0,0,2,1,0],[0,0,1,2,0,0,2,1]];
const EP = [[3,0,1,2,4,5,6,7,8,9,10,11],[8,1,2,3,11,5,6,7,4,9,10,0],[0,9,2,3,4,8,6,7,1,5,10,11],[0,1,2,3,5,6,7,4,8,9,10,11],[0,1,10,3,4,5,9,7,8,2,6,11],[0,1,2,11,4,5,6,10,8,9,3,7]];
const EO = [[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,1,0,0,0,1,0,0,1,1,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,0,0,0,0,0,0,0,0,0],[0,0,0,1,0,0,0,1,0,0,1,1]];
// Facelet slots of each corner / edge (Kociemba net order).
const CF = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EF = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const CC = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
const EC = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
const ID8 = [0,1,2,3,4,5,6,7];
const ID12 = [0,1,2,3,4,5,6,7,8,9,10,11];

export function newState() { return { cp: ID8.slice(), co: [0,0,0,0,0,0,0,0], ep: ID12.slice(), eo: [0,0,0,0,0,0,0,0,0,0,0,0] }; }
export function cloneState(s) { return { cp: s.cp.slice(), co: s.co.slice(), ep: s.ep.slice(), eo: s.eo.slice() }; }
// Apply one basic quarter turn of face f (0..5) to state s, in place.
export function turnFace(s, f) {
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) { cp[i] = s.cp[CP[f][i]]; co[i] = (s.co[CP[f][i]] + CO[f][i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[i] = s.ep[EP[f][i]]; eo[i] = (s.eo[EP[f][i]] + EO[f][i]) % 2; }
  s.cp = cp; s.co = co; s.ep = ep; s.eo = eo;
}
// Apply move number m (face*3+power) to state s, in place.
export function applyMove(s, m) { const f = (m / 3) | 0; for (let k = 0; k <= m % 3; k++) turnFace(s, f); }
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

// Parse a 54-letter facelet string into cubie form, or null.
export function fromFacelets(str) {
  if (typeof str !== 'string' || !/^[URFDLB]{54}$/.test(str)) return null;
  for (let i = 0; i < 6; i++) if (str[9 * i + 4] !== FACES[i]) return null;
  const s = newState();
  const seenC = new Set(), seenE = new Set();
  for (let i = 0; i < 8; i++) {
    let o = 0;
    while (o < 3 && str[CF[i][o]] !== 'U' && str[CF[i][o]] !== 'D') o++;
    if (o === 3) return null;
    const a = str[CF[i][(o + 1) % 3]], b = str[CF[i][(o + 2) % 3]];
    const j = CC.findIndex((c) => c[0] === str[CF[i][o]] && c[1] === a && c[2] === b);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j); s.cp[i] = j; s.co[i] = o;
  }
  for (let i = 0; i < 12; i++) {
    const a = str[EF[i][0]], b = str[EF[i][1]];
    let j = EC.findIndex((c) => c[0] === a && c[1] === b), o = 0;
    if (j < 0) { j = EC.findIndex((c) => c[0] === b && c[1] === a); o = 1; }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j); s.ep[i] = j; s.eo[i] = o;
  }
  return s;
}
export function isSolved(s) {
  for (let i = 0; i < 8; i++) if (s.cp[i] !== i || s.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (s.ep[i] !== i || s.eo[i] !== 0) return false;
  return true;
}

// ---- coordinates ----
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040];
export const flipOf = (eo) => { let v = 0; for (let i = 0; i < 11; i++) v |= eo[i] << i; return v; };
export const twistOf = (co) => { let v = 0; for (let i = 0; i < 7; i++) v += co[i] * (3 ** i); return v; };
// Rank of the 4 slice-edge slots among 12 (edges 8..11).
export function sliceOf(ep) {
  let v = 0, k = 0;
  for (let i = 0; i < 12; i++) if (ep[i] >= 8) { v += comb(i, ++k); }
  return 494 - v; // solved (slice edges at positions 8..11) maps to 0
}
export function comb(n, k) {
  if (k < 0 || k > n) return 0;
  let v = 1;
  for (let i = 0; i < k; i++) v = (v * (n - i)) / (i + 1);
  return v | 0;
}
// Factorial rank of a permutation of 0..n-1.
export function permOf(p) {
  let v = 0;
  for (let i = 0; i < p.length - 1; i++) {
    let c = 0;
    for (let j = i + 1; j < p.length; j++) if (p[j] < p[i]) c++;
    v += c * FACT[p.length - 1 - i];
  }
  return v;
}
export function permTo(v, n, out) {
  const pool = ID12.slice(0, n);
  for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i]; out[i] = pool.splice((v / f) | 0, 1)[0]; v %= f; }
}

// ---- in-place turns (scratch, no allocation) ----
const _t = new Array(12);
export function turnIp(s, f) {
  for (let i = 0; i < 8; i++) _t[i] = s.cp[CP[f][i]];
  for (let i = 0; i < 8; i++) s.cp[i] = _t[i];
  for (let i = 0; i < 8; i++) _t[i] = (s.co[CP[f][i]] + CO[f][i]) % 3;
  for (let i = 0; i < 8; i++) s.co[i] = _t[i];
  for (let i = 0; i < 12; i++) _t[i] = s.ep[EP[f][i]];
  for (let i = 0; i < 12; i++) s.ep[i] = _t[i];
  for (let i = 0; i < 12; i++) _t[i] = (s.eo[EP[f][i]] + EO[f][i]) % 2;
  for (let i = 0; i < 12; i++) s.eo[i] = _t[i];
}
export const invMove = (m) => ((m / 3) | 0) * 3 + (2 - (m % 3));
export function applyMoveIp(s, m) { const f = (m / 3) | 0; for (let k = 0; k <= m % 3; k++) turnIp(s, f); }

// ---- decoders: index -> representative state (from identity) ----
function flipDec(i, s) { for (let k = 0; k < 11; k++) s.eo[k] = (i >> k) & 1; let p = 0; for (let k = 0; k < 11; k++) p ^= s.eo[k]; s.eo[11] = p; }
function twistDec(i, s) { let sum = 0; for (let k = 0; k < 7; k++) { s.co[k] = i % 3; sum += s.co[k]; i = (i / 3) | 0; } s.co[7] = (3 - (sum % 3)) % 3; }
function sliceDec(i, s) {
  i = 494 - i; // our index 0 is the solved set {8,9,10,11} (colex rank 494)
  const isS = new Array(12).fill(false);
  let k = 4;
  for (let pos = 11; pos >= 0 && k > 0; pos--) { const c = comb(pos, k); if (i >= c) { isS[pos] = true; i -= c; k--; } }
  let si = 0, oi = 0;
  for (let p = 0; p < 12; p++) s.ep[p] = isS[p] ? 8 + si++ : oi++;
}
function cpDec(i, s) { permTo(i, 8, s.cp); }
function epDec(i, s) { permTo(i, 8, s.ep); for (let k = 8; k < 12; k++) s.ep[k] = k; }
function spDec(i, s) { const t = [0, 0, 0, 0]; permTo(i, 4, t); for (let k = 0; k < 4; k++) s.ep[8 + k] = 8 + t[k]; }
const flipEnc = (s) => flipOf(s.eo);
const twistEnc = (s) => twistOf(s.co);
const sliceEnc = (s) => sliceOf(s.ep);
const cpEnc = (s) => permOf(s.cp);
const epEnc = (s) => permOf(s.ep.slice(0, 8));
const spEnc = (s) => permOf(s.ep.slice(8).map((x) => x - 8));

// ---- move tables: table[i*18+m] = coordinate after move m ----
function moveTable(n, dec, enc) {
  const t = new Uint16Array(n * 18);
  for (let i = 0; i < n; i++) {
    const s = newState(); dec(i, s);
    for (let m = 0; m < 18; m++) { applyMoveIp(s, m); t[i * 18 + m] = enc(s); applyMoveIp(s, invMove(m)); }
  }
  return t;
}
export const fM = moveTable(2048, flipDec, flipEnc);
export const tM = moveTable(2187, twistDec, twistEnc);
export const sM = moveTable(495, sliceDec, sliceEnc);
export const cpM = moveTable(40320, cpDec, cpEnc);
export const epM = moveTable(40320, epDec, epEnc);
export const spM = moveTable(24, spDec, spEnc);

// ---- pruning tables (BFS from solved) ----
const ALL18 = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
export const P2 = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16]; // U,U2,U',D,D2,D',R2,L2,F2,B2
function pruneTable(mt, n, moves) {
  const p = new Uint8Array(n).fill(255);
  p[0] = 0;
  const q = new Int32Array(n);
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = p[cur];
    for (const m of moves) { const ni = mt[cur * 18 + m]; if (p[ni] === 255) { p[ni] = d + 1; q[t++] = ni; } }
  }
  return p;
}
// Combined flip+twist pruning: index f*2187+t, exact distance in that space.
export const ftPrun = (() => {
  const N = 2048 * 2187, p = new Uint8Array(N).fill(255);
  p[0] = 0;
  const q = new Int32Array(N);
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = p[cur];
    const f = (cur / 2187) | 0, tw = cur % 2187, fb = f * 18, tb = tw * 18;
    for (let m = 0; m < 18; m++) {
      const ni = fM[fb + m] * 2187 + tM[tb + m];
      if (p[ni] === 255) { p[ni] = d + 1; q[t++] = ni; }
    }
  }
  return p;
})();
// Combined flip+slice and twist+slice pruning (stronger phase-1 heuristic:
// they capture the interaction between orientation and slice position).
export const fsPrun = (() => {
  const N = 2048 * 495, p = new Uint8Array(N).fill(255);
  p[0] = 0;
  const q = new Int32Array(N);
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = p[cur];
    const f = (cur / 495) | 0, s = cur % 495, fb = f * 18, sb = s * 18;
    for (let m = 0; m < 18; m++) {
      const ni = fM[fb + m] * 495 + sM[sb + m];
      if (p[ni] === 255) { p[ni] = d + 1; q[t++] = ni; }
    }
  }
  return p;
})();
export const tsPrun = (() => {
  const N = 2187 * 495, p = new Uint8Array(N).fill(255);
  p[0] = 0;
  const q = new Int32Array(N);
  let h = 0, t = 1;
  while (h < t) {
    const cur = q[h++], d = p[cur];
    const tw = (cur / 495) | 0, s = cur % 495, tb = tw * 18, sb = s * 18;
    for (let m = 0; m < 18; m++) {
      const ni = tM[tb + m] * 495 + sM[sb + m];
      if (p[ni] === 255) { p[ni] = d + 1; q[t++] = ni; }
    }
  }
  return p;
})();
export const slicePrun = pruneTable(sM, 495, ALL18);
export const cpPrun = pruneTable(cpM, 40320, P2);
export const epPrun = pruneTable(epM, 40320, P2);
export const spPrun = pruneTable(spM, 24, P2);

// ---- composed index permutations for the 18 moves (cp/ep arrays) ----
function compP(base, times) {
  const n = base.length;
  let p = Array.from({ length: n }, (_, i) => i);
  for (let k = 0; k < times; k++) { const q = new Array(n); for (let i = 0; i < n; i++) q[i] = base[p[i]]; p = q; }
  return p;
}
export const PC = [], PE = [];
for (let m = 0; m < 18; m++) { const f = (m / 3) | 0, n = (m % 3) + 1; PC.push(compP(CP[f], n)); PE.push(compP(EP[f], n)); }
// Apply move m to cp/ep arrays in place (uses module scratch _t).
export function applyPE(cp, ep, m) {
  const pc = PC[m], pe = PE[m];
  for (let i = 0; i < 8; i++) _t[i] = cp[pc[i]];
  for (let i = 0; i < 8; i++) cp[i] = _t[i];
  for (let i = 0; i < 12; i++) _t[i] = ep[pe[i]];
  for (let i = 0; i < 12; i++) ep[i] = _t[i];
}

// Serialize a cubie state to its 54-letter facelet string.
export function toFacelets(s) {
  const out = new Array(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) for (let n = 0; n < 3; n++) out[CF[i][(n + s.co[i]) % 3]] = CC[s.cp[i]][n];
  for (let i = 0; i < 12; i++) for (let n = 0; n < 2; n++) out[EF[i][(n + s.eo[i]) % 2]] = EC[s.ep[i]][n];
  return out.join('');
}
// The inverse cube state (undoes s).
export function invertState(s) {
  const t = newState();
  for (let i = 0; i < 8; i++) { t.cp[s.cp[i]] = i; t.co[s.cp[i]] = (3 - s.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { t.ep[s.ep[i]] = i; t.eo[s.ep[i]] = s.eo[i]; }
  return t;
}
