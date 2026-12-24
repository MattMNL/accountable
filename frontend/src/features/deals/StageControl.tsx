import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Deal, StageId } from '../../api/types'
import { StageMarker } from '../../components/StageMarker'
import { useToast } from '../../components/Toasts'
import { errorMessage } from '../../api/client'
import { useText } from '../../lib/language'
import { STAGE_IDS, stageName } from '../../lib/meta'
import { useChangeStage } from './api'
import styles from './StageControl.module.css'

/** The six stages as one radio group (Decision 9). Each change is recorded on the deal's
 * timeline, so the arrow keys only move the focus; Space or Enter changes the stage. */
export function StageControl({ deal }: { deal: Deal }) {
  const t = useText()
  const change = useChangeStage()
  const toast = useToast()
  const labelId = useId()
  const current = STAGE_IDS.indexOf(deal.stage)
  const [focus, setFocus] = useState(current)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function choose(stage: StageId) {
    if (stage === deal.stage) return
    change.mutate(
      { deal, stage },
      {
        onSuccess: () => toast(t('deals.movedTo', { stage: stageName(stage) })),
        onError: (error) => toast(t('deals.moveFailed', { name: deal.name, problem: errorMessage(error) }), 'error'),
      },
    )
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    let next: number | undefined
    if (step !== undefined) next = (index + step + STAGE_IDS.length) % STAGE_IDS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = STAGE_IDS.length - 1
    if (next === undefined) return
    event.preventDefault()
    setFocus(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className={styles.wrap}>
      <span id={labelId} className={styles.label}>
        {t('fields.stage')}
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className={styles.group}>
        {STAGE_IDS.map((stage, index) => (
          <button
            key={stage}
            ref={(element) => {
              buttons.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={stage === deal.stage}
            tabIndex={index === (focus < 0 ? 0 : focus) ? 0 : -1}
            className={styles.stage}
            onClick={() => choose(stage)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onFocus={() => setFocus(index)}
          >
            <StageMarker stage={stage} />
            {stageName(stage)}
          </button>
        ))}
      </div>
    </div>
  )
}
