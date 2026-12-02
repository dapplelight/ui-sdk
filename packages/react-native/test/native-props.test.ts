import { expect, test } from "vitest"
import { toNativeProps } from "../src/native-props"

test("the current page reads as selected", () => {
  expect(toNativeProps({ "aria-current": "page" }).accessibilityState).toEqual({
    selected: true,
  })
  expect(toNativeProps({ "aria-current": "false" }).accessibilityState).toEqual(
    { selected: false }
  )
})

test("a part that says whether it is selected keeps that when it is current", () => {
  expect(
    toNativeProps({ "aria-selected": "false", "aria-current": "date" })
      .accessibilityState
  ).toEqual({ selected: false })
  expect(
    toNativeProps({ "aria-selected": "true", "aria-current": "date" })
      .accessibilityState
  ).toEqual({ selected: true })
})
