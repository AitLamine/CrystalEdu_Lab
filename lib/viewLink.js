// The address of the page describes the view, so that a teacher can send a link
// to one structure, one plane or one symmetry operation:
//   ?s=nacl   ?hkl=111&lattice=fcc   ?uvw=1-10   ?op=-3   ?tab=gallery   &lang=fr
import { STRUCTS, HEX_PRISM_KEYS } from './structs.js'
import { MILLER_LATTICE_KEYS, clampIndex } from './miller.js'

export const OPERATION_CODES = {
  '1': '1', '2//Oz': '2z', '2//Oy': '2y', '3': '3', '4': '4', '6': '6',
  '1̄': '-1', '2̄//Oz': '-2z', '2̄//Oy': '-2y', '3̄': '-3', '4̄': '-4', '6̄': '-6',
}
const TABS = ['struct', 'miller', 'symmetry', 'gallery']

function parseIndices(text) {
  const m = (text || '').match(/-?\d/g)
  if (!m || m.length !== 3) return null
  const idx = m.map(clampIndex)
  return idx.some(n => n !== 0) ? idx : null
}

export function parseView(search) {
  const q = new URLSearchParams(search)
  const v = {}
  if (q.get('lang') === 'fr' || q.get('lang') === 'en') v.lang = q.get('lang')
  if (TABS.includes(q.get('tab'))) v.tab = q.get('tab')

  const s = (q.get('s') || '').toLowerCase()
  if (Object.hasOwn(STRUCTS, s)) {
    v.struct = s
    v.tab = 'struct'
    v.prism = HEX_PRISM_KEYS.includes(s) && q.get('prism') === '1'
    if (q.get('render') === 'fill') v.render = 'cpk'
  }
  const uvw = parseIndices(q.get('uvw')), hkl = parseIndices(q.get('hkl'))
  if (uvw || hkl) {
    v.tab = 'miller'
    v.sub = hkl ? 'plane' : 'dir'
    v.indices = hkl || uvw
    v.lattice = MILLER_LATTICE_KEYS.includes(q.get('lattice')) ? q.get('lattice') : 'sc'
    v.family = q.get('family') === '1'
    const o = (q.get('origin') || '').split(',').map(Number)
    v.origin = o.length === 3 && o.every(x => Number.isFinite(x) && Math.abs(x) <= 5) ? o : [0,0,0]
  }
  const op = Object.keys(OPERATION_CODES).find(k => OPERATION_CODES[k] === q.get('op'))
  if (op) { v.tab = 'symmetry'; v.operation = op }

  const cells = (q.get('cells') || '').split('x').map(Number)
  if (cells.length === 3 && cells.every(n => Number.isInteger(n) && n >= 1 && n <= 5)) v.cells = { x: cells[0], y: cells[1], z: cells[2] }
  return v
}

export function formatView(v) {
  const q = []
  const cells = v.cells && (v.cells.x !== 1 || v.cells.y !== 1 || v.cells.z !== 1) ? `cells=${v.cells.x}x${v.cells.y}x${v.cells.z}` : null
  if (v.tab === 'struct') {
    q.push(`s=${v.struct}`)
    if (v.prism && HEX_PRISM_KEYS.includes(v.struct)) q.push('prism=1')
    else if (cells) q.push(cells)
    if (v.render === 'cpk') q.push('render=fill')
  } else if (v.tab === 'miller') {
    q.push(`${v.sub === 'plane' ? 'hkl' : 'uvw'}=${v.indices.join('')}`)
    if (v.lattice !== 'sc') q.push(`lattice=${v.lattice}`)
    if (v.origin.some(x => x !== 0)) q.push(`origin=${v.origin.join(',')}`)
    if (v.sub === 'plane' && v.family) q.push('family=1')
    if (cells) q.push(cells)
  } else if (v.tab === 'symmetry') {
    q.push(`op=${OPERATION_CODES[v.operation] || '1'}`)
  } else {
    q.push('tab=gallery')
  }
  if (v.lang === 'fr') q.push('lang=fr')
  return `?${q.join('&')}`
}
