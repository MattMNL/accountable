import { Component, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useText } from '../lib/language'
import { Button } from './Button'
import { EmptyState } from './EmptyState'
import { PageHeader } from './PageHeader'

type Props = {
  children: ReactNode
  /** Clears the problem when it changes, such as the address when you go to another page. */
  resetKey: string
}

type State = { failed: boolean }

/** Catches a page that fails while it's drawn, so the sidebar and the search keep working and
 * the page says what to do (Decision 22). React logs the error to the console itself. Failed
 * loads and saves never get here: pages and forms show those themselves. */
export class PageErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  override componentDidUpdate(previous: Props) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false })
  }

  handleTryAgain = () => this.setState({ failed: false })

  override render() {
    if (!this.state.failed) return this.props.children
    return <PageFailed onTryAgain={this.handleTryAgain} />
  }
}

function PageFailed({ onTryAgain }: { onTryAgain: () => void }) {
  const t = useText()
  return (
    <>
      <PageHeader title={t('pageError.title')} />
      <EmptyState message={t('pageError.text')}>
        <Button variant="primary" onClick={onTryAgain}>
          {t('actions.tryAgain')}
        </Button>
        <Link to="/">{t('actions.goToDashboard')}</Link>
      </EmptyState>
    </>
  )
}
