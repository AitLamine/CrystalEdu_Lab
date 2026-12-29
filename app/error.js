'use client'

import { useEffect, useState } from 'react'

const TEXT = {
  en: { title: 'Something went wrong', body: 'The application could not be displayed. Your settings are kept.', again: 'Try again' },
  fr: { title: 'Une erreur est survenue', body: 'L’application n’a pas pu s’afficher. Vos réglages sont conservés.', again: 'Réessayer' },
}

export default function Error({ error, reset }) {
  const [lang, setLang] = useState('en')
  useEffect(() => {
    console.error(error)
    try { if (JSON.parse(localStorage.getItem('crystaledu_prefs'))?.lang === 'fr') setLang('fr') } catch { /* default language */ }
  }, [error])
  const x = TEXT[lang]
  return (
    <main className="doc" lang={lang} role="alert">
      <h1>{x.title}</h1>
      <p>{x.body}</p>
      <p><button className="doc-button" onClick={() => reset()}>{x.again}</button></p>
      <pre className="doc-small">{error?.message}</pre>
    </main>
  )
}
