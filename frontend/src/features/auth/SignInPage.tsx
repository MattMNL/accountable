import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Trans } from 'react-i18next'
import { z } from 'zod'
import { Button } from '../../components/Button'
import { Field, Input } from '../../components/Field'
import form from '../../components/Form.module.css'
import { LanguagePicker } from '../../components/LanguagePicker'
import { useText } from '../../lib/language'
import { problem as problemOf, problemText } from '../../lib/problems'
import { usePageTitle } from '../../lib/usePageTitle'
import { TEST_USER, type Session } from './session'
import styles from './SignInPage.module.css'

const signInSchema = z.object({
  email: z.string().trim().min(1, problemOf('enter_your_email')),
  password: z.string().min(1, problemOf('enter_your_password')),
})

type SignInValues = z.infer<typeof signInSchema>

/** The page around the sign-in form and its messages: the wordmark on a panel of its own, with the language under it. */
function SignInFrame({ title, children }: { title: string; children: ReactNode }) {
  usePageTitle(title)
  return (
    <main id="main" className={styles.page}>
      <div className={styles.panel}>
        <p className={styles.wordmark}>Accountable</p>
        <h1 className={styles.title}>{title}</h1>
        {children}
      </div>
      <LanguagePicker />
    </main>
  )
}

/** AUTH-2: email and password, drawn in place of the page that was asked for, so signing in
 * lands on it. There's no sign-up: people are added in Supabase. */
export function SignInPage({ session }: { session: Extract<Session, { status: 'signed-out' }> }) {
  const t = useText()
  const values = useForm<SignInValues>({ resolver: zodResolver(signInSchema), defaultValues: { email: '', password: '' } })
  const { register, formState } = values
  const [problem, setProblem] = useState<string | null>(null)
  const problemRef = useRef<HTMLParagraphElement>(null)

  useEffect(() => {
    if (problem) problemRef.current?.focus()
  }, [problem])

  const submit = values.handleSubmit(async ({ email, password }) => {
    setProblem(null)
    const failure = await session.signIn(email, password)
    if (failure) {
      setProblem(failure)
      values.resetField('password')
    }
  })

  const { email, password } = formState.errors
  return (
    <SignInFrame title={t('signIn.title')}>
      <form className={form.form} onSubmit={submit} noValidate>
        <Field label={t('signIn.email')} required error={email?.message && problemText(email.message)}>
          {(control) => <Input {...control} {...register('email')} type="email" autoComplete="username" inputMode="email" />}
        </Field>
        <Field label={t('signIn.password')} required error={password?.message && problemText(password.message)}>
          {(control) => <Input {...control} {...register('password')} type="password" autoComplete="current-password" />}
        </Field>
        {problem ? (
          <p ref={problemRef} role="alert" tabIndex={-1} className={form.problem}>
            {problemText(problem)}
          </p>
        ) : null}
        <Button type="submit" variant="primary" className={styles.submit} disabled={formState.isSubmitting}>
          {formState.isSubmitting ? t('signIn.signingIn') : t('signIn.title')}
        </Button>
      </form>
      {session.mode === 'local' ? (
        <p className={styles.local}>
          <Trans i18nKey="signIn.localMode" values={TEST_USER} components={{ email: <strong />, password: <strong /> }} />
        </p>
      ) : null}
    </SignInFrame>
  )
}

/** When `/api/config` can't be loaded, there's nothing to sign in with yet. */
export function SignInUnavailable({ retry }: { retry: () => void }) {
  const t = useText()
  return (
    <SignInFrame title={t('signIn.unavailableTitle')}>
      <p className={styles.text}>{t('signIn.unavailable')}</p>
      <Button variant="primary" className={styles.submit} onClick={retry}>
        {t('actions.tryAgain')}
      </Button>
    </SignInFrame>
  )
}
