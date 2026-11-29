import { expect, test } from "vitest"
import { computePlacement } from "../src/renderer"

test("a renderer without a DOM can place a popup against a measured anchor", () => {
  const anchor = { x: 100, y: 700, width: 80, height: 40 }
  const size = { width: 120, height: 200 }
  const screen = { width: 400, height: 800 }
  const placed = computePlacement(anchor, size, screen, {
    side: "bottom",
    align: "start",
    sideOffset: 4,
    alignOffset: 0,
    collisionPadding: 8,
  })
  expect(placed.side).toBe("top")
  expect(placed.x).toBe(100)
  expect(placed.y).toBe(496)
})
