import { Trans } from 'react-i18next'
import { MomentText } from '../components/DateText'
import { LoadProblem } from '../components/LoadProblem'
import { PageHeader } from '../components/PageHeader'
import { Loading, SkeletonBlock } from '../components/Skeleton'
import { useText } from '../lib/language'
import { useSettings, type Settings } from './api'
import styles from './Settings.module.css'
import { SettingsForm } from './SettingsForm'

/** The Settings page, which the user menu opens: one form, ready to change, with the company's details (SET-1). */
export function SettingsPage() {
  const t = useText()
  const { data: settings, isError, error } = useSettings()
  return (
    <>
      <PageHeader title={t('pages.settings')} facts={settings ? <LastChanged settings={settings} /> : undefined} />
      {settings ? <SettingsForm settings={settings} /> : isError ? <LoadProblem what="settings" error={error} /> : <LoadingPanels />}
    </>
  )
}

/** "Last changed by Dana Ortiz, Dec 3, 2:15 PM" (SET-4). */
function LastChanged({ settings }: { settings: Settings }) {
  useText()
  return (
    <p className={styles.lastChanged}>
      <Trans
        i18nKey="settings.lastChanged"
        components={{ name: <span>{settings.updated_by_name}</span>, time: <MomentText value={settings.updated_at} /> }}
      />
    </p>
  )
}

/** Grey shapes about as tall as the three panels. */
function LoadingPanels() {
  const t = useText()
  return (
    <Loading label={t('loading.settings')}>
      <div className={styles.panels}>
        <SkeletonBlock height={380} radius={12} />
        <SkeletonBlock height={260} radius={12} />
        <SkeletonBlock height={160} radius={12} />
      </div>
    </Loading>
  )
}
