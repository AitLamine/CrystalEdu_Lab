import { StructureList, listMetadata } from '@/components/StructurePages'

export const metadata = listMetadata('fr')

export default function Page() {
  return <StructureList lang="fr" />
}
