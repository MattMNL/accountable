import { Archive, ArchiveRestore, Pencil } from 'lucide-react'
import { useState } from 'react'
import { ApiError } from '../api/client'
import { AddedBy } from '../components/AddedBy'
import { BackToList } from '../components/BackToList'
import { Button } from '../components/Button'
import layout from '../components/Layout.module.css'
import { LoadProblem } from '../components/LoadProblem'
import { Price } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { Panel } from '../components/Panel'
import { ArchivedPill } from '../components/Pill'
import { RecordNotFound } from '../components/RecordNotFound'
import { SkeletonLines } from '../components/Skeleton'
import { isRepeatedClick } from '../lib/clicks'
import { useText } from '../lib/language'
import { useRecordId } from '../lib/useRecordId'
import { useProduct } from './api'
import { ProductForm } from './ProductForm'
import type { Product } from './types'
import { useArchive } from './useArchive'

/** A product's page (PROD-4). It has no timeline, because nothing is logged on a product. */
export function ProductPage() {
  const t = useText()
  const id = useRecordId()
  const product = useProduct(id)
  if (id === null || (product.error instanceof ApiError && product.error.status === 404)) return <RecordNotFound kind="product" />
  if (product.isError) return <LoadProblem what="product" error={product.error} />
  if (!product.data) {
    return (
      <>
        <PageHeader title={t('pages.product')} back={<BackToList kind="product" />} />
        <SkeletonLines lines={4} label={t('loading.product')} />
      </>
    )
  }
  // The key gives each record its own page, so a form left open can't be saved on the next one (TBL-6).
  return <ProductRecord key={product.data.id} product={product.data} />
}

function ProductRecord({ product }: { product: Product }) {
  const t = useText()
  const [editing, setEditing] = useState(false)
  const archive = useArchive()
  const Icon = product.is_active ? Archive : ArchiveRestore

  return (
    <>
      <PageHeader
        title={product.name}
        back={<BackToList kind="product" />}
        facts={
          <span className={layout.facts}>
            <Price cents={product.unit_price_cents} />
            {product.is_active ? null : <ArchivedPill />}
          </span>
        }
        actions={
          <>
            <Button icon={<Pencil size={16} aria-hidden="true" />} onClick={() => setEditing(true)}>
              {t('actions.edit')}
            </Button>
            {/* One button for both, so it keeps the focus as Restore takes Archive's place. */}
            <Button
              icon={<Icon size={16} aria-hidden="true" />}
              onClick={(event) => {
                if (!isRepeatedClick(event)) void archive(product)
              }}
            >
              {product.is_active ? t('actions.archive') : t('actions.restore')}
            </Button>
          </>
        }
      />
      <Panel title={t('records.details')}>
        <dl className={layout.details}>
          <dt>{t('fields.unit_price')}</dt>
          <dd>
            <Price cents={product.unit_price_cents} />
          </dd>
          <dt>{t('fields.description')}</dt>
          <dd className={layout.notes}>{product.description ?? <span className={layout.none}>{t('fields.none')}</span>}</dd>
          <AddedBy record={product} />
        </dl>
      </Panel>
      <ProductForm open={editing} onOpenChange={setEditing} product={product} />
    </>
  )
}
