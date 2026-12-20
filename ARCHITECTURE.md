# Business-first modules

This starter is a modular monolith. Organize application behavior by business capability, with technical layers inside a module only when they earn their place. Keep one backend deployment and one database; modules communicate through explicit public operations, not internal HTTP requests.

The internal design follows the ERP backend's vertical-slice model: rich domain objects, one operation per use case, explicit transaction ownership, and a uniform HTTP envelope. The framework is Hono with Drizzle, so there is no DI container: a use-case class becomes a named function, and a TypeORM `EntityManager` becomes a `DatabaseExecutor`.

## Placement

| Location                           | Responsibility                                                   |
| ---------------------------------- | ---------------------------------------------------------------- |
| `apps/api/src/module/<name>/`      | Routes and business operations for a capability                  |
| `.../module/<name>/routes.ts`      | HTTP parsing, authorization, use-case calls, response shaping    |
| `.../module/<name>/features/`      | One business operation per kebab-case file                       |
| `.../module/<name>/domain/`        | Rich models, value objects, mappers, domain rules                |
| `.../module/<name>/index.ts`       | The module's public interface                                    |
| `apps/web/src/module/<name>/`      | Screens, queries, and feature-specific UI for a capability       |
| `apps/web/src/components/`         | Application shell, layouts, and UI shared by multiple modules    |
| Application `app.ts` / `app.tsx`   | Route assembly and application-wide middleware                   |
| `apps/api/src/index.ts`            | Runtime resources, startup, and shutdown                         |
| Application `lib/`                 | Business-independent utilities, contracts, and infrastructure    |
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

The API's `health` module owns the endpoints; the web's `status` module owns the screen and queries. Both use `@starter/shared/health`. Keep small modules flat like these examples. Do not create `features/` or `domain/` until the module has an operation or invariant that belongs there.

### When a module grows

One operation per feature file. The file exports the operation and its input type. Keep HTTP parsing and response serialization in `routes.ts`; keep business rules in `domain/`; keep orchestration in `features/`.

```text
apps/api/src/module/orders/
  index.ts
  routes.ts
  features/
    create-order.ts
    cancel-order.ts
    checkout.ts
  domain/
    order.ts
    order.mapper.ts
    order.vo.ts
    order.domain-service.ts
```

`features/create-order.ts` and `features/cancel-order.ts` are single operations. `features/checkout.ts` coordinates several operations as one business process. `domain/order.ts` owns the invariants. Add files when behavior needs them, not to satisfy a template. Avoid application-wide `services/`, `controllers/`, and `repositories/` directories for business code.

## Reference module: auth

`apps/api/src/module/auth/` is the full example. It shows every layer.

```text
apps/api/src/module/auth/
  index.ts
  routes.ts
  middleware.ts
  token.ts
  session.ts
  auth.queries.ts
  domain/
    auth-user.ts
    role.ts
    auth.mapper.ts
    auth.domain-service.ts
  features/
    login.ts
    refresh-session.ts
    logout.ts
    get-current-user.ts
    list-permissions.ts
    list-roles.ts
    create-role.ts
    update-role.ts
    set-role-permissions.ts
    delete-role.ts
    list-users.ts
    create-user.ts
    set-user-roles.ts
```

- `domain/` holds `AuthUser`, `Role`, the mappers, and the last-admin rule.
- `features/` holds one operation per file. A multi-write operation opens one transaction.
- `routes.ts` validates input and shapes responses. It has no business rules.
- `token.ts` signs 15-minute access tokens and creates 7-day refresh tokens.
- `auth.queries.ts` reads roles and permissions from the database on each request.
- `packages/shared/src/auth/` holds the client-safe contracts and the permission catalog.
- `packages/db/src/schema/auth.ts` owns the six auth tables.
- `apps/web/src/module/auth/` holds the login, overview, role, and user screens.

The seed creates the `admin` and `member` roles. A system role cannot be renamed or deleted. Its permissions can change. The last admin cannot lose the admin role.

## Web design

Read [DESIGN.md](DESIGN.md) before you change a web screen. It defines the tokens, typography, layout, table, form, and state rules. Use Tailwind CSS 4 utilities and the shared atoms in `apps/web/src/components/ui.tsx`. Use Lucide icons for functional actions.

## Layer contract

Dependencies point inward. `routes.ts` may import `features/`, `domain/`, module-local helpers, application `lib/`, and shared contracts. `features/` may import `domain/`, the database executor, application `lib/`, and shared contracts. `domain/` may import only its own domain files, `@starter/shared`, and `DomainError` from `lib/errors.ts`.

```mermaid
flowchart LR
  R[routes.ts] --> F[features/]
  R --> D[domain/]
  F --> D
  F --> X[(DatabaseExecutor)]
  D --> E[lib/errors.ts DomainError]
  D --> S[shared contracts]
  R --> S
```

The boundary checker enforces the important edges: domain code cannot import routes, features, the public index, the database package, Hono, Drizzle, storage clients, or another module; features and routes cannot import the public index. The remaining discipline is yours: do not put business rules in routes, and do not make domain objects depend on I/O.

### Routes

Routes are thin. They parse input with a shared schema, call one use case, and shape the response. They must not contain business rules, SQL, or state transitions.

```ts
import { parseInput } from '../../lib/validation';
import { dataResponse } from '../../lib/http-response';
import { CreateOrderSchema } from '@starter/shared/orders';
import { createOrder } from './features/create-order';
import { toOrderResponse } from './domain/order.mapper';

routes.post('/orders', async (c) => {
  const input = parseInput(CreateOrderSchema, await c.req.json());
  const order = await createOrder(db, input, { userId: currentUser.id });
  return dataResponse(c, 201, 'Order created.', toOrderResponse(order));
});
```

`parseInput` throws `ValidationError` (400) with field-level `errors`. NotFound, conflict, and business failures use `NotFoundError`, `ConflictError`, `DomainError`, or `AppError` with an explicit status. The error middleware turns all of them into the shared failure envelope.

### Use cases

A use case is one named function in `features/<verb-noun>.ts`. There is no DI container, so it receives dependencies explicitly. Keep the input type in the same file or infer it from the shared schema.

```ts
export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export async function createOrder(
  db: DatabaseExecutor,
  input: CreateOrderInput,
  context: { userId: string },
): Promise<Order> {
  const order = Order.draft(crypto.randomUUID(), input.customerId);
  const [row] = await db.insert(orders).values(toOrderRow(order)).returning();
  if (!row) throw new Error('Order insert returned no row.');
  return toOrder(row);
}
```

Rules:

- One exported operation per file, named with a domain verb: `createOrder`, `cancelOrder`, `checkout`.
- The operation does not know about Hono, request objects, or response envelopes.
- Read operations accept a `DatabaseExecutor` and query directly.
- Cross-module operations are called through the other module's public index.

### Transactions

All-or-nothing work has exactly one transaction owner. The owner accepts `Database` and calls `withTransaction` from `@starter/db`. Every step receives the transaction executor as its first argument and never opens another transaction.

```ts
export async function checkout(
  db: Database,
  input: CheckoutInput,
  context: CheckoutContext,
): Promise<Order> {
  return withTransaction(db, async (tx) => {
    const order = await createOrder(tx, input, context);
    await reserveStock(tx, { orderId: order.id, items: input.items });
    return order;
  });
}
```

A route can own the transaction when it coordinates several operations and no feature does. A feature called from another feature accepts `DatabaseExecutor` and participates in the caller's transaction. A shared transaction does not transfer ownership of another module's rules or tables. Keep external network effects outside a database transaction; when a committed change must trigger one reliably, design delivery and recovery explicitly.

### Domain models

Domain objects are rich and framework-light. They validate their own invariants, expose business methods, and throw `DomainError` for rejected operations. They do not import Hono, Drizzle, the database package, routes, features, or another module.

```ts
import { DomainError } from '../../../lib/errors';

export type OrderStatus = 'draft' | 'confirmed' | 'canceled';

export class Order {
  private constructor(
    readonly id: string,
    private status: OrderStatus,
  ) {}

  static draft(id: string): Order {
    return new Order(id, 'draft');
  }

  cancel(): void {
    if (this.status !== 'draft') {
      throw new DomainError('Order: Only draft orders can be canceled.');
    }
    this.status = 'canceled';
  }
}
```

- Prefer static factories and private constructors so invalid state cannot exist.
- Name methods with domain verbs: `addItem`, `cancel`, `confirm`, `receiveGoods`.
- Boolean predicates: `canBeCanceled`, `canBeDeleted`.
- Assertions: `assertCanBeCanceled` when a caller needs a guard without mutating.
- Value objects are immutable and named `<concept>.vo.ts`.
- Cross-aggregate rules belong in a named `<name>.domain-service.ts`, not inside a model.

### Persistence and mappers

Drizzle tables live in `packages/db/src/schema/<name>.ts` and are re-exported from `packages/db/src/schema.ts`. Row types stay server-side. A `<name>.mapper.ts` converts a row into a domain object and a domain object into a response DTO; routes never return raw rows.

Use the `DatabaseExecutor` directly in use cases. Do not add a repository class that only forwards Drizzle calls. Introduce a named store port only when a use case needs a genuine test seam or a second adapter.

### HTTP contracts

Every JSON response uses the shared envelope from `@starter/shared/http`:

```ts
// Success with payload
{ success: true, statusCode: 201, message: 'Order created.', data: { ... } }

// Success without payload
{ success: true, statusCode: 200, message: 'Order canceled.' }

// Failure
{ success: false, statusCode: 422, message: 'Order: Only draft orders can be canceled.' }
```

Use `dataResponse` and `messageResponse` from `lib/http-response.ts`. Failures are produced by the error middleware, not hand-built in routes. Health and readiness probes use the same envelope. Clients parse contracts with the shared schemas; the web status module is the reference.

### Naming

| Kind            | Pattern                                  | Example                            |
| --------------- | ---------------------------------------- | ---------------------------------- |
| Module          | kebab-case, one per business capability  | `module/orders/`                   |
| Use case        | `<verb-noun>.ts`, one exported operation | `features/cancel-order.ts`         |
| Domain model    | `<noun>.ts`                              | `domain/order.ts`                  |
| Value object    | `<concept>.vo.ts`                        | `domain/money.vo.ts`               |
| Mapper          | `<noun>.mapper.ts`                       | `domain/order.mapper.ts`           |
| Domain service  | `<name>.domain-service.ts`               | `domain/pricing.domain-service.ts` |
| Route factory   | `create<Noun>Routes`                     | `createOrderRoutes`                |
| Shared contract | `packages/shared/src/<name>/index.ts`    | `@starter/shared/orders`           |
| Database table  | `<module>_<plural>`                      | `orders_items`                     |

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

Keep the dependency graph acyclic. Pass identifiers and required values instead of making inventory import orders just to look up order details. If a process belongs to neither participating module, give that process a business name, such as `checkout`, and let it coordinate them.

Inject dependencies explicitly at the point of composition, following `createApp(deps)`. Keep runtime clients and lifecycle management at startup. Avoid global dependency containers, import-time business side effects, and event buses introduced only to avoid a direct function call.

## Enforced import rules

`bun run lint` runs Bun's built-in linter and a project script that checks resolved source targets, including configured TypeScript aliases, rather than relying on folder names inside import strings:

- Code outside a module enters through its public index; same-module implementation imports are allowed.
- Module public indices use explicit exports.
- Same-application module imports need a directional dependency in [module-boundaries.config.ts](scripts/module-boundaries.config.ts). Adding `inventory` to `api.orders` lets orders import inventory's public index. It does not grant the reverse direction or grant that dependency in `web`. Composition code is not a module and needs no edge.
- Module layering is enforced: `domain/` cannot import routes, features, the public index, the database package, HTTP/ORM/storage packages, application infrastructure except `lib/errors.ts`, or another module. `features/` and `routes.ts` cannot import the module's public index; `features/` cannot import `routes.ts`.
- Application `lib/` and application-wide `middleware/` do not import business modules.
- Web code does not import the backend or database package.
- Backend code does not import web code.
- Shared code does not import application code or the database package.

These rules also cover type-only imports, re-exports, literal dynamic imports, and direct `require(...)` calls. Unresolved targets and computed import specifiers are not analyzed. Keep internal imports statically resolvable; do not use computed imports or indirect `require` calls to bypass the policy.

The checker also validates the dependency configuration: each API and web module directory needs an entry, even if it has no dependencies. Stale declarations, unknown targets, self-dependencies, duplicate edges, and cycles fail lint. Lint does not prove table ownership or transaction propagation; review the operations and their queries.

## Testing

- Domain tests live beside the model as `<noun>.test.ts` and need no database. Test invariants, transitions, and predicates.
- Use-case tests exercise the operation through its module or a public route, with a real executor when the operation touches storage.
- HTTP tests live outside the module and exercise the route factory or assembled app. Do not import feature internals from outside tests.
- Shared contract tests parse representative responses with the same schemas the web app uses.
- Verify changed screens in a browser; a typecheck is not proof the flow works.

## Adding or changing a feature

1. Choose the owning capability. Extend its module or create `apps/api/src/module/<name>/` and/or `apps/web/src/module/<name>/`. Register each new module in the dependency configuration, starting with no dependencies.
2. Define the operation's inputs, authorization, errors, invariants, and transaction requirements. Add `domain/` for real invariants and `features/` for real operations; keep a small module flat.
3. Put the input and response schemas in `packages/shared/src/<name>/index.ts` and export that entry in `packages/shared/package.json`. Add owned tables in `packages/db/src/schema/<name>.ts` only when the module needs storage.
4. Implement the domain model and mapper, then the use case, then the thin route. Open one transaction at the coordinator for all-or-nothing work.
5. Export the route factory, screen, or public operations from the module's `index.ts`. Mount routes or screens from `app.ts` or `app.tsx`.
6. Declare each required cross-module dependency and import the target through its public index. Remove obsolete import paths instead of leaving compatibility re-exports.
7. Verify changed behavior through the public interface or HTTP route. Add regression coverage for meaningful failures, transitions, and concurrency-sensitive invariants. Verify changed screens in the browser.
8. Run the relevant tests and `bun run quality` before submitting. Update documentation when an interface or convention changes.

Review questions: Does the module own this rule? Is the invariant in the domain object rather than the route? Is its public interface sufficient? Can a caller bypass its invariants? Is the dependency direction clear? Do all writes that must succeed together share one transaction?

## Anti-patterns

- Anemic domain models: data bags with rules in routes or use cases.
- Business logic in routes, mappers, or response DTOs.
- Repository classes that only forward Drizzle calls.
- Independent transactions inside operations that are supposed to share one.
- Drizzle rows or database types in HTTP responses.
- Hand-built error bodies instead of thrown `AppError` subclasses.
- Empty `domain/`, `features/`, or `services/` directories added for symmetry.
