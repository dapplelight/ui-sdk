import { expect, test } from "vitest"
import { createHostElement, hostDocument } from "../src/host-element"

test("hosts order by when they first attached", () => {
  const first = createHostElement()
  const second = createHostElement()
  second.attach({})
  first.attach({})
  expect(second.compareDocumentPosition(first)).toBe(4)
  expect(first.compareDocumentPosition(second)).toBe(2)
})

test("focus and blur keep the document's active element", () => {
  const host = createHostElement()
  host.focus()
  expect(hostDocument.activeElement).toBe(host)
  host.blur()
  expect(hostDocument.activeElement).toBeNull()
})

test("a hidden host is its own closest hidden ancestor", () => {
  const host = createHostElement()
  expect(host.closest("[hidden]")).toBeNull()
  host.setAttribute("hidden", "")
  expect(host.closest("[hidden]")).toBe(host)
})

test("layout from onLayout reaches getBoundingClientRect", () => {
  const host = createHostElement()
  host.setLayout({ x: 10, y: 0, width: 40, height: 20 })
  expect(host.getBoundingClientRect()).toMatchObject({ left: 10, right: 50 })
})
