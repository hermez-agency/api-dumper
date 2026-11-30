# api-dumper

## 0.2.0

### Minor Changes

- 8499b39: Write `openapi.json` with sorted object keys, so a reordered source no longer changes the file or fails `--check`. Arrays such as `enum` and `required` keep their order.
- 1f1436e: `source` now accepts `{ url, headers }` to fetch a protected OpenAPI document; a header value can reference an environment variable with `${NAME}`.

### Patch Changes

- 25d2ab8: In the enum directory, only files carrying the generated marker are removed. A file without it is kept and reported with a warning.
- 85c9b04: An enum whose values give the same TypeScript key (for example `"VALUE_1_5"` and `1.5`, or two equal `x-enum-varnames`) now fails generation with an error naming the enum and the two conflicting values.
- 427cf94: Security: enum files are now safe against hostile schema values. Values must be strings, finite numbers or booleans and are written as JSON literals; IRIs are only taken from the schema's own string entries, never from `Object.prototype`; a `__proto__` key is written as a computed key so it stays a property; an enum name that is not a TypeScript identifier is refused.
- 0e20c18: Move the package under Hermez: author, repository, bugs and homepage now point to hermez-agency.
