import fs from "node:fs/promises"
import path from "node:path"
import ts from "typescript"
import { describe, expect, it } from "vitest"
import { renderEnum, run } from "../src/index.js"
import { tempDir } from "./helpers.js"

// Each payload tries to break out of its literal and set this global.
const PWNED = "globalThis.__apiDumperPwned = true"

const values = [
  `"; ${PWNED}; "`,
  `*/ ${PWNED} /*`,
  `line\n${PWNED}\n`,
  `\`\${${PWNED}}\``,
  `\\"; ${PWNED}; //`,
  `</script>  `,
  "__proto__",
  "constructor",
  "toString",
]

const document = {
  openapi: "3.1.0",
  info: { title: "Hostile", version: "1" },
  paths: {},
  components: {
    schemas: {
      Hostile: {
        type: "string",
        "x-enum-name": `X = 1; ${PWNED}; const Y`,
        enum: values,
        "x-enum-varnames": [
          `a: (${PWNED}), b`,
          `}; ${PWNED}; const z = {`,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
        ],
        "x-enum-iris": {
          [values[0]]: `/api/x"; ${PWNED}; //`,
          [values[1]]: `/api/*/ ${PWNED} /*`,
          ["__proto__"]: "/api/proto",
          constructor: "/api/constructor\n",
        },
      },
    },
  },
}

describe("hostile schema values", () => {
  it("produce an enum file that compiles, declares only data and keeps every value", async () => {
    const dir = await tempDir()
    const outDir = path.join(dir, "out")
    await fs.writeFile(path.join(dir, "openapi.json"), JSON.stringify(document))
    await run({ source: "openapi.json", outDir, types: false }, { cwd: dir })

    const [file] = await fs.readdir(path.join(outDir, "enums"))
    const enumFile = path.join(outDir, "enums", file)
    expect(file).toBe("X1GlobalThisApiDumperPwnedTrueConstY.ts")

    const program = ts.createProgram([enumFile], {
      strict: true,
      noEmit: true,
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
      types: [],
    })
    expect(ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, "\n"))).toEqual(
      [],
    )

    // Nothing that could run: no call, assignment, template or function anywhere.
    const source = program.getSourceFile(enumFile)!
    const forbidden: string[] = []
    const visit = (node: ts.Node): void => {
      if (
        ts.isCallExpression(node) ||
        ts.isNewExpression(node) ||
        ts.isBinaryExpression(node) ||
        ts.isTemplateExpression(node) ||
        ts.isFunctionLike(node) ||
        ts.isComputedPropertyName(node) && !ts.isStringLiteral(node.expression)
      ) {
        forbidden.push(node.getText(source))
      }
      ts.forEachChild(node, visit)
    }
    visit(source)
    expect(forbidden).toEqual([])
    expect(source.statements.map((statement) => ts.isVariableStatement(statement))).toEqual([true, true, true, false])
    expect(ts.isTypeAliasDeclaration(source.statements[3])).toBe(true)

    const module = await import(enumFile)
    expect((globalThis as Record<string, unknown>).__apiDumperPwned).toBeUndefined()
    expect(module.X1GlobalThisApiDumperPwnedTrueConstY).toEqual(values)

    const enumObject = module.X1GlobalThisApiDumperPwnedTrueConstYEnum
    expect(Object.keys(enumObject)).toEqual([
      `a: (${PWNED}), b`,
      `}; ${PWNED}; const z = {`,
      ...values.slice(2),
    ])
    expect(Object.values(enumObject)).toEqual(values)
    expect(Object.getPrototypeOf(enumObject)).toBe(Object.prototype)

    // Only own, string IRIs: nothing borrowed from Object.prototype.
    expect(module.X1GlobalThisApiDumperPwnedTrueConstYApiEnum).toEqual({
      [`a: (${PWNED}), b`]: `/api/x"; ${PWNED}; //`,
      [`}; ${PWNED}; const z = {`]: `/api/*/ ${PWNED} /*`,
      ["__proto__"]: "/api/proto",
      constructor: "/api/constructor\n",
    })
  })

  it("refuses a value that is not a string, a finite number nor a boolean", () => {
    for (const value of [Number.NaN, Number.POSITIVE_INFINITY, { toString: () => PWNED }]) {
      expect(() =>
        renderEnum({ name: "Bad", values: [value as never], keys: ["BAD"], origin: "#/components/schemas/Bad" }),
      ).toThrow(/neither a string, a finite number nor a boolean/)
    }
  })

  it("refuses a name that is not a TypeScript identifier", () => {
    expect(() => renderEnum({ name: `X = 1; ${PWNED}`, values: ["a"], keys: ["a"], origin: "test" })).toThrow(
      /not a valid TypeScript name/,
    )
  })
})
