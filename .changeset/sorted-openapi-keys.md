---
"api-dumper": minor
---

Write `openapi.json` with sorted object keys, so a reordered source no longer changes the file or fails `--check`. Arrays such as `enum` and `required` keep their order.
