# Standards

How code is written in Accountable. Where a tool can check a rule, the tool decides.

## 1. Naming

- Components and their files are PascalCase (`DealForm.tsx`). Other TypeScript files, functions and variables are camelCase (`api.ts`, `moveDeal`). Python uses snake_case.
- Named exports only, no default exports.
- Full words, no abbreviations: `organization`, not `org`; `button`, not `btn`. Only universal short forms such as `id`, `url` and `api` are allowed.
- Booleans read as questions. They start with `is`, `has`, `can` or `should`: `isLate`, `hasFollowUp`.
- A component's own event handlers are named `handleX`, such as `handleSave`. The props it takes for events are named `onX`, such as `onSave`.

## 2. Formatting and linting

- Prettier formats the TypeScript and CSS. ESLint lints the TypeScript, with the `react-hooks` and `jsx-a11y` rules. Ruff formats and lints the Python.
- Style is never argued in review: the tools decide.

## 3. Types

- TypeScript runs in strict mode.
- No `any`, and no non-null `!` outside tests.
- An `as` cast only where TypeScript can't see what the code already knows: data from the API, a value the code has just checked, or a library's loose types. Never to hide a real mismatch.
- No type or lint suppressions, in either language: no `@ts-ignore`, `eslint-disable`, `# type: ignore` or `# noqa`.
- Python has type hints throughout, and a type checker checks them.
- Data is validated where it comes in: forms with Zod, API requests with Pydantic.

## 4. Size and complexity

- No function goes over a cyclomatic complexity of 15.
- There's no line limit, but a function or component that does more than one thing is split.

## 5. Structure

- Each business area, such as the CRM, has one folder in the backend and one in the frontend, such as `crm/`. What any area needs is at the top level, which imports no area, and no other area imports `crm/` (Decision 47).
- In the backend, `routes/` handles HTTP only. The modules beside it hold the queries and the rules, and know nothing about HTTP.
- In the frontend, an area has a folder for each of its features, such as `crm/deals/`, with its pages, forms, query hooks (`api.ts`) and form schema (`schema.ts`). Components live in `components/` and helpers in `lib/`: the area's own if only its features share them, and the top level's if any area would.
- An area's features may use each other's components, hooks and types, such as the activities `Timeline` on a record page. Imports never form a cycle, and code that only one feature uses stays in that feature.
- Logic worth testing lives in plain `.ts` files with tests beside them, not inside components.

## 6. State and effects

- Server data lives only in TanStack Query. It's never copied into `useState` or a store: read it from the query, and change it through mutations. A delete, or archiving and restoring, may call the API directly, as long as it then refreshes the queries it affects and says when it fails.
- State worth keeping or sharing lives in the URL: search, sort, filters and the open tab. A refresh, the Back button and a shared link all keep it.
- `useEffect` is a last resort, only to sync with something outside React. Values that come from props or state are worked out during render, and events are handled in their handlers.
- No global state library, such as Redux or Zustand. Context is only for what's truly app-wide, such as toasts.

## 7. Markup and styling

- Semantic HTML before ARIA: a native `button`, `a`, `table` or `label` first, and ARIA only when no element does the job. Never a `div` with a click handler.
- Every colour, spacing, radius, shadow and font size comes from a variable in `styles/tokens.css`. No hex codes or pixel values in component CSS unless necessary.
- Desktop is the default, and smaller screens only add rules, after it in the same file. A media query for a layout's size uses one of the five in `lib/screen.ts`, written out in full, because CSS can't read a variable there: `(width < 768px), (width < 1280px) and (height < 500px)` for a phone, `(width < 500px)` for a phone held upright, `(width < 320px)` for a phone with large text, `(768px <= width < 1280px) and (height >= 500px)` for a tablet, and `(width < 1280px)` for both. `styles/breakpoints.test.ts` checks them. Use `useScreen` only where the layouts draw something different, and never put a form or a search box inside that part.
- Styles live in a `.module.css` file beside the component. No `style` attributes unless necessary, and global class names only in `global.css`.
- Keyboard and screen reader first. Every control works by keyboard with visible focus, every input has a label, and new UI is checked with axe and by hand with a screen reader.

## 8. Errors

- Never swallow an error. Every `catch` either handles the error with a message the user can act on, or rethrows it. No empty `catch` blocks and no bare `except`.
- Inner code throws, and the boundaries catch: routes, query hooks and an error boundary turn errors into replies or messages.
- Messages say what to do: "Enter a date.", not "Invalid input". The client and the server use the same words, and the page finds them by the error's code (Decision 43).
- No `console.log` or `print` left in committed code. A real problem is logged once, where it's caught.

## 9. Tests

- Test behaviour, not implementation. Query by role and label as a user would, and check what they see. No snapshot tests, and no tests of private helpers.
- Every bug fix comes with a test that fails before the fix and passes after it.
- Test names are sentences that say what happens, in plain words, such as "a card dropped last in its column stays there after a refresh".
- Unit test coverage stays at 80% or more.

## 10. Comments

- Comments say why, not what. The code says what it does, and comments explain reasons, trade-offs and anything surprising, never a change's intent or plan.
- Code that carries out a rule names its ID in the spec (`docs/spec.md` and `docs/specs/`), such as PIPE-6 or Decision 16, so code and spec can be traced both ways.
- Every exported function, component and type has a short doc comment: `/** */` in TypeScript, a docstring in Python.
- No commented-out code. A TODO isn't committed unless it names an issue.

## 11. Text and languages

- Every text is in the catalogues in `frontend/src/locales/`, in all three languages, and none in the code. ESLint refuses it there (Decision 42).
- Each message is a whole sentence with places for names and numbers, never put together from parts.
- A component that shows text, or a date, a number or an amount, calls `useText`, even if it uses only a formatter. Without it, it can keep the old language.
- Dates, numbers and money are written by `lib/dates.ts` and `lib/format.ts`, never by hand.

## 12. Speed

- Use Vercel's React skill when writing, reviewing or restructuring React code: `vercel:react-best-practices` in Claude Code's Vercel plugin, or [its source](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices). Where it disagrees with this file or the spec, they win.
- The skill is written for Next.js. Its `server-` rules don't apply here. Read `next/dynamic` as `React.lazy`, and SWR as TanStack Query.
- Requests that don't need each other's answer start together. A child component never waits for its parent's data to ask for something the address already gives.
- A large library that only one page needs is loaded with `import()`, not with the rest of the app. Small pages and components aren't split up.
- Import the part of a library that's used, not the whole of it.
- Measure on a production build before and after a change made for speed, and keep it only if it's faster. Memoize what a measurement shows is slow, not by habit.
