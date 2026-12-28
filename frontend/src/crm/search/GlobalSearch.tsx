import { Command } from 'cmdk'
import { Building2, CircleDollarSign, Package, Search, User, type LucideIcon } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { Price } from '../../components/Money'
import { useReturnFocus } from '../../components/useReturnFocus'
import { useText } from '../../lib/language'
import { recordPath, type RecordKind } from '../../lib/paths'
import { useScreen } from '../../lib/screen'
import { useDebounced } from '../../lib/useDebounced'
import type { ProductHit } from '../../products/types'
import type { SearchHit, SearchResults } from '../api/types'
import { industryName } from '../lib/meta'
import { useSearch } from './api'
import styles from './GlobalSearch.module.css'

type AnyHit = SearchHit | ProductHit

const GROUPS: { key: keyof SearchResults; icon: LucideIcon }[] = [
  { key: 'organizations', icon: Building2 },
  { key: 'contacts', icon: User },
  { key: 'deals', icon: CircleDollarSign },
  { key: 'products', icon: Package },
]

/** True for Ctrl+K, or ⌘K on a Mac. */
export function isSearchShortcut(event: KeyboardEvent): boolean {
  return event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void }

/** The top bar's search (SRCH-1): Ctrl+K or ⌘K opens it from anywhere, results come 150 ms
 * after the last key, grouped by kind, and the arrow keys and Enter open one. On a tablet and a
 * phone a Close button takes the place of the key hints, and on a phone it fills the screen. */
export function GlobalSearch({ open, onOpenChange }: Props) {
  const t = useText()
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!isSearchShortcut(event)) return
      // Firefox would otherwise move to its own search bar.
      event.preventDefault()
      onOpenChange(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onOpenChange])

  const focus = useReturnFocus()
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content} aria-describedby={undefined} {...focus}>
          <Dialog.Title className="sr-only">{t('search.title')}</Dialog.Title>
          <SearchPanel onChosen={() => onOpenChange(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function SearchPanel({ onChosen }: { onChosen: () => void }) {
  const t = useText()
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const settled = useDebounced(text, 150)
  const search = useSearch(settled)
  const query = text.trim()
  const results = query && search.data ? search.data : null
  const isPhone = useScreen() === 'phone'
  const count = results ? GROUPS.reduce((sum, group) => sum + results[group.key].length, 0) : 0

  function choose(hit: AnyHit) {
    onChosen()
    navigate(recordPath(hit))
  }

  return (
    <Command className={styles.panel} shouldFilter={false} label={t('search.label')} loop>
      <div className={styles.field}>
        <Search size={18} aria-hidden="true" />
        <Command.Input
          className={styles.input}
          value={text}
          onValueChange={setText}
          placeholder={isPhone ? t('search.title') : t('search.label')}
        />
        <Dialog.Close asChild>
          <Button variant="subtle" className={styles.close}>
            {t('actions.close')}
          </Button>
        </Dialog.Close>
      </div>
      <Command.List className={styles.list} label={t('search.suggestions')}>
        {!query ? <p className={styles.message}>{t('search.prompt')}</p> : null}
        {query && results && count === 0 && settled.trim() === query ? (
          <p className={styles.message}>{t('search.nothing', { query })}</p>
        ) : null}
        {results
          ? GROUPS.map((group) =>
              results[group.key].length > 0 ? (
                <Command.Group key={group.key} heading={t(`pages.${group.key}`)}>
                  {results[group.key].map((hit) => (
                    <Hit key={`${hit.kind}-${hit.id}`} hit={hit} icon={group.icon} onChoose={choose} />
                  ))}
                </Command.Group>
              ) : null,
            )
          : null}
      </Command.List>
      <div className={styles.foot} aria-hidden="true">
        <span>{t('search.toMove')}</span>
        <span>{t('search.toOpen')}</span>
        <span>{t('search.toClose')}</span>
      </div>
    </Command>
  )
}

/** What's under a result's name. The server sends an industry in English and a price in cents, which the page puts in the
 * chosen language. */
function detailOf(hit: AnyHit): ReactNode {
  if (hit.kind === 'product') return <Price cents={hit.unit_price_cents} />
  return hit.kind === 'organization' && hit.detail ? industryName(hit.detail) : hit.detail
}

function Hit({ hit, icon: Icon, onChoose }: { hit: AnyHit; icon: LucideIcon; onChoose: (hit: AnyHit) => void }) {
  useText()
  const detail = detailOf(hit)
  return (
    <Command.Item className={styles.item} value={`${hit.kind satisfies RecordKind}-${hit.id}`} onSelect={() => onChoose(hit)}>
      <span className={styles.itemIcon} aria-hidden="true">
        <Icon size={14} />
      </span>
      <span className={styles.itemText}>
        <span className={styles.itemName}>{hit.name}</span>
        {detail ? <span className={styles.itemDetail}>{detail}</span> : null}
      </span>
    </Command.Item>
  )
}
