# Plan: ios-check

The intent is in `intent.md`. Nothing in the app itself changes: no code in `frontend/` or `backend/`.

## How it works

`ios-check` (Sonnet) → `npm run ios -- <command>` → `scripts/ios.mjs` → Apple's `simctl` and Facebook's `idb` → Safari on the simulator → a copy of the app on this computer.

A simulator shares the Mac's network, so Safari opens the copy at `localhost`. No forwarder is needed (Decision 21).

### The command

| Command | What it does |
|---|---|
| `start` | Checks for Xcode and `idb`, starts the copy of the app, makes the two simulators if they aren't there, and boots them |
| `stop` | Shuts down those two simulators and the copy of the app, and deletes its temporary data |
| `open <device> <page>` | Opens a page of the copy, such as `/pipeline`. It takes a path only, never a full address |
| `read <device>` | Lists what's on the page: each name, role, state, value and position |
| `look <device> <name>` | Saves a screenshot in `.playwright-mcp/ios-check/`, which git ignores |
| `tap`, `type`, `swipe`, `drag` | One gesture. `tap` and `drag` take a name from `read`, or a position |
| `scroll`, `close` | Added after the first runs: bring something into view without a tap, and close the keyboard, a date picker or a menu of Safari's |
| `turn <device> upright\|sideways` | Turns the device |
| `mode <device> light\|dark` | Sets the device's light or dark mode |
| `text <device> 100\|200` | Sets Safari's text size for the page |

`<device>` is `iphone` or `ipad`.

### What keeps it safe

- **The data:** `start` uses `startServers` in `scripts/servers.mjs` in local mode, with a new SQLite file in a temporary folder, on ports 8123 and 5193. Before it opens Safari, it asks `/api/config` for the mode, and stops if that isn't `local`.
- **The commands:** a PreToolUse hook, `.claude/hooks/ios-check-only.mjs`, lets the agent's Bash run a single `npm run ios -- …` and nothing else: no pipes, lists, `$( )` or redirects. If the hook itself fails, it refuses. The reviewer has a hook for the same reason (Decision 28).
- **The person's simulators:** every command finds its device by our two names, and never uses "the one that's booted".

## Files

**New**
- `scripts/ios.mjs`: the command
- `.claude/hooks/ios-check-only.mjs`: the hook
- `.claude/agents/ios-check.md`: the subagent, with Read, Grep, Glob and Bash, and the brand skill. What to look for and the report's form follow `ui-check.md`

**Changed**
- `package.json`: the `ios` script
- `.mcp.json`: the `ios-simulator` server out, if agreed
- `AGENTS.md`: three subagents, not two; and the rule to ask for a look on an iPhone becomes: run `ios-check`, then ask only for what it can't show
- `docs/specs/harness.md`: Decision 28, a new Decision 46 (why a simulator, why `idb` and not the MCP server, why it isn't in the checks), the commands, and "By hand"
- `docs/specs/architecture.md`: the new files in the folder list
- `docs/spec.md`: Decision 46 in the index
- `docs/STATUS.md`: Xcode and `idb` as an optional step under "Install once", for a Mac, and this change's results

## Order of work

1. The spec.
2. `scripts/ios.mjs`: `start`, `stop`, `open`, `look` and `read`.
3. The gestures, `turn`, `mode` and `text`.
4. The hook, tried on sample commands.
5. The subagent, run on the app as it is.
6. The two known faults.
7. AGENTS.md, the folder list and STATUS.md.

## Risks

1. **A new Xcode or iOS breaks `idb`,** which relies on parts of the simulator that Apple doesn't document. `start` prints the versions it found, STATUS.md records the ones that work, and the check on a real device is there to fall back on.
2. **iOS's own messages cover the page.** In the trial these were "What's New in Safari", "Save Password?" and a tip about the keyboard. The simulators are kept between runs, so each first-time tip comes once, and the agent is told how to close them.
3. **A tap lands in the wrong place** when the page has scrolled or the text is larger. Taps go by name, with the position read just before.
4. **`read` returns too much.** Raw, one page was 300,000 characters. The command keeps only the page's own named parts, one short line each.
5. **It reports faults that aren't there,** such as Safari's own look. The agent quotes the spec for each finding, and each one is checked before anything is fixed.
6. **People trust it too far.** A simulator uses the Mac's speed and a mouse-like touch. The report always ends with what it can't show.
7. **It slows a test run down.** Two simulators and a second app can push a timed test over its limit, so AGENTS.md says not to run it beside the checks.
8. **Safari's own errors aren't seen.** `idb` can't read the browser's console. ui-check and the end-to-end tests cover that in Chrome.

## Proof

**By the agent, before the review**

- *Criterion 1:* one full run by the subagent from nothing running. Afterwards no simulator, port or temporary folder of ours is left.
- *Criterion 2:* the date field's Safari rule in `Field.module.css` taken out for one run, then put back; and the focus ring, on the code as it is. The agent isn't told about either.
- *Criterion 3:* `start` against a stand-in that answers `/api/config` with `supabase` refuses to go on. `open` refuses a full address.
- *Criterion 4:* the hook on at least 40 sample commands, allowed and refused, among them `npm run ios -- look iphone x; rm y`, `npm run dev`, pipes, `$( )` and redirects. `git status` is the same before and after the full run.
- *Criterion 5:* a run with another simulator booted and `npm run dev:local` open on its usual ports. Both are as they were afterwards.
- *Criterion 6:* the report read against `ui-check.md`'s form.
- *Criterion 7:* `start` with `idb`, and then Xcode, hidden from it. `npm run check` passes in full, and CI passes on the branch.
- *Criterion 8:* AGENTS.md and the spec read through, and every path they name exists.

`scripts/` has no unit tests today and isn't part of the coverage, so the command and the hook are proved by these runs, as the reviewer's hook was.

**By you, before the review**

- Read one `ios-check` report and its screenshots, and say whether it would let you skip your own round on the iPhone and the iPad.
