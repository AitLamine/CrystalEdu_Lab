import Link from 'next/link'

export const metadata = { title: 'Page not found / Page introuvable' }

export default function NotFound() {
  return (
    <main className="doc">
      <h1>Page not found</h1>
      <p lang="fr">Page introuvable</p>
      <p><Link className="doc-button" href="/">CrystalEdu Lab</Link></p>
    </main>
  )
}
