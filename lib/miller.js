// Miller geometry for any of the 14 lattices. Pure functions, no drawing and no
// React here, so that tests/science.test.mjs can check the results.
import { STRUCTS, latticeVectors } from './structs.js'

// Indices larger than this are not useful in a first course and draw too many planes.
export const INDEX_LIMIT = 6

export const MILLER_LATTICES = {
  groupCubic: ['sc', 'bcc', 'fcc'],
  groupTetra: ['tet_p', 'tet_i'],
  groupOrtho: ['ort_p', 'ort_i', 'ort_f', 'ort_c'],
  groupHexa: ['hex_p'],
  groupTrig: ['rho_r'],
  groupMono: ['mon_p', 'mon_c'],
  groupTricl: ['tri_p'],
}
export const MILLER_LATTICE_KEYS = Object.values(MILLER_LATTICES).flat()
export const isCubicLattice = key => MILLER_LATTICES.groupCubic.includes(key)

export const DIR_PRESETS = [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1],[-1,1,0],[2,1,0],[1,2,1]]
export const PLANE_PRESETS = [[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,0,1],[0,1,1],[1,1,1],[1,1,2],[2,1,0],[-1,1,0]]

const EPS = 1e-9
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]

export function clampIndex(value) {
  const n = Math.round(Number(value))
  return Number.isFinite(n) ? Math.max(-INDEX_LIMIT, Math.min(INDEX_LIMIT, n)) + 0 : 0
}

export function commonFactor(idx) {
  const gcd = (a,b) => (b ? gcd(b, a%b) : a)
  return idx.map(Math.abs).reduce(gcd, 0) || 1
}

// Normal of the planes (hkl), as the reciprocal lattice vector without 2 pi:
// its length is 1/d.
export function planeNormal(hkl, L) {
  const V = dot(L[0], cross(L[1], L[2]))
  const R = [cross(L[1],L[2]), cross(L[2],L[0]), cross(L[0],L[1])].map(v => v.map(x => x/V))
  return [0,1,2].map(i => hkl[0]*R[0][i] + hkl[1]*R[1][i] + hkl[2]*R[2][i])
}

// d(hkl) in units of the lattice parameter a.
export function planeSpacing(hkl, L) {
  return 1 / Math.hypot(...planeNormal(hkl, L)) / Math.hypot(...L[0])
}

// Length of [uvw] in units of the lattice parameter a.
export function directionLength(uvw, L) {
  return Math.hypot(...[0,1,2].map(i => uvw[0]*L[0][i] + uvw[1]*L[1][i] + uvw[2]*L[2][i])) / Math.hypot(...L[0])
}

// Number of equivalent directions <uvw> or planes {hkl} in a cubic lattice of
// full symmetry: all permutations and signs, (hkl) and its opposite counted apart.
export function cubicFamilySize(idx) {
  const seen = new Set()
  const [a,b,c] = idx.map(Math.abs)
  ;[[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]].forEach(p => {
    for (let s=0; s<8; s++) seen.add(p.map((x,i) => ((s>>i)&1 ? -x : x) + 0).join())
  })
  return seen.size
}

// Centred lattices: true when lattice points also lie halfway between the
// planes drawn for (hkl), so that the real spacing is d/2.
export function hasHalfwayPlanes(key, [h,k,l]) {
  const odd = n => Math.abs(n)%2 === 1
  if (key === 'bcc' || key === 'tet_i' || key === 'ort_i') return odd(h+k+l)
  if (key === 'fcc' || key === 'ort_f') return !(odd(h) === odd(k) && odd(k) === odd(l))
  if (key === 'ort_c' || key === 'mon_c') return odd(h+k)
  return false
}

// Part of the plane hx + ky + lz = n inside the box min..max (fractional
// coordinates, origin = chosen origin). Returns the corners in order, or null
// when the plane misses the box or only touches an edge or a corner.
export function planeInBox(hkl, n, min, max) {
  const corner = i => [i&1 ? max[0] : min[0], i&2 ? max[1] : min[1], i&4 ? max[2] : min[2]]
  const pts = []
  const add = p => { if (!pts.some(q => Math.hypot(p[0]-q[0], p[1]-q[1], p[2]-q[2]) < 1e-6)) pts.push(p) }
  const value = p => dot(hkl, p) - n
  for (let i=0; i<8; i++) {
    const p = corner(i), vp = value(p)
    if (Math.abs(vp) < EPS) add(p)
    for (const bit of [1,2,4]) {
      if (i & bit) continue
      const q = corner(i|bit), vq = value(q)
      if (Math.abs(vp) > EPS && Math.abs(vq) > EPS && vp*vq < 0) {
        const t = vp/(vp-vq)
        add(p.map((x,j) => x + t*(q[j]-x)))
      }
    }
  }
  if (pts.length < 3) return null
  const c = [0,1,2].map(i => pts.reduce((s,p) => s+p[i], 0)/pts.length)
  const u = pts[0].map((x,i) => x-c[i])
  const w = cross(hkl, u)
  const angle = p => { const r = p.map((x,i) => x-c[i]); return Math.atan2(dot(r,w)/Math.hypot(...w), dot(r,u)/Math.hypot(...u)) }
  return pts.sort((a,b) => angle(a)-angle(b))
}

// All planes of the family that cross the box: [{ n, points }]
export function planesInBox(hkl, min, max) {
  const lo = hkl.reduce((s,h,i) => s + Math.min(h*min[i], h*max[i]), 0)
  const hi = hkl.reduce((s,h,i) => s + Math.max(h*min[i], h*max[i]), 0)
  const out = []
  for (let n=Math.ceil(lo-EPS); n<=Math.floor(hi+EPS); n++) {
    const points = planeInBox(hkl, n, min, max)
    if (points) out.push({ n: n+0, points })
  }
  return out
}

// The single plane shown by default: n = 1, the plane next to the origin, which
// defines the intercepts a/h, b/k, c/l. If it does not cross the cell (negative
// index), the nearest plane of the same family that does.
export function firstPlane(hkl, min, max) {
  const all = planesInBox(hkl, min, max)
  return all.sort((a,b) => Math.abs(a.n-1)-Math.abs(b.n-1) || b.n-a.n)[0] || null
}

// The corner to use as origin so that the plane n = 1 lies inside the cell.
export const originForNegative = hkl => hkl.map(h => (h < 0 ? 1 : 0))

export const latticeOf = key => latticeVectors(STRUCTS[key])

// Lattice points of nx x ny x nz cells, without duplicates (cell coordinates).
export function latticeNodes(key, reps) {
  const seen = new Map()
  for (let i=0; i<reps[0]; i++) for (let j=0; j<reps[1]; j++) for (let k=0; k<reps[2]; k++) {
    STRUCTS[key].atoms.forEach(a => {
      const p = [a.f[0]+i, a.f[1]+j, a.f[2]+k]
      seen.set(p.map(x => x.toFixed(4)).join(), p)
    })
  }
  return [...seen.values()]
}
