# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change:
   - the review's findings, in the review and in `docs/STATUS.md`
   - what the person corrected: their own messages in this change's sessions. Claude Code keeps each session in `~/.claude/projects/`, in a folder named after the project's path, one `.jsonl` file per session.
   - what the checks caught: the Stop hook's blocks and the `npm run check` failures in the same sessions, and any failed CI runs
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, and fix every case it finds. A mistake has happened twice if it's under "Seen once" below, or if the code shows it from an earlier change. Search the code for it, not the past change folders, which AGENTS.md says not to read.
3. Add each mistake seen for the first time to "Seen once", and take out the ones step 2 dealt with.
4. Remove anything out of date in AGENTS.md, docs/REVIEW.md, this file and the docs they name. Check that each path they name exists, spelled with the same case: a Mac's disk ignores case, but git and CI don't.
5. Record in docs/STATUS.md what this round changed, under the change.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes seen on one change so far. If one comes back, step 2 turns it into a check or a rule.

- **The plan's checks by hand left until after the review** (dark-mode). The plan had the other browsers and the screen reader checked before the review, but they were left for the Test stage.
- **A harness fix made on a product change's branch** (dark-mode). The Stop hook change was made on `dark-mode` without being in its intent or plan, and later moved to its own branch.
- **The Stop hook's checks running beside a full run** (dark-mode). The agent ended a turn while its own `npm run check` ran in the background. The hook's `check:quick` then failed, because Vitest found the coverage folder in use by the other run.
- **A Vitest test timing out under load** (dark-mode). Other programs kept the machine busy, and the test passed when run again.
- **New tokens missing from the spec** (dark-mode). The spec's colour tables left out several of the tokens the change added, and some of their dark values.
