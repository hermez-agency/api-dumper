---
"api-dumper": patch
---

Security: enum files are now safe against hostile schema values. Values must be strings, finite numbers or booleans and are written as JSON literals; IRIs are only taken from the schema's own string entries, never from `Object.prototype`; a `__proto__` key is written as a computed key so it stays a property; an enum name that is not a TypeScript identifier is refused.
