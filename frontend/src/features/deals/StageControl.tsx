import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { Deal, StageId } from '../../api/types'
import { StageMarker } from '../../components/StageMarker'
import { useToast } from '../../components/Toasts'
import { errorMessage } from '../../api/client'
import { STAGES } from '../../lib/meta'
import { useChangeStage } from './api'
import styles from './StageControl.module.css'

/** The six stages as one radio group (Decision 9). Each change is recorded on the deal's
 * timeline, so the arrow keys only move the focus; Space or Enter changes the stage. */
export function StageControl({ deal }: { deal: Deal }) {
  const change = useChangeStage()
  const toast = useToast()
  const labelId = useId()
  const current = STAGES.findIndex((s) => s.id === deal.stage)
  const [focus, setFocus] = useState(current)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])

  function choose(stage: StageId) {
    if (stage === deal.stage) return
    change.mutate(
      { deal, stage },
      {
        onSuccess: () => toast(`Moved to ${STAGES.find((s) => s.id === stage)?.name}`),
        onError: (error) => toast(`Couldn't move ${deal.name}. ${errorMessage(error)}`, 'error'),
      },
    )
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]
    let next: number | undefined
    if (step !== undefined) next = (index + step + STAGES.length) % STAGES.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = STAGES.length - 1
    if (next === undefined) return
    event.preventDefault()
    setFocus(next)
    buttons.current[next]?.focus()
  }

  return (
    <div className={styles.wrap}>
      <span id={labelId} className={styles.label}>
        Stage
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className={styles.group}>
        {STAGES.map((stage, index) => (
          <button
            key={stage.id}
            ref={(element) => {
              buttons.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={stage.id === deal.stage}
            tabIndex={index === (focus < 0 ? 0 : focus) ? 0 : -1}
            className={styles.stage}
            onClick={() => choose(stage.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
            onFocus={() => setFocus(index)}
          >
            <StageMarker stage={stage.id} />
            {stage.name}
          </button>
        ))}
      </div>
    </div>
  )
}
