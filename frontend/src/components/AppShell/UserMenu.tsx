import { LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { useId } from 'react'
import { useSignedIn } from '../../features/auth/session'
import { initials } from '../../lib/initials'
import { setTheme, useTheme } from '../../lib/theme'
import { Menu, MenuContent, MenuItem, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from '../Menu'
import styles from './AppShell.module.css'

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

/** The menu under your initials, at the right of the top bar (NAV-4): your name and email, the
 * theme, and signing out. If the browser blocks site data, the theme still changes for this visit,
 * and the menu says the choice can't be kept (Decision 26). */
export function UserMenu() {
  const { user, signOut } = useSignedIn()
  const { choice, canRemember } = useTheme()
  const hintId = useId()
  const letters = initials(user.name)
  // Not modal, like the card menu: a modal menu hides the rest of the page from screen readers
  // while its controls can still take the focus. The arrow keys, Escape and a click outside work
  // the same.
  return (
    <Menu modal={false}>
      {/* The name starts with the initials, so someone who speaks what they see can press it. */}
      <MenuTrigger className={styles.userButton} aria-label={`${letters}, signed in as ${user.name}`}>
        <span aria-hidden="true">{letters}</span>
      </MenuTrigger>
      <MenuContent>
        <div className={styles.userCard}>
          <p className={styles.userName}>{user.name}</p>
          {user.email ? <p className={styles.userEmail}>{user.email}</p> : null}
        </div>
        <MenuSeparator />
        <MenuRadioGroup
          label="Theme"
          value={choice}
          onValueChange={(value) => {
            const picked = THEMES.find((theme) => theme.value === value)
            if (picked) setTheme(picked.value)
          }}
        >
          {THEMES.map(({ value, label, icon: Icon }) => (
            <MenuRadioItem
              key={value}
              value={value}
              icon={<Icon size={16} aria-hidden="true" />}
              describedBy={canRemember ? undefined : hintId}
            >
              {label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {canRemember ? null : (
          <p id={hintId} className={styles.menuHint}>
            Your browser blocks site data, so this lasts until you reload. Allow site data for Accountable to keep it.
          </p>
        )}
        <MenuSeparator />
        <MenuItem icon={<LogOut size={16} aria-hidden="true" />} onSelect={() => void signOut()}>
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
