import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '../components/Button'
import { Dialog, DialogFooter } from '../components/Dialog'
import { Field, Input, Textarea } from '../components/Field'
import { fieldError } from '../components/fieldError'
import form from '../components/Form.module.css'
import { useToast } from '../components/Toasts'
import { formatPrice } from '../lib/format'
import { useText } from '../lib/language'
import { problemText } from '../lib/problems'
import { showServerErrors, type SaveProblem } from '../lib/serverErrors'
import { useSaveProduct } from './api'
import { PRODUCT_FIELDS, productDefaults, productSchema, type ProductInput, type ProductValues } from './schema'
import type { Product } from './types'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The product to edit; a new one when left out. */
  product?: Product
}

/** The form for a new product and for editing one (PROD-3). */
export function ProductForm({ open, onOpenChange, product }: Props) {
  const t = useText()
  const close = () => onOpenChange(false)
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={product ? t('actions.editRecord', { name: product.name }) : t('actions.addProduct')}
    >
      <ProductFields product={product} onCancel={close} onSaved={close} />
    </Dialog>
  )
}

const NO_PROBLEM: SaveProblem = { general: null, duplicate: null }

function ProductFields({ product, onCancel, onSaved }: { product?: Product; onCancel: () => void; onSaved: () => void }) {
  const t = useText()
  const values = useForm<ProductInput, unknown, ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: productDefaults(product),
  })
  const { register, formState } = values
  const save = useSaveProduct()
  const toast = useToast()
  const [problem, setProblem] = useState<SaveProblem>(NO_PROBLEM)

  const submit = values.handleSubmit(async (data) => {
    setProblem(NO_PROBLEM)
    try {
      await save.mutateAsync({ id: product?.id, values: data })
      toast(product ? t('done.productSaved') : t('done.productAdded'))
      onSaved()
    } catch (error) {
      setProblem(showServerErrors(error, values, PRODUCT_FIELDS))
    }
  })

  const error = (field: string) => fieldError(formState.errors, field, problem.duplicate)

  return (
    <form className={form.form} onSubmit={submit} noValidate>
      <Field label={t('fields.name')} required error={error('name')} autoFill="off">
        {(control) => <Input {...control} {...register('name')} />}
      </Field>
      <Field label={t('fields.description')} error={error('description')}>
        {(control) => <Textarea {...control} {...register('description')} rows={3} />}
      </Field>
      {/* The ordinary keyboard: a phone's number pad may not have the decimal sign of the page's language. */}
      <Field label={t('fields.unit_price')} required error={error('unit_price_cents')}>
        {(control) => <Input {...control} {...register('unit_price_cents')} autoComplete="off" placeholder={formatPrice(0)} />}
      </Field>
      {problem.general ? (
        <p role="alert" className={form.problem}>
          {problemText(problem.general)}
        </p>
      ) : null}
      <DialogFooter>
        <Button variant="subtle" onClick={onCancel}>
          {t('actions.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={formState.isSubmitting}>
          {product ? t('actions.save') : t('actions.addProduct')}
        </Button>
      </DialogFooter>
    </form>
  )
}
