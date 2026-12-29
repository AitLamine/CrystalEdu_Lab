import { StructureSheet, sheetMetadata, sheetParams } from '@/components/StructurePages'
import { keyOfSlug } from '@/lib/structPages'

export const dynamicParams = false
export const generateStaticParams = sheetParams

export async function generateMetadata({ params }) {
  return sheetMetadata('fr', keyOfSlug((await params).slug))
}

export default async function Page({ params }) {
  return <StructureSheet lang="fr" structKey={keyOfSlug((await params).slug)} />
}
