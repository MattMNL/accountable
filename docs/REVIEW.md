# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. A script says that it worked only when it did what was asked: look at what it does with a word too many, and with something it can't find or reach. Code that uses a value as soon as something else is done, such as a save, a change of the address or a change of size, may still get the old value.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what the plan and the spec say, with nothing missing and nothing extra. The spec is `docs/spec.md` and the area files in `docs/specs/` for every area the change touches. Flag each check in the plan, the ones by hand included, that has no result in `docs/STATUS.md`, unless the plan leaves it until after the merge.
- **Follows STANDARDS.md:** flag code in the change that breaks a rule in `docs/STANDARDS.md`.
- **Tests that can fail:** each new or changed test would fail if what its name says stopped being true. It starts from a state where the fault would show, such as a list with a real filter and sort on it, and sends what the app sends.
- **Described in the spec:** flag any code that the spec doesn't describe, in the area file for the code's area or in `docs/spec.md`'s summary. The spec describes the whole product, so either the spec or the code is missing something.
- **Spec kept up to date:** the change updates every area file that its code affects, and `docs/spec.md` when the summary or the index changes, such as a new area file or a new ID. Each ID is defined in one file, the one the index names, and a new detail or decision takes the next number after the highest in the index. When the change needs something installed, the steps in `docs/STATUS.md` name everything they use themselves.

## What wasn't tried

The reviewer reads the code and can't run the app. A finding about how the app behaves says so, and gives the steps to try it. Whoever fixes the findings tries those steps first, and records a finding that turns out not to be a fault.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
