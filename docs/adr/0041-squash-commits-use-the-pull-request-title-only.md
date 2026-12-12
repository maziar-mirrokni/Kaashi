---
status: accepted
date: 2026-12-12
decision-makers: Project owner (Solution Architect)
---

# Squash commits use the pull request title only

## Context and Problem Statement

ADR-0013 set the default squash commit body to the branch's commit messages.
Each branch commit ends with a `Co-Authored-By: Claude` trailer, so a squash
commit on `main` repeats the trailer once per commit, and GitHub adds it again
at the end. The commit messages also repeat what the pull request description
already says. What should a squash commit on `main` contain?

## Decision Drivers

* A readable history on `main`: one line per story or change.
* Co-author attribution appears once.
* Details remain available.

## Considered Options

* Squash commit message: the pull request title only, with an empty body
* Keep the commit messages, and stop adding the trailer to commits
* Keep the commit messages, and trim the merge message by hand

## Decision Outcome

Chosen option: "the pull request title only", because each commit on `main`
becomes one Conventional Commits line ending in the pull request number, which
links to the full description, commits and test evidence. Branch commits keep
their `Co-Authored-By` trailer.

This supersedes ADR-0013's default squash body; the rest of ADR-0013 stands.

### Consequences

* Good, because `git log` on `main` reads as one line per change.
* Good, because the trailer is no longer repeated.
* Neutral, because whether GitHub adds the co-author trailer once to a
  title-only squash commit is checked on the first merge with this setting.
* Bad, because commit details live on GitHub rather than in `main`'s history;
  the branch commits remain reachable from the pull request.

## Pros and Cons of the Options

### Title only

* Good, because it is short and automatic.
* Bad, because the commit body is empty.

### No trailer on commits

* Good, because the commit messages stay in the history.
* Bad, because Claude's co-authorship is no longer recorded in git.

### Trim by hand

* Good, because the message can be exactly right.
* Bad, because it is a manual step on every merge.

## More Information

Decided by the owner on 2026-12-12, after asking why the trailer appeared many
times in squash commits. The repository setting was changed with the GitHub
API (`squash_merge_commit_message: BLANK`).
