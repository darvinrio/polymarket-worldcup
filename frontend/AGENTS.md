This is a Typescript, Astro v6, Tailwind v4 Project.

## Repo Commands

1. Only use `bun` and `bunx`

repo commands:

```sh
bun dev # dev server
bun format # format code
```

2. Manage the background server with `bun dev stop`, `bun dev status`, and `bun dev logs`.

## Requirements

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

## Documentation

Full documentation: https://docs.astro.build

Consult these guides before working on related tasks:

- [Adding pages, dynamic routes, or middleware](https://docs.astro.build/en/guides/routing/)
- [Working with Astro components](https://docs.astro.build/en/basics/astro-components/)
- [Using React, Vue, Svelte, or other framework components](https://docs.astro.build/en/guides/framework-components/)
- [Adding or managing content](https://docs.astro.build/en/guides/content-collections/)
- [Adding styles or using Tailwind](https://docs.astro.build/en/guides/styling/)
- [Supporting multiple languages](https://docs.astro.build/en/guides/internationalization/)
