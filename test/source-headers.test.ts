import { afterEach, describe, expect, it, vi } from "vitest"
import { generate, loadDocument, resolveHeaders } from "../src/index.js"
import { fixtures, tempDir } from "./helpers.js"

const DOCUMENT = JSON.stringify({ openapi: "3.0.0", info: { title: "t", version: "1" }, paths: {} })

afterEach(() => vi.unstubAllGlobals())

describe("source with headers", () => {
  it("interpolates environment variables in header values", () => {
    expect(resolveHeaders({ authorization: "Bearer ${TOKEN}", accept: "json" }, { TOKEN: "s3cr3t" })).toEqual({
      authorization: "Bearer s3cr3t",
      accept: "json",
    })
  })

  it("names the variable and the header, never the value, when a variable is missing", () => {
    const attempt = () => resolveHeaders({ authorization: "Bearer ${TOKEN}", "x-key": "${KEY}" }, { KEY: "leak-me" })

    expect(attempt).toThrow('Header "authorization" references the environment variable TOKEN, which is not set.')
    expect(attempt).not.toThrow(/leak-me/)
  })

  it("sends the resolved headers when fetching the document", async () => {
    const fetchMock = vi.fn(async () => new Response(DOCUMENT))
    vi.stubGlobal("fetch", fetchMock)

    await loadDocument(
      { url: "https://api.example.com/openapi.json", headers: { authorization: "Bearer ${TOKEN}" } },
      fixtures,
      { TOKEN: "s3cr3t" },
    )

    expect(fetchMock).toHaveBeenCalledWith("https://api.example.com/openapi.json", {
      headers: { authorization: "Bearer s3cr3t" },
    })
  })

  it("does not write the headers in the generated schema", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(DOCUMENT)))
    vi.stubEnv("API_TOKEN", "s3cr3t")

    const { files } = await generate(
      {
        source: { url: "https://api.example.com/openapi.json", headers: { authorization: "Bearer ${API_TOKEN}" } },
        outDir: await tempDir(),
      },
      fixtures,
    )

    expect(files.length).toBeGreaterThan(0)
    expect(files.some((file) => file.contents.includes("s3cr3t"))).toBe(false)
    vi.unstubAllEnvs()
  })

  it("rejects an object source whose url is not http(s)", async () => {
    await expect(loadDocument({ url: "petstore.yaml" }, fixtures)).rejects.toThrow("source.url must be an http(s) URL")
  })
})
