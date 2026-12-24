import { Link } from 'react-router'
import { useText } from '../lib/language'
import { PageHeader } from './PageHeader'

/** An address that has no page. */
export function NotFound() {
  const t = useText()
  return (
    <>
      <PageHeader title={t('notFound.page')} />
      <p>
        {t('notFound.mayBeDeleted')} <Link to="/">{t('actions.goToDashboard')}</Link>
      </p>
    </>
  )
}
