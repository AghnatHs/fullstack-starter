# Business-first modules

This starter is a modular monolith. Organize application behavior by business capability, with technical layers inside a module only when they earn their place. Keep one backend deployment and one database; modules communicate through explicit public operations, not internal HTTP requests.

## Placement

| Location                           | Responsibility                                                   |
| ---------------------------------- | ---------------------------------------------------------------- |
| `apps/api/src/module/<name>/`      | Routes and business operations for a capability                  |
| `apps/web/src/module/<name>/`      | Screens, queries, and feature-specific UI for a capability       |
| `apps/web/src/components/`         | Application shell, layouts, and UI shared by multiple modules    |
| Application `app.ts` / `app.tsx`   | Route assembly and application-wide middleware                   |
| `apps/api/src/index.ts`            | Runtime resources, startup, and shutdown                         |
| Application `lib/`                 | Business-independent utilities and infrastructure adapters       |
| Application `middleware/`          | Application-wide HTTP concerns                                   |
| `packages/shared/src/<name>/`      | Client-safe HTTP schemas, inferred types, and pure rules         |
| `packages/db/src/schema/<name>.ts` | Drizzle tables owned by the module; re-exported from `schema.ts` |

Use the same business name across API, web, shared contracts, and database schema when they represent the same capability. Different names are appropriate for different responsibilities: the backend's `health` module supports the frontend's `status` feature.

The current examples are intentionally small:

```text
apps/api/src/module/health/
  index.ts
  routes.ts

apps/web/src/module/status/
  index.ts
  page.tsx
  queries.ts

packages/shared/src/health/
  index.ts
```

The API's `health` module owns the endpoints; the web's `status` module owns the screen and queries. Both use `@starter/shared/health`. Keep small modules flat like these examples.

### When a module grows

For a module with several business use cases, put each public operation in a kebab-case file under `features/`. Export the operation and its input type from that file; expose them through the module's `index.ts` only if callers outside the module need them. Keep support code used by several operations in named files alongside `routes.ts`. Keep HTTP parsing and response serialization in routes, and keep business rules in the operations.

For example, an orders module might have `features/create-order.ts`, `features/cancel-order.ts`, and `order-state.ts`. Its web module keeps pages, queries, and order-specific UI together. Add files as behavior needs them. Avoid application-wide `services/`, `controllers/`, and `repositories/` directories for business code.

Put contracts used across the HTTP interface in `packages/shared/src/<name>/index.ts` and export that entry in `packages/shared/package.json` as `./<name>`. Keep database row types server-side. Give each table one owning module and prefix its physical name with that module's name, such as `orders_items`. Define tables in `packages/db/src/schema/<name>.ts` when the module first needs storage, and re-export them from `packages/db/src/schema.ts` for Drizzle. Start with no tables or placeholder layers.

## Public interfaces

Each application module has an `index.ts` with explicit named exports. Export the route factory, screen, business operations, and types that outside callers actually need. Keep implementation helpers private.

```ts
// Application composition:
import { createHealthRoutes } from './module/health';

// Inside the health module:
export { createHealthRoutes } from './routes';
```

Import a different module through its directory or explicit `index.ts`, including for type-only imports, re-exports, and dynamic imports. Inside a module, import its own implementation files directly rather than going back through its public index. Public indices use named exports, not `export *`.

Module-internal tests may live beside their implementation and use internal seams. Tests outside the module exercise its public interface or assembled HTTP behavior. Application assembly and application-level components may import modules through their indices; technical utilities and application-wide middleware may not.

## Cross-module operations

An orders module can call inventory's `reserveStock` through inventory's public index. The receiving module owns its preconditions, state transitions, reads, and writes. Call its operations instead of reaching into its tables or duplicating its rules.

Keep the dependency graph acyclic. Pass identifiers and required values instead of making inventory import orders just to look up order details. If a process belongs to neither participating module, give that process a business name, such as `checkout`, and let it coordinate them. Add orchestration only when a real process needs it.

Inject dependencies explicitly at the point of composition, following `createApp(deps)`. Keep runtime clients and lifecycle management at startup. Avoid global dependency containers, import-time business side effects, and event buses introduced only to avoid a direct function call.

### Transactions and external effects

For a use case requiring all-or-nothing changes in the same database, its coordinator opens one transaction. That may be the route if no executor has been supplied. Pass the transaction-scoped database executor as the first argument to each participating operation, followed by input and any operation context. Operations use that executor for their reads and writes rather than opening another transaction or using the global connection.

A shared transaction does not transfer ownership of another module's rules or tables. Keep external network effects outside a database transaction. When a committed database change must reliably trigger an external effect, design delivery, idempotency, and failure recovery explicitly; a transactional outbox is one option. A database rollback cannot undo an external accounting or payment request.

## Enforced import rules

`bun run lint` runs Biome's linter and a project script that checks resolved source targets, including configured TypeScript aliases, rather than relying on folder names inside import strings:

- Code outside a module enters through its public index; same-module implementation imports are allowed.
- Module public indices use explicit exports.
- Same-application module imports need a directional dependency in [module-boundaries.config.ts](scripts/module-boundaries.config.ts). Adding `inventory` to `api.orders` lets orders import inventory's public index. It does not grant the reverse direction or grant that dependency in `web`. Composition code is not a module and needs no edge.
- Application `lib/` and application-wide `middleware/` do not import business modules.
- Web code does not import the backend or database package.
- Backend code does not import web code.
- Shared code does not import application code or the database package.

These rules also cover type-only imports, re-exports, literal dynamic imports, and direct `require(...)` calls. Unresolved targets and computed import specifiers are not analyzed. Keep internal imports statically resolvable; do not use computed imports or indirect `require` calls to bypass the policy.

The checker also validates the dependency configuration: each API and web module directory needs an entry, even if it has no dependencies. Stale declarations, unknown targets, self-dependencies, duplicate edges, and cycles fail lint. Lint does not prove table ownership or transaction propagation; review the operations and their queries.

## Adding or changing a feature

1. Choose the owning capability. Extend its module or create `apps/api/src/module/<name>/` and/or `apps/web/src/module/<name>/`. Register each new module in the dependency configuration, starting with no dependencies.
2. Define the operation's inputs, errors, authorization, and transaction requirements. Put additional use cases under `features/` when the module grows. Add shared contracts and owned tables only as needed.
3. Export the route factory, screen, or public operations from the module's `index.ts`. Mount routes or screens from `app.ts` or `app.tsx`. Keep queries and feature-specific UI in the web module.
4. Declare each required cross-module dependency and import the target through its public index. Remove obsolete import paths instead of leaving compatibility re-exports.
5. Verify changed behavior through the public interface or HTTP route. Add regression coverage for meaningful failures, transitions, and concurrency-sensitive invariants. Verify changed screens in the browser.
6. Run the relevant tests and `bun run quality` before submitting. Update documentation when an interface or convention changes.

Review questions: Does the module own this rule? Is its public interface sufficient? Can a caller bypass its invariants? Is the dependency direction clear? Do all writes that must succeed together share one transaction?
