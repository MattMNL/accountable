import { Languages } from 'lucide-react'
import { languageChoices, setLanguage, useLanguage, useText } from '../lib/language'
import { SelectBox } from './SelectBox'

/** The languages as a small dropdown, for the sign-in screen, which has no user menu (LANG-2). */
export function LanguagePicker() {
  const t = useText()
  const { choice } = useLanguage()
  return (
    <SelectBox
      label={t('language.title')}
      icon={<Languages size={16} aria-hidden="true" />}
      value={choice}
      options={languageChoices(t)}
      onChange={setLanguage}
    />
  )
}
