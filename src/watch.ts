import fs from "node:fs"
import path from "node:path"
import type { CodegenConfig } from "./config.js"
import { isUrl, sourceLocation } from "./core/load.js"

export interface WatchOptions {
  /** Directory `source` resolves against. */
  cwd: string
  /** Quiet period, in milliseconds, before regenerating. Default: 200. */
  debounce?: number
  /** Called once per regeneration, after the burst of changes has settled. */
  onChange: () => void | Promise<void>
}

export interface Watcher {
  close: () => void
}

/**
 * Calls `onChange` when the local source changes. Changes that follow each
 * other within `debounce` milliseconds trigger a single call, and calls never
 * overlap: a change during a run schedules one more run afterwards.
 *
 * The parent directory is watched rather than the file, because editors and
 * exporters often replace the file instead of rewriting it.
 */
export function watchSource(config: CodegenConfig, options: WatchOptions): Watcher {
  const location = sourceLocation(config.source)

  if ("string" !== typeof config.source || isUrl(location)) {
    throw new Error(`--watch only works with a local source file, but the source is a URL: ${location}`)
  }

  const file = path.resolve(options.cwd, location)
  const delay = options.debounce ?? 200
  let timer: NodeJS.Timeout | undefined
  let running = false
  let pending = false

  const flush = async (): Promise<void> => {
    timer = undefined

    if (running) {
      pending = true

      return
    }

    running = true

    try {
      await options.onChange()
    } finally {
      running = false
    }

    if (pending) {
      pending = false
      schedule()
    }
  }

  const schedule = (): void => {
    clearTimeout(timer)
    timer = setTimeout(() => void flush(), delay)
  }

  const watcher = fs.watch(path.dirname(file), (_event, name) => {
    if (null === name || name === path.basename(file)) {
      schedule()
    }
  })

  return {
    close: () => {
      clearTimeout(timer)
      watcher.close()
    },
  }
}
