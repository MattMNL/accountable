import { Moon } from 'lucide-react'
import { Switch } from 'radix-ui'
import { useId } from 'react'
import { setTheme, useTheme } from '../../lib/theme'
import styles from './AppShell.module.css'

/** The "Dark mode" switch at the foot of the sidebar (NAV-4, GEN-6). If the browser blocks site
 * data, it still works for this visit, and says it can't remember the choice (Decision 26). */
export function ThemeSwitch() {
  const { theme, canRemember } = useTheme()
  const switchId = useId()
  const hintId = useId()
  return (
    <div className={styles.theme}>
      <div className={styles.themeRow}>
        <Moon size={18} aria-hidden="true" />
        <label htmlFor={switchId} className={styles.themeLabel}>
          Dark mode
        </label>
        <Switch.Root
          id={switchId}
          className={styles.switch}
          checked={theme === 'dark'}
          onCheckedChange={(isOn) => setTheme(isOn ? 'dark' : 'light')}
          aria-describedby={canRemember ? undefined : hintId}
        >
          <Switch.Thumb className={styles.thumb} />
        </Switch.Root>
      </div>
      {/* Read out when it appears, which can be the moment the choice fails to save. */}
      <div aria-live="polite">
        {canRemember ? null : (
          <p id={hintId} className={styles.themeHint}>
            Your browser blocks site data, so this lasts until you reload. Allow site data for Accountable to keep it.
          </p>
        )}
      </div>
    </div>
  )
}
