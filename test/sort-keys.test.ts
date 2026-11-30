import path from "node:path"
import { describe, expect, it } from "vitest"
import { generate } from "../src/index.js"
import { sortKeys } from "../src/core/sort.js"
import { tempDir } from "./helpers.js"
import fs from "node:fs/promises"

async function schemaFor(document: unknown): Promise<string> {
  const dir = await tempDir()
  await fs.writeFile(path.join(dir, "in.json"), JSON.stringify(document))
  const { files } = await generate({ source: "in.json", outDir: "out", types: false, enums: false }, dir)

  return files.find((file) => file.path.endsWith("openapi.json"))!.contents
}

describe("openapi.json key order", () => {
  it("sorts object keys at every depth and leaves arrays alone", () => {
    expect(JSON.stringify(sortKeys({ b: 1, a: { d: [3, 1], c: [{ z: 1, y: 2 }] } }))).toBe(
      '{"a":{"c":[{"y":2,"z":1}],"d":[3,1]},"b":1}',
    )
  })

  it("writes the same bytes whatever the order of the source", async () => {
    const one = {
      openapi: "3.0.0",
      info: { title: "t", version: "1" },
      paths: { "/b": { get: { responses: { "200": { description: "ok" } } } }, "/a": { get: { responses: { "200": { description: "ok" } } } } },
      components: { schemas: { B: { type: "string", enum: ["z", "a"] }, A: { type: "object", required: ["y", "x"], properties: { y: {}, x: {} } } } },
    }
    const two = {
      components: { schemas: { A: { properties: { x: {}, y: {} }, required: ["y", "x"], type: "object" }, B: { enum: ["z", "a"], type: "string" } } },
      paths: { "/a": { get: { responses: { "200": { description: "ok" } } } }, "/b": { get: { responses: { "200": { description: "ok" } } } } },
      info: { version: "1", title: "t" },
      openapi: "3.0.0",
    }
    const first = await schemaFor(one)

    expect(await schemaFor(two)).toBe(first)
    expect(first).toContain('"required": [\n          "y",\n          "x"')
    expect(first).toContain('"enum": [\n          "z",\n          "a"')
  })
})
