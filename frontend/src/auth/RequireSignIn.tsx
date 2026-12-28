import type { ReactNode } from 'react'
import { useSession } from './session'
import { SignInPage, SignInUnavailable } from './SignInPage'

/** AUTH-2: signed out, every address shows the sign-in screen, and once signed in the page that
 * was asked for appears at the same address. */
export function RequireSignIn({ children }: { children: ReactNode }) {
  const session = useSession()
  switch (session.status) {
    case 'loading':
      return null
    case 'unavailable':
      return <SignInUnavailable retry={session.retry} />
    case 'signed-out':
      return <SignInPage session={session} />
    case 'signed-in':
      return children
  }
}
