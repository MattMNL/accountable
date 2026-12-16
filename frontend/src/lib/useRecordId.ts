import { useParams } from 'react-router'

/** The record's id from the address, or null if it isn't a number. */
export function useRecordId(): number | null {
  const { id } = useParams()
  const number = Number(id)
  return Number.isInteger(number) && number > 0 ? number : null
}
