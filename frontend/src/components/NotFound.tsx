import { Link } from 'react-router'
import { PageHeader } from './PageHeader'

export function NotFound({ what = 'page' }: { what?: string }) {
  return (
    <>
      <PageHeader title={`This ${what} isn't here`} />
      <p>
        It may have been deleted. <Link to="/">Go to the dashboard</Link>
      </p>
    </>
  )
}
