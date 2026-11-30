import { describe, expect, it } from "vitest"
import { buildEnum } from "../src/index.js"

const origin = "#/components/schemas/Status"

describe("enum key collisions", () => {
  it("refuses a string and a number that give the same VALUE_n key", () => {
    expect(() => buildEnum("status", { enum: ["VALUE_1_5", 1.5] }, origin)).toThrow(
      /enum "Status" has two values with the same key "VALUE_1_5": "VALUE_1_5" and 1\.5/,
    )
    expect(() => buildEnum("status", { enum: ["VALUE_MINUS_1", -1] }, origin)).toThrow(/"VALUE_MINUS_1": "VALUE_MINUS_1" and -1/)
  })

  it("refuses numeric values whose keys collide", () => {
    expect(() => buildEnum("status", { enum: [1.5, "VALUE_1_5"] }, origin)).toThrow(/1\.5 and "VALUE_1_5"/)
  })

  it("refuses two string values declared with the same key", () => {
    expect(() =>
      buildEnum("status", { enum: ["in-progress", "in_progress"], "x-enum-varnames": ["IN_PROGRESS", "IN_PROGRESS"] }, origin),
    ).toThrow(/enum "Status".*"IN_PROGRESS": "in-progress" and "in_progress"/)
  })

  it("keeps values that only differ by punctuation apart", () => {
    expect(buildEnum("status", { enum: ["in-progress", "in_progress"] }, origin).keys).toEqual(["in-progress", "in_progress"])
  })
})
