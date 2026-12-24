import { useMemo } from 'react'
import { useLanguage } from './language'
import { compareText } from './table'

/** Records by name, in the order of the chosen language's alphabet, for the choices of a form (LANG-3). */
export function useByName<T extends { name: string }>(records: readonly T[] | undefined): readonly T[] {
  const { language } = useLanguage()
  const { sorted } = useMemo(
    () => ({ language, sorted: [...(records ?? [])].sort((a, b) => compareText(a.name, b.name)) }),
    [records, language],
  )
  return sorted
}
