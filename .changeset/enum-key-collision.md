---
"api-dumper": patch
---

An enum whose values give the same TypeScript key (for example `"VALUE_1_5"` and `1.5`, or two equal `x-enum-varnames`) now fails generation with an error naming the enum and the two conflicting values.
