This is a Typescript, Astro v7, Tailwind v4 Project.

## Requirements

### Bun only Commands

Only use `bun` and `bunx`

### Long Horizon Task

- Decide whether the task can be one off or a long horizon task, unless explicitly stated otherwise
- Store the plan within a detailed spec that goes into `spec/`
- Name spec as `xxx-what-we-doing.md`
- Execute the spec plan section by section, why asking the human to review and commit
- The spec must have:
  - The overall task
  - The adjacent tasks
  - TODO list - commit reference post human commits (todo auto updates commit hash when asked to continue with next task)
    - Every task ends in a human verifiable state: a page, a route. no blind dependancy for later
    - Function before theme - wire data, route, behaviour first, add theme next - plain page better than broken page
    - Each new integration is a new step - debug one new dependency at a time - especially when too many new parts are involved
    - Each todo has a human reviewer criterion
  - Zero Code
  - Any key constants or config values (colors, endpoints)
- Do not progress past a task without explicit permission from the human (this includes spec generation and saving too)
- Only the Human can commit code

### Strict typing

- Code must pass type checking
- Do not use `any` types; use specific types instead.
- Every function and method has fully annotated parameters and a return type.
- If a suppression is unavoidable, add a brief justification comment.
- Use `unknown` types for values that are not known at compile time.

### Strict JSDoc

- Every function and method must have a JSDoc comment explaining its purpose and usage.
- JSDoc comments should be clear, concise, and use the `@param` and `@returns` tags.

### Code quality

- Run `bun format` to format the code.

## Backend API proxy

- The dev server proxies `/api/*` to the Litestar backend at `http://localhost:8000`, stripping the `/api` prefix (configured under `vite.server.proxy` in `astro.config.mjs`). Example: `GET /api/daily_kpi` → `GET http://localhost:8000/daily_kpi`.
- Always call the backend from client code with the `/api/...` prefix (e.g. `fetch("/api/daily_kpi")`). Never hit `http://localhost:8000` directly from the browser — the backend has no CORS configured.
- The proxy is dev-only (`bun dev`). For production, route `/api/*` to the backend with a reverse proxy, or add CORS config to the backend.

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
