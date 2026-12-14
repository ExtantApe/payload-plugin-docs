# Payload decisions

Owner's exact words, date, where said. Newest last.

- 2026-12-14, project instructions. "You may merge a passing PR when the owner agreed its purpose ahead of time. Never push to main or force-push."
- 2026-12-14, project instructions. "The owner decides anything that goes out, deploys, publishes or deletes."
- 2026-12-14, project instructions. "Captive Origins is a separate company. Never open its folders or data."
- 2026-12-14, project instructions. "Cut the release in the same pass that merges a change to a published package; the owner approves any first publish."
- 2026-12-14, project instructions. "Codex may do plugin access logic only with tests first and a security reviewer probing the result."
- 2026-12-14, project memory. Goal: Captive Origins contributes `co/` pull requests and does not own the plugins. Payload sets up its own guards and suggests studio-wide changes to Infrastructure.

## Conflicts noted

- An older instruction set said "never merge". The 2026-12-14 owner rule above replaces it. Merge command from earlier notes: `gh pr merge <n> --merge --admin --match-head-commit <sha>`, never squash. Not yet confirmed with the owner for this pipeline, so merges wait for the purpose-agreed check on each PR.
