import { Trans } from 'react-i18next'
import type { StageId } from '../../api/types'
import { DateText } from '../../components/DateText'
import { useText } from '../../lib/language'
import { CLOSED_STAGES } from '../../lib/meta'

/** When a linked deal closes, such as "Closes Jan 28", or "Closed Dec 15" once it's won or lost. */
export function ClosingDate({ deal }: { deal: { stage: StageId; close_date: string } }) {
  useText()
  return (
    <span>
      <Trans
        i18nKey={CLOSED_STAGES.includes(deal.stage) ? 'records.closed' : 'records.closes'}
        components={{ date: <DateText value={deal.close_date} isInSentence /> }}
      />
    </span>
  )
}
