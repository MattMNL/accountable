# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change:
   - the review's findings, in the review and in `docs/STATUS.md`
   - what the person corrected: their own messages in this change's sessions. Claude Code keeps each session in `~/.claude/projects/`, in a folder named after the project's path, one `.jsonl` file per session. Each line's `gitBranch` says which change it belongs to.
   - what the checks caught: in the same sessions, the Stop hook's blocks (messages that start "Stop hook feedback"), the commands a hook refused ("PreToolUse") and the `npm run check` failures; and any failed CI runs. `gh` looks at the course's repository unless it's told otherwise, so name the fork: `gh run list -R <owner>/accountable --branch <branch>`.
   - each mistake under "Seen once" below: whether it came back on this change
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, fix every case it finds, and test it by making the mistake on purpose. A mistake has happened twice if it's under "Seen once" below, if the code or `docs/STATUS.md` shows it from an earlier change, or if it happened several times on this one. Search those for it, not the past change folders, which AGENTS.md says not to read.
3. Add each mistake seen for the first time to "Seen once", and take out the ones step 2 dealt with.
4. Remove anything out of date in AGENTS.md, docs/REVIEW.md, this file and the docs they name. Check that each path they name exists, spelled with the same case: a Mac's disk ignores case, but git and CI don't. In docs/STATUS.md, look for what was waiting on something that has happened since, such as "until that's merged" or "not yet run".
5. Record in docs/STATUS.md what this round changed, under the change.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes seen on one change so far. If one comes back, step 2 turns it into a check or a rule.

- **A harness fix made on a product change's branch** (dark-mode). The Stop hook change was made on `dark-mode` without being in its intent or plan, and later moved to its own branch.
- **New tokens missing from the spec** (dark-mode). The spec's colour tables left out several of the tokens the change added, and some of their dark values.
- **Right on one computer, wrong once hosted** (multi-user). "Today" came from the server's clock, the banner for a server that's down said to run `npm run dev`, and FastAPI's `/docs` pages were open to anyone.
- **A protection that rests on a setting outside the repo, and not in the spec** (multi-user). Only Supabase's "Allow new users to sign up" being off keeps strangers out, and neither the spec nor the setup steps said so.
- **A test that didn't send what the app sends** (multi-user). "A save that changes nothing changes no one" was tested with an empty request, but the forms send every field, so the test passed while the app broke the rule.
- **Server data copied into state** (multi-user). `/api/config` is kept in `useState`, against rule 6 in `docs/STANDARDS.md`. Still open.
- **A layout claim made before measuring** (multi-user). The agent said two columns of the Deals table had width to spare. Measured in the browser, they needed nearly all of it.
