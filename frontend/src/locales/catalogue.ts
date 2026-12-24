import type { en } from './en'

/** Every text of the English catalogue, as a text of any wording, with the plurals a language has besides
 * English's two: `deals_one` and `deals_other` in English ask Spanish for `deals_many` too. */
type Texts<T, ExtraPlural extends string> = {
  readonly [Key in keyof T]: T[Key] extends string ? string : Texts<T[Key], ExtraPlural>
} & {
  readonly [Key in keyof T as Key extends `${infer Text}_other` ? `${Text}_${ExtraPlural}` : never]: string
}

/** What a language's catalogue must hold: a text for each of English's, so a missing or misspelled
 * key fails the type check (Decision 42). `ExtraPlural` names the plural forms, as `Intl.PluralRules` calls
 * them, that the language has besides "one" and "other". */
export type Catalogue<ExtraPlural extends string = never> = Texts<typeof en, ExtraPlural>
