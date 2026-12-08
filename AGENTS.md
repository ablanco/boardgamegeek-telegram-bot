# Repository guidance

**Architecture.** Read [ARCHITECTURE.md](ARCHITECTURE.md) before changing Telegram handlers, BGG requests or rendering, or process startup and configuration.

<!-- CODEGRAPH_START -->
## CodeGraph

When `.codegraph/` exists at the repository root, use CodeGraph before searching or reading source to locate code or trace calls. Discover the `codegraph_explore` MCP tool by name if it is deferred, or run `codegraph explore "<symbol names or question>"` if the tool is unavailable. Name a file or symbol to retrieve its source. Use `rg` and direct file reads when the index is absent. Leave indexing to the user.
<!-- CODEGRAPH_END -->

## Verification

- Install the locked dependencies with `npm ci`. For JavaScript changes, run `./node_modules/.bin/eslint index.js src` from the repository root. The repository has no automated test suite.
- Importing `src/bggBot.js` starts Telegram polling. Stub the Telegram and BGG clients before importing it in an offline check.
- For a live inline smoke test, use an inline-enabled test bot and the local credentials described in [ARCHITECTURE.md](ARCHITECTURE.md#configuration), then start `node index.js`. In Telegram, try a blank query and a known game, then select a result to inspect the shared message. Keep credentials out of commits.

## Agent skills

### Issue tracker

Issues and specs use GitHub Issues in `ablanco/boardgamegeek-telegram-bot`. Before tracker operations, read `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage roles. Before triaging, read the mapping in `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout: root `GLOSSARY.md` and `docs/adr/`. Before exploring the codebase, read `docs/agents/domain.md`.
