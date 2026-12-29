// Address, names and coordinates used by the text pages of the structures.
import { STRUCTS, basisAtoms } from './structs.js'
import { STRUCT_NAME_KEY, translate } from './translations.js'

export const SLUGS = {
  sc: 'simple-cubic', bcc: 'body-centred-cubic', fcc: 'face-centred-cubic', hcp: 'hexagonal-close-packed',
  cscl: 'cesium-chloride', nacl: 'sodium-chloride', zns: 'zinc-blende', caf2: 'fluorite', diamond: 'diamond',
  tet_p: 'tetragonal-p', tet_i: 'tetragonal-i',
  ort_p: 'orthorhombic-p', ort_i: 'orthorhombic-i', ort_f: 'orthorhombic-f', ort_c: 'orthorhombic-c',
  hex_p: 'hexagonal-p', rho_r: 'rhombohedral', mon_p: 'monoclinic-p', mon_c: 'monoclinic-c', tri_p: 'triclinic',
}
export const STRUCT_KEYS = Object.keys(STRUCTS)
export const keyOfSlug = slug => STRUCT_KEYS.find(k => SLUGS[k] === slug)

export const listPath = lang => (lang === 'fr' ? '/fr/structures/' : '/structures/')
export const structPath = (key, lang) => `${listPath(lang)}${SLUGS[key]}/`
export const viewPath = (key, lang) => `/?s=${key}${lang === 'fr' ? '&lang=fr' : ''}`
export const structName = (key, lang) => translate(lang, STRUCT_NAME_KEY[key])

const FRACTIONS = [[0,'0'],[1/4,'¼'],[1/3,'⅓'],[1/2,'½'],[2/3,'⅔'],[3/4,'¾']]
const fraction = x => FRACTIONS.find(([v]) => Math.abs(v-x) < 1e-3)?.[1] ?? x.toFixed(3)

// Atoms of one cell, grouped by species: [['Na⁺', ['(½, 0, 0)', ...]], ...]
export function coordinates(key) {
  const s = STRUCTS[key], groups = new Map()
  const label = lb => (!lb || lb === 'A' || lb === 'B' || lb === 'C' ? '' : lb)
  basisAtoms(s).forEach(a => {
    const name = label(a.lb)
    if (!groups.has(name)) groups.set(name, [])
    groups.get(name).push(`(${a.f.map(fraction).join(', ')})`)
  })
  return [...groups.entries()]
}
