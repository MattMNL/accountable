# Status

## MVP (branch `mvp`)

- **Plan: done.** `docs/intent.md` agreed after an interview. It now settles the delete rules, which links are required, the stage probabilities, close dates for won and lost deals, timelines that roll up to contacts and organizations, a contact becoming a customer when a deal is won, the dashboard's ranges, the Won and Lost columns, a global search, sample data for a B2B software business, and the bars for browsers, scale, accessibility and screen width.
- **Design: spec done.** `docs/spec.md` has the requirements with IDs, the data model, the API, the visual design from the brand skill, the sample data and the commands. All 8 concerns at its top are settled. Install Microsoft Edge before Test, for the check by hand.
- **Design: mockups done.** Three mockups of the dashboard and the pipeline are in `docs/mockups/`, each with a screenshot of both screens: A, Midnight (a Midnight sidebar and the spec's suggested layout), B, Ledger (dense, follow-ups in a rail on the right) and C, Spotlight (roomy, a Midnight hero, columns tinted by stage). Their `README.md` compares them.
- **Design: mockup chosen.** C, Spotlight. `docs/spec.md` records the choice and the reasons under "What the mockups decide", and its visual design sections now follow C.
- **Build: plan written and questioned.** `docs/plan.md` has the files that change, code rules, decisions and what was decided against, nine phases of work, the risks and the tests that prove it. It adds `after_id` to the move endpoint in the spec, so a card can be dropped last in a column, and the spec's repository layout now matches it.
- Next: build it phase by phase in a fresh session.

Nothing is built yet, so there's nothing to run.
