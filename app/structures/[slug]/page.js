import { StructureSheet, sheetMetadata, sheetParams } from '@/components/StructurePages'
import { keyOfSlug } from '@/lib/structPages'

export const dynamicParams = false
export const generateStaticParams = sheetParams

export async function generateMetadata({ params }) {
  return sheetMetadata('en', keyOfSlug((await params).slug))
}

export default async function Page({ params }) {
  return <StructureSheet lang="en" structKey={keyOfSlug((await params).slug)} />
}
