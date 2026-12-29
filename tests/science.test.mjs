// Recalculates the science of the app and compares it with what the app says.
// Runs before each build (npm "prebuild"): a wrong value stops the publication.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as S from '../lib/structs.js'
import * as M from '../lib/miller.js'
import * as T from '../lib/translations.js'
import * as O from '../lib/symmetryOperations.js'
import { parseView, formatView, OPERATION_CODES } from '../lib/viewLink.js'

const { STRUCTS } = S
const near = (a, b, tol, msg) => assert.ok(Math.abs(a-b) <= tol, `${msg}: ${a} instead of ${b}`)
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
const volume = L => Math.abs(dot(L[0], cross(L[1], L[2])))
const angle = (a,b) => Math.acos(dot(a,b)/Math.hypot(...a)/Math.hypot(...b))*180/Math.PI

function neighbours(s) {
  const L = S.latticeVectors(s), B = S.basisAtoms(s)
  return B.map(p => {
    const d = []
    B.forEach(q => { for (let i=-3; i<=3; i++) for (let j=-3; j<=3; j++) for (let k=-3; k<=3; k++) {
      const x = Math.hypot(...S.toCartesian([q.f[0]+i-p.f[0], q.f[1]+j-p.f[1], q.f[2]+k-p.f[2]], L))
      if (x > 1e-6) d.push(x)
    } })
    const min = Math.min(...d)
    return { cn: d.filter(x => x < min*1.001).length, d: min }
  })
}

test('20 structures: 14 lattices, HCP and 5 crystals', () => {
  assert.equal(Object.keys(STRUCTS).length, 20)
  assert.equal(M.MILLER_LATTICE_KEYS.length, 14)
})

for (const [key, s] of Object.entries(STRUCTS)) {
  test(`${key}: atoms, Z, CN and APF`, () => {
    const uniq = new Set(s.atoms.map(a => a.f.map(x => x.toFixed(4)).join()))
    assert.equal(uniq.size, s.atoms.length, 'atom drawn twice')
    // every periodic copy on a face, edge or corner is drawn
    S.basisAtoms(s).forEach(b => {
      const copies = b.f.map(x => (x === 0 ? [0,1] : [x]))
      copies[0].forEach(x => copies[1].forEach(y => copies[2].forEach(z =>
        assert.ok(uniq.has([x,y,z].map(v => v.toFixed(4)).join()), `missing atom at ${x},${y},${z}`))))
    })
    const share = s.atoms.reduce((n, a) => n + a.f.reduce((p, x) => p*(x === 0 || x === 1 ? 0.5 : 1), 1), 0)
    near(share, S.basisAtoms(s).length, 1e-9, 'atoms per cell')
    const ionic = s.bondRule === 'ionic'
    const smallest = Math.min(...[...new Set(s.atoms.map(a => a.lb))].map(lb => S.basisAtoms(s).filter(a => a.lb === lb).length))
    assert.equal(ionic ? smallest : share, s.z, 'Z')
    const nb = neighbours(s)
    const written = String(s.cn).match(/\d+/g).map(Number)
    assert.deepEqual([...new Set(nb.map(n => n.cn))].sort(), [...new Set(written)].sort(), 'CN')
    const r = S.spaceFillRadii(s)
    const filled = S.basisAtoms(s).reduce((v, b) => {
      const i = s.atoms.findIndex(a => a.lb === b.lb && a.f.every((x,j) => Math.abs(((x%1)+1)%1-b.f[j]) < 1e-6))
      return v + 4/3*Math.PI*r[i]**3
    }, 0)
    const apf = parseFloat(s.apf.replace('~', ''))
    near(100*filled/volume(S.latticeVectors(s)), apf, s.apf.includes('~') ? 0.6 : 0.15, 'APF')
  })
}

test('the cells have the symmetry of their system', () => {
  const [a,b,c] = S.latticeVectors(STRUCTS.rho_r)
  ;[angle(a,b), angle(b,c), angle(a,c)].forEach(x => near(x, 75, 0.01, 'rhombohedral angle'))
  const mon = S.latticeVectors(STRUCTS.mon_p)
  near(angle(mon[0], mon[2]), 110, 0.05, 'beta')
  const tri = S.latticeVectors(STRUCTS.tri_p)
  near(angle(tri[1], tri[2]), 95, 0.01, 'alpha'); near(angle(tri[0], tri[2]), 110, 0.01, 'beta'); near(angle(tri[0], tri[1]), 80, 0.01, 'gamma')
})

test('radius ratios', () => {
  const r = { cscl: 1.67/1.81, nacl: 1.02/1.81, zns: 0.74/1.84, caf2: 1.00/1.33 }
  for (const [k, x] of Object.entries(r)) near(parseFloat(STRUCTS[k].rRatio.match(/= ([\d.]+)/)[1]), x, 0.006, k)
})

test('hexagonal prism', () => {
  assert.equal(S.hexPrism(STRUCTS.hcp).length, 17)
  assert.equal(S.hexPrism(STRUCTS.hex_p).length, 14)
  // corners 1/6, centres of the two bases 1/2, inside 1: the count of the help line
  const share = S.hexPrism(STRUCTS.hcp).reduce((n, a) => n + (a.f[2] === 0.5 ? 1 : a.f[0] === 0 && a.f[1] === 0 ? 1/2 : 1/6), 0)
  near(share, 3*STRUCTS.hcp.z, 1e-9, 'atoms in the prism')
  const L = S.latticeVectors(STRUCTS.hcp)
  S.HEX_CORNERS.forEach(([x,y]) => near(Math.hypot(...S.toCartesian([x,y,0], L)), S.CS, 1e-3, 'corner'))
  S.hexPrism(STRUCTS.hcp).filter(a => a.lb === 'B').forEach(a => near(Math.hypot(...S.toCartesian([a.f[0],a.f[1],0], L)), S.CS/Math.sqrt(3), 1e-3, 'layer B'))
})

test('Miller: spacings, planes and families', () => {
  const cub = M.latticeOf('sc'), box = [[0,0,0],[1,1,1]]
  near(M.planeSpacing([1,1,1], cub), 1/Math.sqrt(3), 1e-9, 'd111')
  near(M.planeSpacing([2,1,0], cub), 1/Math.sqrt(5), 1e-9, 'd210')
  near(M.directionLength([1,1,1], cub), Math.sqrt(3), 1e-9, '[111]')
  const hex = M.latticeOf('hex_p')
  near(M.planeSpacing([1,0,0], hex), Math.sqrt(3)/2, 1e-3, 'hexagonal d100')
  near(M.planeSpacing([1,1,0], hex), 0.5, 1e-3, 'hexagonal d110')
  near(M.planeSpacing([0,0,1], hex), 1.633, 1e-9, 'hexagonal d001')
  assert.equal(M.firstPlane([1,1,1], ...box).points.length, 3)
  assert.equal(M.firstPlane([1,0,0], ...box).points.length, 4)
  assert.equal(M.planesInBox([1,1,1], ...box).length, 2)
  assert.equal(M.planesInBox([1,0,0], ...box).length, 2)
  assert.equal(M.planeInBox([1,1,1], 1.5, ...box).length, 6)
  assert.equal(M.firstPlane([-1,1,0], ...box).n, 0)
  assert.equal(M.firstPlane([-1,1,0], [-1,0,0], [0,1,1]).n, 1)
  // every drawn corner lies in its plane and in the cell
  for (const hkl of [[1,1,2],[2,1,0],[-1,1,0],[3,-2,1],[-6,5,-4],[6,6,6]]) {
    const planes = M.planesInBox(hkl, ...box)
    assert.ok(planes.length > 0 && M.firstPlane(hkl, ...box))
    planes.forEach(({ n, points }) => points.forEach(p => {
      near(dot(hkl, p), n, 1e-6, 'plane'); p.forEach(x => assert.ok(x > -1e-9 && x < 1+1e-9))
    }))
    const o = M.originForNegative(hkl)
    assert.equal(M.firstPlane(hkl, o.map(x => -x), o.map(x => 1-x)).n, 1, 'advised origin')
  }
  assert.equal(M.cubicFamilySize([1,0,0]), 6); assert.equal(M.cubicFamilySize([1,1,0]), 12)
  assert.equal(M.cubicFamilySize([1,1,1]), 8); assert.equal(M.cubicFamilySize([1,2,3]), 48)
  assert.equal(M.commonFactor([2,-2,0]), 2); assert.equal(M.clampIndex(40), 6); assert.equal(M.clampIndex('x'), 0)
})

test('planes halfway in centred lattices, compared with the lattice points', () => {
  for (const key of M.MILLER_LATTICE_KEYS) for (const hkl of [[1,0,0],[0,0,1],[1,1,0],[1,0,1],[1,1,1],[2,0,0],[2,1,0],[1,1,2],[-1,1,0]]) {
    const half = S.basisAtoms(STRUCTS[key]).some(a => Math.abs((((dot(hkl, a.f)%1)+1)%1) - 0.5) < 1e-6)
    assert.equal(M.hasHalfwayPlanes(key, hkl), half, `${key} ${hkl}`)
  }
})

test('symmetry: number of positions and rotoinversion', () => {
  const p = O.DEFAULT_SYMMETRY_POINT
  assert.notEqual(p[2], 0)
  const expected = { '1': 1, '2//Oz': 2, '2//Oy': 2, '3': 3, '4': 4, '6': 6, '1̄': 2, '2̄//Oz': 2, '2̄//Oy': 2, '3̄': 6, '4̄': 4, '6̄': 6 }
  assert.deepEqual(Object.keys(O.SYMMETRY_OPERATIONS).sort(), Object.keys(expected).sort())
  for (const [k, op] of Object.entries(O.SYMMETRY_OPERATIONS)) {
    const orbit = O.generateOrbitPoints(p, op)
    assert.equal(orbit.length, expected[k], k)
    op.transform(...orbit.at(-1)).forEach((x, i) => near(x, p[i], 1e-9, `${k} closes`))
    if (op.axis) O.applyGenericRotation(k, op.axis, 0.1, 0.2, 0.3).forEach((x, i) => near(op.transform(0.1, 0.2, 0.3)[i], x, 1e-9, `${k} rule`))
  }
})

test('texts: same keys in English and French, all structures translated', () => {
  assert.deepEqual(Object.keys(T.TRANSLATIONS.fr).sort(), Object.keys(T.TRANSLATIONS.en).sort())
  const tokens = s => (s.match(/\{\w+\}/g) || []).sort().join()
  for (const k of Object.keys(T.TRANSLATIONS.en)) assert.equal(tokens(T.TRANSLATIONS.fr[k]), tokens(T.TRANSLATIONS.en[k]), k)
  assert.deepEqual(Object.keys(T.NOTE_TRANSLATIONS_FR).sort(), Object.keys(STRUCTS).sort())
  Object.keys(STRUCTS).forEach(k => assert.ok(T.TRANSLATIONS.en[T.STRUCT_NAME_KEY[k]], k))
  Object.keys(T.PARAM_TRANSLATIONS_FR).forEach(p => assert.ok(Object.values(STRUCTS).some(s => s.param === p), p))
})

test('links: what is written can be read back', () => {
  const base = { cells: { x: 1, y: 1, z: 1 }, lang: 'en', struct: 'sc', lattice: 'sc', origin: [0,0,0], indices: [1,0,0], operation: '1' }
  assert.equal(formatView({ ...base, tab: 'miller', sub: 'plane', indices: [1,-1,0], lattice: 'fcc', lang: 'fr' }), '?hkl=1-10&lattice=fcc&lang=fr')
  const v = parseView('?hkl=1-10&lattice=fcc&lang=fr')
  assert.deepEqual([v.tab, v.sub, v.indices, v.lattice, v.lang], ['miller', 'plane', [1,-1,0], 'fcc', 'fr'])
  Object.keys(STRUCTS).forEach(k => assert.equal(parseView(formatView({ ...base, tab: 'struct', struct: k })).struct, k))
  Object.keys(OPERATION_CODES).forEach(k => assert.equal(parseView(formatView({ ...base, tab: 'symmetry', operation: k })).operation, k))
  assert.deepEqual(parseView('?s=toString&hkl=99&op=5&cells=9x9x9&tab=x&lang=de'), {})
  assert.deepEqual(parseView('?uvw=111&cells=2x1x1&origin=0.5,0.5,0').cells, { x: 2, y: 1, z: 1 })
})
