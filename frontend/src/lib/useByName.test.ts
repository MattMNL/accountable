import { renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { chooseLanguage } from '../test/language'
import { useByName } from './useByName'

const PLACES = [{ name: 'Nuria' }, { name: 'Ñora' }, { name: 'Navarra' }]

describe('useByName', () => {
  it("sorts by the language's alphabet, and again when the language changes (LANG-3)", () => {
    const { result } = renderHook(() => useByName(PLACES))
    const names = () => result.current.map((place) => place.name)
    expect(names()).toEqual(['Navarra', 'Ñora', 'Nuria'])
    chooseLanguage('es')
    expect(names()).toEqual(['Navarra', 'Nuria', 'Ñora'])
  })

  it('is empty until the records are there', () => {
    expect(renderHook(() => useByName(undefined)).result.current).toEqual([])
  })
})
