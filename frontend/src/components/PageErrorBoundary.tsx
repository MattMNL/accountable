import { Component, type ReactNode } from 'react'
import { Link } from 'react-router'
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
    return (
      <>
        <PageHeader title="This page couldn't be shown" />
        <EmptyState message="Something went wrong while showing it. Try again, or go to another page.">
          <Button variant="primary" onClick={this.handleTryAgain}>
            Try again
          </Button>
          <Link to="/">Go to the dashboard</Link>
        </EmptyState>
      </>
    )
  }
}
