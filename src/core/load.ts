import fs from "node:fs/promises"
import path from "node:path"
import YAML from "yaml"
import type { OpenApiDocument, UrlSource } from "../config.js"

export function isUrl(source: string): boolean {
  return /^https?:\/\//i.test(source)
}

/** Location of a source, without its headers. */
export function sourceLocation(source: string | UrlSource): string {
  return "string" === typeof source ? source : source.url
}

/**
 * Replaces each `${NAME}` of the header values with the environment variable.
 * A missing variable names the variable and the header, never a value.
 */
export function resolveHeaders(
  headers: Record<string, string> = {},
  env: NodeJS.ProcessEnv = process.env,
): Record<string, string> {
  const resolved: Record<string, string> = {}

  for (const [name, value] of Object.entries(headers)) {
    resolved[name] = value.replace(/\$\{([A-Za-z_][A-Za-z0-9_]*)\}/g, (_, variable: string) => {
      const found = env[variable]

      if (undefined === found || "" === found) {
        throw new Error(`Header "${name}" references the environment variable ${variable}, which is not set.`)
      }

      return found
    })
  }

  return resolved
}

export async function loadDocument(
  source: string | UrlSource,
  cwd: string,
  env: NodeJS.ProcessEnv = process.env,
): Promise<OpenApiDocument> {
  const location = sourceLocation(source)

  if ("string" !== typeof source && !isUrl(location)) {
    throw new Error(`source.url must be an http(s) URL, got ${location}.`)
  }

  const text = isUrl(location)
    ? await fetchText(location, resolveHeaders("string" === typeof source ? undefined : source.headers, env))
    : await fs.readFile(path.resolve(cwd, location), "utf8")
  source = location
  const document = parse(text, source)

  if ("string" !== typeof document.openapi || !document.openapi.startsWith("3.")) {
    throw new Error(
      `${source} is not an OpenAPI 3.x document` +
        (document.swagger ? " (Swagger 2 is not supported)." : "."),
    )
  }

  return document
}

async function fetchText(url: string, headers: Record<string, string>): Promise<string> {
  const response = await fetch(url, { headers })

  if (!response.ok) {
    throw new Error(`GET ${url} responded ${response.status} ${response.statusText}.`)
  }

  return response.text()
}

function parse(text: string, source: string): OpenApiDocument {
  try {
    return JSON.parse(text)
  } catch {
    // Not JSON: try YAML, of which JSON is a subset.
  }

  const document = YAML.parse(text)

  if (null === document || "object" !== typeof document) {
    throw new Error(`${source} contains neither usable JSON nor YAML.`)
  }

  return document
}
