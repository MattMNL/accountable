# Intent: ios-check

## Why

The end-to-end tests and ui-check run only in Chrome, so a fault that shows only in Safari on an iPhone or an iPad reaches the person. They find it by hand, and each change asks them to go through the app on both devices again.

A simulator on the Mac runs the same Safari. A trial on Dec 25, with a simulated iPhone 17 and iPad Air on iOS 27.3, could sign in with the on-screen keyboard, turn the device, switch to dark mode, open the date picker, hold and drag a card, make the text larger, and read the names and roles a screen reader gets. It also found a fault nobody had seen: after a tap on "Log activity", Safari draws a focus ring around the whole form, and Chrome doesn't.

## What

A third subagent, **`ios-check`**, that goes through the app in Safari on a simulated iPhone and iPad and reports what's broken or off-brand, as `ui-check` does in Chrome. It changes no code.

It works through one new command, `npm run ios`, which starts and stops everything it needs and carries out each tap, drag and screenshot.

The person's own check on real devices then shrinks to what a simulator can't show.

## What it checks

On both devices, unless it's asked for less:

- signing in, with the on-screen keyboard open
- Dashboard, Pipeline, Deals, Contacts and Organizations, and one record page of each kind, upright, in light and dark mode
- the Dashboard, the Pipeline and a deal with the device turned
- logging an activity with a follow-up date, and adding a deal, with the keyboard and the date picker open
- on the iPad, holding and dragging a card to another stage, and a swipe that scrolls without moving one
- on the iPhone, moving a card with its menu
- the Dashboard and a deal with Safari's text at 200%
- the names, roles and states that a screen reader gets, on each page it opens

## What stays with the person

- VoiceOver by ear, on a real iPhone
- how touch and speed feel on a real device
- signing in with real Supabase

They're asked for these only when a change touches them.

## Success criteria

1. With nothing running, one request to `ios-check` starts what it needs, does the checks above, reports, and leaves nothing running.
2. It finds two faults we know: a date field wider than its form, when the CSS that fixes it is taken out, and the focus ring around the "Log activity" form.
3. It can't reach the team's data. It uses its own copy of the app in local mode, on its own ports, with sample data in a temporary folder, and refuses to go on if that copy isn't in local mode.
4. It can run only `npm run ios` commands, and none of them changes the project's files, apart from screenshots in a folder git ignores.
5. The person's own simulators, and an app they have running, are left alone.
6. The report has the same form as ui-check's, with a screenshot for each finding, and ends with what it couldn't check.
7. On a computer without Xcode or `idb`, `npm run ios` says what's missing and how to install it. The other commands, the checks and CI work as before, without either.
8. AGENTS.md and the spec say when to run it, and what's still checked by hand.

## Not in this change

- **The focus ring itself.** It's a fault in the product, so it gets its own small change afterwards. Until then it's what proves criterion 2.
- **Automatic tests on the simulator**, in `npm run check` or CI. The checks have to work on Windows and on GitHub's Linux runner, which have no simulator.
- Android, an iPhone app, and the live site.

## Choices to agree

1. **It may change data.** Unlike ui-check, it submits forms and moves cards, because its copy of the app is thrown away afterwards.
2. **It has simulators of its own**, called "Accountable iPhone" (iPhone 17) and "Accountable iPad" (iPad Air 11-inch), so it never signs in on yours or changes their settings.
3. **The `ios-simulator` MCP server comes out of `.mcp.json`.** It can't drag, turn the device or read a web page, and `npm run ios` does everything it can do. With both, there would be two ways to do the same thing. That line is your own edit, not committed yet, so I'll leave it until you agree.
