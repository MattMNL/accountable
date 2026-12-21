# Dark mode

Part of the spec. Start with [`docs/spec.md`](../spec.md), which has the summary of the whole product and says which file holds each ID.

Its colours are under "Colour" in [visual-design.md](visual-design.md), and its tests under "Testing" in [harness.md](harness.md).

## Requirements

- **GEN-6** There's a dark mode as well as the light one, across every section, including the charts, dialogs, menus, tooltips and messages. Light is the default. The choice is remembered in the browser, not the database, so each browser keeps its own and `npm run seed` doesn't change it. It's applied before the page is drawn, so a dark page never shows light first (Decision 26).
- **NAV-4** A switch labelled "Dark mode" at the foot of the sidebar, below the page links, turns dark mode on and off from any page (GEN-6). If the browser blocks site data, the switch still works until the page is reloaded, and a line under it says the choice can't be kept.

## Decisions

- **Decision 26. Where dark mode is kept, and drawing it dark from the start.** The choice belongs to the browser, not the data, so it's kept in `localStorage` under `accountable-theme`. Only `dark` means dark: a missing or unknown value is light.
  - A short script in `index.html`'s `<head>` reads it before anything is drawn and, for dark, sets `data-theme="dark"` and `color-scheme: dark` on `<html>`. It holds no colours, so they all stay in the tokens.
  - `lib/theme.ts` uses the same key. `setTheme` saves the choice and sets or removes the attribute, and `useTheme` reads it through `useSyncExternalStore`, with no context or effect.
  - The attribute sits on `<html>`, so the dialogs, menus, tooltips and toasts that Radix draws outside the app follow the mode too, and `color-scheme` makes the browser's own date pickers, dropdown lists and scrollbars match.
  - If the browser blocks site data, reading and saving throw. The page then starts light, the switch still changes the mode until a reload, and a line under the switch says why the choice isn't kept.
