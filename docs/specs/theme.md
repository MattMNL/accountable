# The theme and the user menu

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

The menu's languages are in [language.md](language.md). The theme's colours are under "Colour" in [visual-design.md](visual-design.md), and its tests under "Testing" in [harness.md](harness.md).

## Requirements

- **GEN-6** There's a dark theme as well as the light one, across every section, including the charts, dialogs, menus, tooltips and messages. The theme is Light, Dark or System. System, the default, follows the device's own setting, and changes with it while the page is open. The choice is remembered in the browser, not the database, so each browser keeps its own and `npm run seed` doesn't change it. It's applied before the page is drawn, so a dark page never shows light first (Decision 26).
- **NAV-4** A menu under your initials, at the right of the top bar on every page, shows your name and email, the theme (GEN-6) and the language (LANG-2), each with the current one ticked, "Settings", which opens the company's settings (SET-1), and "Sign out" (AUTH-4). If the browser blocks site data, the theme and the language still change until the page is reloaded, and a line in the menu says the choice can't be kept.

## Decisions

- **Decision 26. Where the theme is kept, and drawing it dark from the start.** The choice belongs to the browser, not the data, so it's kept in `localStorage` under `accountable-theme`, as `light`, `dark` or `system`. A missing or unknown value is System.
  - A short script in `index.html`'s `<head>` reads it before anything is drawn. For Dark, or for System on a device set to dark (`prefers-color-scheme: dark`), it sets `data-theme="dark"` and `color-scheme: dark` on `<html>`. It holds no colours, so they all stay in the tokens.
  - `lib/theme.ts` uses the same key. `setTheme` saves the choice and sets or removes the attribute, and `useTheme` reads it through `useSyncExternalStore`, with no context or effect. `followTheDevice`, which `main.tsx` calls once, listens for the device's setting to change and, while System is chosen, changes the page with it, on every screen, the sign-in screen included.
  - The attribute sits on `<html>`, so the dialogs, menus, tooltips and toasts that Radix draws outside the app follow the mode too, and `color-scheme` makes the browser's own date pickers, dropdown lists and scrollbars match.
  - If the browser blocks site data, reading and saving throw. The page then follows the device, the menu still changes the theme until a reload, and a line in the menu says why the choice isn't kept.
  - The default was Light until the user menu came. With System, someone whose device is set to dark sees Accountable dark on their first visit.

## Screens

- **The user menu** (NAV-4).
  - Its button, at the right of the top bar and lined up with the page's right edge, is a 40 px circle in `--inverse` with your initials in `--on-inverse`, 14 px semibold. The initials are the first letters of the first and last words of your name (detail 26), split at spaces, dots, dashes and underscores, so a name taken from an email such as `dana.ortiz` gives "DO". A ring in `--nav-hover` shows on hover and while the menu is open.
  - The menu, like the card menu, opens below the button, lined up with its right edge: your name in semibold and your email in muted ink, a line, the "Theme" group with Light, Dark and System, each with its icon (a sun, a moon, a screen) and a tick in `--primary-text` beside the current one, the "Language" group ([language.md](language.md)), then a line, "Settings" with a gear and "Sign out" with its icon. "Settings" is a link, so it can be opened in a new tab. Choosing anything closes the menu. It's the same on a phone and a tablet. It always fits inside the window, and scrolls when it's taller, as on a turned phone.
  - When the browser blocks site data, a muted line under the two groups says "Your browser blocks site data, so this lasts until you reload. Allow site data for Accountable to keep it."

## Accessibility design

- The button's name is "DO, signed in as Dana Ortiz", and the menu takes its name from the button. The name starts with the initials, so someone using voice control can say what they see (WCAG 2.5.3, Label in Name). axe leaves out anything in brackets when it compares them, so the initials aren't in brackets.
- The menu isn't modal, like the card menu: a modal menu hides the rest of the page from screen readers while its controls can still take the focus, which axe flags.
- It's a Radix dropdown menu: Enter, Space or the down arrow opens it with the focus on Light, the arrow keys move, Enter chooses, and Escape or a click outside closes it and gives the focus back to the button.
- The themes and the languages are `menuitemradio`s in two groups, so a screen reader says which of each is chosen. When the choice can't be kept, each is described by the line that says so.
