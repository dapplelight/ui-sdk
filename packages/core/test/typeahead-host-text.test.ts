import { expect, test } from "vitest"
import { labelOf } from "../src/foundation/text/typeahead"

test("an item's label comes from the text its host shows when there is no document", () => {
  const host = {
    ownerDocument: {},
    textContent: "  Save   as ",
    getAttribute: () => null,
  }
  expect(labelOf(host as unknown as HTMLElement)).toBe("Save as")
})
