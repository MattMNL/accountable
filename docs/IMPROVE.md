# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change:
   - the findings of the review and of ui-check, in their reports and in `docs/STATUS.md`
   - what the person corrected: their own messages in this change's sessions. Claude Code keeps each session in `~/.claude/projects/`, in a folder named after the project's path, one `.jsonl` file per session, with its subagents' in a folder beside it. Each line's `gitBranch` says which change it belongs to. What led to a change, such as a review or a question, is often under `main`, from before its branch was made. On a new computer, copy that folder over first. A long session is summed up along the way, in messages that start "This session is being continued": their "Errors and fixes" lists what the agent got wrong and put right by itself.
   - what the checks caught: in the same sessions, the Stop hook's blocks (messages that start "Stop hook feedback"), the commands a hook refused ("PreToolUse") and the `npm run check` failures; the commands that failed, when several failed for the same reason; and any failed CI runs. `gh` looks at the course's repository unless it's told otherwise, so name the fork: `gh run list -R <owner>/accountable --branch <branch>`. Look at `main`'s runs since the last round too, because a run that fails after a merge belongs to no branch. A branch that was never pushed has no runs: suggest pushing it before the merge. Without `gh`, or when it isn't signed in, a public fork's runs are at `https://api.github.com/repos/<owner>/accountable/actions/runs`, and a failed job's errors at `/check-runs/<job id>/annotations`.
   - each mistake under "Seen once" below: whether it came back on this change
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead, fix every case it finds, and test it by making the mistake on purpose. Test a new test the same way: see it fail without the fix. If a new check trips on something that's right, find out why before you make an exception: it may show that an older check never saw it. A mistake has happened twice if it's under "Seen once" below, if the code or `docs/STATUS.md` shows it from an earlier change, or if it happened several times on this one. Search those for it, not the past change folders, which AGENTS.md says not to read.
3. Add each mistake seen for the first time to "Seen once", and take out the ones step 2 dealt with.
4. Remove anything out of date in AGENTS.md, docs/REVIEW.md, this file and the docs they name. Check that each path they name exists, spelled with the same case: a Mac's disk ignores case, but git and CI don't. In docs/STATUS.md, look for what was waiting on something that has happened since, such as "until that's merged" or "not yet run", and what was true only of a computer that's no longer used.
5. Record in docs/STATUS.md what this round changed, under the change.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Seen once

Mistakes seen on one change so far. If one comes back, step 2 turns it into a check or a rule.

- **A harness fix made on a product change's branch** (dark-mode). The Stop hook change was made on `dark-mode` without being in its intent or plan, and later moved to its own branch.
- **Right on one computer, wrong once hosted** (multi-user). "Today" came from the server's clock, the banner for a server that's down said to run `npm run dev`, and FastAPI's `/docs` pages were open to anyone.
- **A protection that rests on a setting outside the repo, and not in the spec** (multi-user). Only Supabase's "Allow new users to sign up" being off keeps strangers out, and neither the spec nor the setup steps said so.
- **Server data copied into state** (multi-user). `/api/config` is kept in `useState`, against rule 6 in `docs/STANDARDS.md`. Still open.
- **A change built on a value that hadn't caught up** (responsive-design). The function given to React Router's `setSearchParams` gets the address last drawn, not the one last set, so a second quick change to a table's search, sort or filter brought the old value back.
- **A timer left running after its part of the page had gone** (responsive-design). The messages' 200 ms timer outlived a test and failed CI on `main` after the `multi-user` merge, and nobody noticed. The same commit had passed on its branch.
- **Room made for one language at the cost of another** (i18n). A column of the Contacts table, narrowed to fit the Dutch, split every phone number in English over two lines. ui-check found it.
- **A page that should have looked the same, and didn't** (faster-loading). Importing the fonts another way changed the spacing in words that start with "A". Every test passed. Only screenshots of `main`'s build and the branch's, compared pixel for pixel, showed it.
- **A library's helper replaced, and part of what it did lost** (faster-loading). supabase-js kept a path in Supabase's address, and the code that took its place dropped it. The agent had read the helper's code, but tried only an address without a path. The review found it.
- **A component that listens to a query it doesn't read** (faster-loading). TanStack Query then draws it again at every change. The record pages asked for their timeline this way, and the review found it.
- **A test of an agent that was made easier by its own instructions** (ios-check). The first version of its checklist named the two faults it had to find, so finding them would have proved nothing. The agent noticed it before the first run.
- **The model asked why it had missed something** (ios-check). That was refused, as a request for its private reasoning. Giving a new session only the picture, and asking what's in it, answered the same question.
- **A browser's value taken for what its name says** (iphone-fixes). `visualViewport.scale` was read as "zoomed in by pinching", and Safari also raises it when the text is enlarged. So the fix did nothing at 200%, which the simulator showed and no test did.
- **A size measured right after changing it** (iphone-fixes). With reduced motion, `global.css` gives every change a very short transition, so the old size was still there. The browser tests found it once they ran with reduced motion.
- **A fault called fixed after trying it in one setting** (iphone-fixes). The forms were tried at normal text size only, and `ios-check` found the same fault at 200%.
