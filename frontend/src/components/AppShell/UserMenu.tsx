import { Languages, LogOut, Monitor, Moon, Settings, Sun } from 'lucide-react'
import { useId } from 'react'
import { useSignedIn } from '../../auth/session'
import { initials } from '../../lib/initials'
import { languageChoices, setLanguage, useLanguage, useText } from '../../lib/language'
import { setTheme, useTheme } from '../../lib/theme'
import { Menu, MenuContent, MenuItem, MenuLink, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger } from '../Menu'
import styles from './AppShell.module.css'

const THEMES = [
  { value: 'light', icon: Sun },
  { value: 'dark', icon: Moon },
  { value: 'system', icon: Monitor },
] as const

/** The menu under your initials, at the right of the top bar (NAV-4): your name and email, the theme, the language,
 * the company's settings, and signing out. If the browser blocks site data, the theme and the language still change
 * for this visit, and the menu says the choice can't be kept (Decisions 26 and 41). */
export function UserMenu() {
  const { user, signOut } = useSignedIn()
  const t = useText()
  const theme = useTheme()
  const language = useLanguage()
  const languages = languageChoices(t)
  const canRemember = theme.canRemember && language.canRemember
  const hintId = useId()
  const describedBy = canRemember ? undefined : hintId
  const letters = initials(user.name)
  // Not modal, like the card menu: a modal menu hides the rest of the page from screen readers
  // while its controls can still take the focus. The arrow keys, Escape and a click outside work
  // the same.
  return (
    <Menu modal={false}>
      {/* The name starts with the initials, so someone who speaks what they see can press it. */}
      <MenuTrigger className={styles.userButton} aria-label={t('userMenu.signedInAs', { initials: letters, name: user.name })}>
        <span aria-hidden="true">{letters}</span>
      </MenuTrigger>
      <MenuContent>
        <div className={styles.userCard}>
          <p className={styles.userName}>{user.name}</p>
          {user.email ? <p className={styles.userEmail}>{user.email}</p> : null}
        </div>
        <MenuSeparator />
        <MenuRadioGroup
          label={t('theme.title')}
          value={theme.choice}
          onValueChange={(value) => {
            const picked = THEMES.find((each) => each.value === value)
            if (picked) setTheme(picked.value)
          }}
        >
          {THEMES.map(({ value, icon: Icon }) => (
            <MenuRadioItem key={value} value={value} icon={<Icon size={16} aria-hidden="true" />} describedBy={describedBy}>
              {t(`theme.${value}`)}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuRadioGroup
          label={t('language.title')}
          icon={<Languages size={14} aria-hidden="true" />}
          value={language.choice}
          onValueChange={(value) => {
            const picked = languages.find((each) => each.id === value)
            if (picked) setLanguage(picked.id)
          }}
        >
          {languages.map(({ id, label, lang }) => (
            <MenuRadioItem key={id} value={id} lang={lang} describedBy={describedBy}>
              {label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
        {canRemember ? null : (
          <p id={hintId} className={styles.menuHint}>
            {t('userMenu.cantRemember')}
          </p>
        )}
        <MenuSeparator />
        <MenuLink icon={<Settings size={16} aria-hidden="true" />} to="/settings">
          {t('pages.settings')}
        </MenuLink>
        <MenuItem icon={<LogOut size={16} aria-hidden="true" />} onSelect={() => void signOut()}>
          {t('userMenu.signOut')}
        </MenuItem>
      </MenuContent>
    </Menu>
  )
}
