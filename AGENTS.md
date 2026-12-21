# Coding agent instructions

Before adding or moving application code, changing imports or public interfaces, or changing business behavior, read [ARCHITECTURE.md](ARCHITECTURE.md). It is the source of truth for module placement, cross-module calls, transaction ownership, and import rules.

Use [README.md](README.md) for environment setup and operational constraints. Discover runnable commands in the root and workspace `package.json` files.

## Working sequence

1. Identify the owning module, its domain model, and its public operations before editing. For a new capability, choose its business name and intended use cases first.
2. Follow the architecture conventions across every affected caller, contract, and table. Keep the starter free of sample business modules and mandatory empty layers; add `domain/` and `features/` only when a real invariant or operation needs them.
3. Verify the changed behavior, then run the repository quality command. Import-policy changes also require the lint rule's behavior tests. Report checks actually run and any unavailable runtime prerequisites.
4. Update the architecture document when conventions change; keep this entrypoint a pointer rather than a duplicate rulebook.
5. If working on the code change / update, end your response with proposed commit messages that summarize the changes you've made

## Web UI

Before you change the web app, read [DESIGN.md](DESIGN.md). It is the source of truth for tokens, layout, tables, forms, and states. Use Tailwind CSS 4 and Lucide icons.

## Database migration

Generate every Drizzle migration with an explicit name: `bun run db:generate -- --name=<what_it_does>`. Never commit the random name that Drizzle generates, such as `0012_secret_fabian_cortez`. The name must state what the migration does.

## The Seven Rules of Testing

1. Avoid mocks when a real module can run.
2. Use PGlite for integration tests. PGlite runs PostgreSQL 18 in the process. It needs no Docker and no database server.
3. Test public behavior, not code structure.
4. Reproduce a bug in a failing test before you fix the bug.
5. Keep business logic out of the tests.
6. Use property-based testing to find missing tests.
7. Assert the behavior that a user or an auditor can see.

## Writing

When you write comments, documentation, PRDs, BRDs, or Markdown files, use ASD-STE100 Simplified Technical English.

- Use short sentences. Maximum 20 words for procedures. Maximum 25 words for descriptions.
- Write one topic per sentence.
- Use active voice and simple present tense.
- Use approved vocabulary only. One word has one meaning.
- Do not use idioms or ambiguous words.
- Use the same term for the same thing.

## Agent skills

### Issue tracker

Issues and specs live in local markdown under `.scratch/`. Before reading or publishing tickets, read `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage roles. Before triaging issues, read `docs/agents/triage-labels.md`.

### Domain docs

Multi-context: root `GLOSSARY-MAP.md` links context glossaries. Before exploring domain concepts or proposing decisions, read `docs/agents/domain.md`.
