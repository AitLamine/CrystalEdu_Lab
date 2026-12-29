import { SITE_URL } from '@/lib/site'
import { STRUCT_KEYS, listPath, structPath } from '@/lib/structPages'

export const dynamic = 'force-static'

export default function sitemap() {
  const both = path => ['en', 'fr'].map(lang => ({
    url: SITE_URL + path(lang),
    alternates: { languages: { en: SITE_URL + path('en'), fr: SITE_URL + path('fr') } },
  }))
  return [{ url: `${SITE_URL}/` }, ...both(listPath), ...STRUCT_KEYS.flatMap(k => both(lang => structPath(k, lang)))]
}
