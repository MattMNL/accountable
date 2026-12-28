import { Pill, type Tone } from '../../components/Pill'
import { formatPercent } from '../../lib/format'
import { useText } from '../../lib/language'
import type { StatusId } from '../api/types'
import { statusName } from '../lib/meta'

const STATUS_TONES: Record<StatusId, Tone> = { lead: 'cerulean', qualified: 'marigold', customer: 'green' }

export function StatusPill({ status }: { status: StatusId }) {
  useText()
  return <Pill tone={STATUS_TONES[status]}>{statusName(status)}</Pill>
}

/** "35% probability", shown when a probability was set by hand. */
export function ProbabilityPill({ value }: { value: number }) {
  const t = useText()
  return <Pill tone="neutral">{t('pills.probability', { percent: formatPercent(value) })}</Pill>
}
