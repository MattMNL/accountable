import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '../../components/Button'
import { Field, Input } from '../../components/Field'
import form from '../../components/Form.module.css'
import { usePageTitle } from '../../lib/usePageTitle'
import { TEST_USER, type Session } from './session'
import styles from './SignInPage.module.css'

const signInSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email.'),
  password: z.string().min(1, 'Enter your password.'),
})

type SignInValues = z.infer<typeof signInSchema>

/** The page around the sign-in form and its messages: the wordmark on a panel of its own. */
function SignInFrame({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <main id="main" className={styles.page}>
      <div className={styles.panel}>
        <p className={styles.wordmark}>Accountable</p>
        <h1 className={styles.title}>{title}</h1>
        {children}
      </div>
    </main>
  )
}

/** AUTH-2: email and password, drawn in place of the page that was asked for, so signing in
 * lands on it. There's no sign-up: people are added in Supabase. */
export function SignInPage({ session }: { session: Extract<Session, { status: 'signed-out' }> }) {
  const values = useForm<SignInValues>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  const { register, formState } = values
  const [problem, setProblem] = useState<string | null>(null)
  const problemRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (problem) problemRef.current?.focus()
  }, [problem])

  const submit = values.handleSubmit(async ({ email, password }) => {
    setProblem(null)
    const message = await session.signIn(email, password)
    if (message) {
      setProblem(message)
      values.resetField('password')
    }
  })

  return (
    <SignInFrame title="Sign in">
      <form className={form.form} onSubmit={submit} noValidate>
        <Field label="Email" required error={formState.errors.email?.message}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="username" inputMode="email" />}
        </Field>
        <Field label="Password" required error={formState.errors.password?.message}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="current-password" />}
        </Field>
        {problem ? (
          <p ref={problemRef} role="alert" tabIndex={-1} className={form.problem}>
            {problem}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className={styles.submit} disabled={formState.isSubmitting}>
          {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>
      {session.mode === 'local' ? (
        <p className={styles.local}>
          Local mode, on this computer only. Sign in as <strong>{TEST_USER.email}</strong> with the password{' '}
          <strong>{TEST_USER.password}</strong>.
        </p>
      ) : null}
    </SignInFrame>
  )
}

/** When `/api/config` can't be loaded, there's nothing to sign in with yet. */
export function SignInUnavailable({ retry }: { retry: () => void }) {
  return (
    <SignInFrame title="Accountable isn't answering">
      <p className={styles.text}>It may be starting up, which can take a minute. Try again shortly.</p>
      <Button variant="primary" className={styles.submit} onClick={retry}>
        Try again
      </Button>
    </SignInFrame>
  )
}
