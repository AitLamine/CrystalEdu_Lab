// Text pages of the structures (no 3D, no client code): one list and one data
// sheet per structure, in English and in French. The values come from
// lib/structs.js, the same source as the 3D application.
import Link from 'next/link'
import { STRUCTS, axisRatioText } from '@/lib/structs'
import { structText, translate } from '@/lib/translations'
import { STRUCT_KEYS, SLUGS, coordinates, listPath, structName, structPath, viewPath } from '@/lib/structPages'
import { SITE_NAME } from '@/lib/site'

const TEXT = {
  en: {
    listTitle: 'Crystal structures', listIntro: 'The 14 Bravais lattices, the hexagonal close-packed structure and five common ionic or covalent crystals: coordinates, Z, coordination, packing and examples.',
    open3d: 'Open in 3D', all: 'All structures', values: 'Values', coords: 'Atom coordinates in one cell', look: 'What to notice',
    previous: 'Previous:', next: 'Next:', home: 'Open the 3D application', other: 'Français',
    desc: (name, s) => `${name}: atom coordinates, Z = ${s.z}, coordination ${s.cn}, packing ${s.apf}, examples and an interactive 3D view.`,
    listDesc: 'Data sheets of 20 crystal structures: coordinates, Z, coordination number, packing fraction, examples, with an interactive 3D view.',
  },
  fr: {
    listTitle: 'Structures cristallines', listIntro: 'Les 14 réseaux de Bravais, la structure hexagonale compacte et cinq cristaux ioniques ou covalents courants : coordonnées, Z, coordinence, compacité et exemples.',
    open3d: 'Ouvrir en 3D', all: 'Toutes les structures', values: 'Valeurs', coords: 'Coordonnées des atomes dans une maille', look: 'À remarquer',
    previous: 'Précédent :', next: 'Suivant :', home: 'Ouvrir l’application 3D', other: 'English',
    desc: (name, s) => `${name} : coordonnées des atomes, Z = ${s.z}, coordinence ${s.cn}, compacité ${s.apf}, exemples et vue 3D interactive.`,
    listDesc: 'Fiches de 20 structures cristallines : coordonnées, Z, coordinence, compacité, exemples, avec une vue 3D interactive.',
  },
}
const otherLang = lang => (lang === 'fr' ? 'en' : 'fr')

function pageMetadata(lang, title, description, path) {
  return {
    title,
    description,
    alternates: { canonical: path(lang), languages: { en: path('en'), fr: path('fr') } },
    openGraph: { title: `${title} | ${SITE_NAME}`, description, url: path(lang), locale: lang === 'fr' ? 'fr_FR' : 'en_US', siteName: SITE_NAME, type: 'article', images: ['/preview.png'] },
  }
}
export const listMetadata = lang => pageMetadata(lang, TEXT[lang].listTitle, TEXT[lang].listDesc, listPath)
export const sheetMetadata = (lang, key) => pageMetadata(lang, structName(key, lang), TEXT[lang].desc(structName(key, lang), STRUCTS[key]), l => structPath(key, l))

function Frame({ lang, path, children }) {
  const x = TEXT[lang]
  return (
    <main className="doc" lang={lang}>
      <nav className="doc-nav">
        <Link href={lang === 'fr' ? '/?lang=fr' : '/'} prefetch={false}>{SITE_NAME}</Link>
        <Link href={listPath(lang)} prefetch={false}>{x.all}</Link>
        <Link href={path(otherLang(lang))} hrefLang={otherLang(lang)} lang={otherLang(lang)} prefetch={false}>{x.other}</Link>
      </nav>
      {children}
    </main>
  )
}

export function StructureList({ lang }) {
  const x = TEXT[lang]
  return (
    <Frame lang={lang} path={listPath}>
      <h1>{x.listTitle}</h1>
      <p>{x.listIntro}</p>
      <ul className="doc-list">
        {STRUCT_KEYS.map(k => <li key={k}><Link href={structPath(k, lang)} prefetch={false}>{structName(k, lang)}</Link></li>)}
      </ul>
      <p><Link className="doc-button" href={lang === 'fr' ? '/?lang=fr' : '/'} prefetch={false}>{x.home}</Link></p>
    </Frame>
  )
}

export function StructureSheet({ lang, structKey }) {
  const x = TEXT[lang], s = STRUCTS[structKey]
  const t = (key, vars) => translate(lang, key, vars)
  const zKey = s.bravais ? 'rowZPoints' : s.bondRule === 'ionic' ? 'rowZFormula' : 'rowZ'
  const rows = [
    [t('rowSystem'), t(s.system)],
    [t(zKey), s.z],
    [t('rowCN'), s.cn],
    [t('rowAPF'), s.apf],
    [t('rowParam'), structText(s, structKey, 'param', lang)],
    s.rRatio && [t('rowRatio'), structText(s, structKey, 'rRatio', lang)],
    [t('rowExamples'), structText(s, structKey, 'examples', lang)],
  ].filter(Boolean)
  const i = STRUCT_KEYS.indexOf(structKey)
  const previous = STRUCT_KEYS[i-1], next = STRUCT_KEYS[i+1]

  return (
    <Frame lang={lang} path={l => structPath(structKey, l)}>
      <h1>{structName(structKey, lang)}</h1>
      <p><Link className="doc-button" href={viewPath(structKey, lang)} prefetch={false}>{x.open3d}</Link></p>
      <h2>{x.look}</h2>
      <p>{structText(s, structKey, 'note', lang)}</p>
      <h2>{x.values}</h2>
      <table>
        <tbody>{rows.map(([label, value]) => <tr key={label}><th scope="row">{label}</th><td>{value}</td></tr>)}</tbody>
      </table>
      {s.bravais && <p className="doc-small">{t('noteDrawnCell', { ratio: axisRatioText(s) })}</p>}
      <h2>{x.coords}</h2>
      <ul>
        {coordinates(structKey).map(([name, list]) => <li key={name}>{name && <strong>{name}{lang === 'fr' ? ' : ' : ': '}</strong>}{list.join('  ')}</li>)}
      </ul>
      <nav className="doc-nav">
        {previous && <Link href={structPath(previous, lang)} prefetch={false}>← {x.previous} {structName(previous, lang)}</Link>}
        {next && <Link href={structPath(next, lang)} prefetch={false}>{x.next} {structName(next, lang)} →</Link>}
      </nav>
    </Frame>
  )
}

export const sheetParams = () => STRUCT_KEYS.map(k => ({ slug: SLUGS[k] }))
