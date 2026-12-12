---
name: ship-pr
description: Use before every commit, push or pull request in Trove. Enforces the branch rules, the version bump and the release-note label, then opens or updates the PR. Never merges.
---

# Ship a pull request

1. `git branch --show-current` must not be `main`.
2. `gh pr list --head <branch> --state all --json number,state`. If any PR is `MERGED` or `CLOSED`,
   the branch is finished: pull `main`, cut a new branch, and move the work there.
3. Version bump: every app whose deployed files changed gets a bump (CLAUDE.md "Versioning").
   Run `node scripts/check-versions.mjs --base main`.
4. Commit with a Conventional Commit subject (`feat(web):`, `fix(api):`, `chore:`, `docs:` …).
   Re-run checks 1–2, then push.
5. Open or update the PR from `.github/pull_request_template.md`:
   - a title that reads as a release note line: it becomes one in GitHub Releases
   - Summary and simple steps to see the change
   - `Fixes WDL-<n>` for Linear-backed work
   - Post-merge action
6. Label the PR for its release-note section (`.github/release.yml`): `enhancement` for new
   capability, `bug` for fixes, `dependencies` for updates; leave unlabelled for internal work.
7. Confirm CI started. For Linear work, confirm Linear shows the PR linked. Never merge and never enable auto-merge.
