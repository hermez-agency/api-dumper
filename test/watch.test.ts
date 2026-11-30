import fs from "node:fs/promises"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { watchSource } from "../src/watch.js"
import { tempDir } from "./helpers.js"

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe("watchSource", () => {
  it("refuses a URL source", () => {
    expect(() =>
      watchSource({ source: "https://api.example.com/openapi.json", outDir: "out" }, { cwd: ".", onChange: () => {} }),
    ).toThrow(/local source file/)
  })

  it("refuses a URL source with headers, without printing them", () => {
    const source = { url: "https://api.example.com/openapi.json", headers: { authorization: "Bearer secret-token" } }

    expect(() => watchSource({ source, outDir: "out" }, { cwd: ".", onChange: () => {} })).toThrow(
      /^--watch only works with a local source file, but the source is a URL: https:\/\/api\.example\.com\/openapi\.json$/,
    )
  })

  it("groups close changes into one call and ignores other files", async () => {
    const dir = await tempDir()
    const source = path.join(dir, "openapi.json")
    let calls = 0

    await fs.writeFile(source, "{}")

    const watcher = watchSource({ source: "openapi.json", outDir: "out" }, { cwd: dir, debounce: 50, onChange: () => void calls++ })

    try {
      await fs.writeFile(path.join(dir, "other.json"), "{}")
      await fs.writeFile(source, "1")
      await fs.writeFile(source, "2")
      await fs.writeFile(source, "3")
      await sleep(400)
      expect(calls).toBe(1)
    } finally {
      watcher.close()
    }
  })
})
