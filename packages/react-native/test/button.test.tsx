import * as React from "react"
import { Pressable } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { Button } from "../src/button"
import { focusLog as focuses } from "./recorders"
import { cleanup, fire, hostNodes, press, pressKey, render } from "./helpers"

vi.mock("../src/host-element", async (original) =>
  (await import("./recorders")).recording(
    await original<typeof import("../src/host-element")>()
  )
)

beforeEach(() => {
  focuses.length = 0
})
afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const named = (root: Root, label: string) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)!

const state = (root: Root, label: string) =>
  named(root, label).props.accessibilityState ?? {}

function Buttons({ log }: { log: string[] }) {
  const finish = React.useRef<{ ok: () => void; fail: () => void }>(null)
  return (
    <>
      <Button aria-label="Save" onPress={() => log.push("save")} />
      <Button aria-label="Delete" disabled onPress={() => log.push("delete")} />
      <Button
        aria-label="Archive"
        disabled
        focusableWhenDisabled
        onPress={() => log.push("archive")}
      />
      <Button
        aria-label="Publish"
        onPress={() => {
          log.push("publishing")
          return new Promise<void>((resolve, reject) => {
            finish.current = { ok: resolve, fail: () => reject(new Error()) }
          }).then(
            () => void log.push("published"),
            () => {}
          )
        }}
      />
      <Button
        aria-label="Finish publishing"
        onPress={() => finish.current?.ok()}
      />
      <Button
        aria-label="Fail publishing"
        onPress={() => finish.current?.fail()}
      />
    </>
  )
}

test("clicking a button runs its handler", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await press(named(root, "Save"))
  expect(log).toEqual(["save"])
})

test("a button is announced as a button", async () => {
  const { root } = await render(<Buttons log={[]} />)
  expect(named(root, "Save").props.role).toBe("button")
})

test("Enter presses a focused button", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await pressKey(named(root, "Save"), "Enter")
  expect(log).toEqual(["save"])
})

test("Space presses a focused button", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await fire(named(root, "Save"), "onKeyDown", { nativeEvent: { key: " " } })
  expect(log).toEqual([])
  await fire(named(root, "Save"), "onKeyUp", { nativeEvent: { key: " " } })
  expect(log).toEqual(["save"])
})

test("a disabled button can't be focused or pressed", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  expect(state(root, "Delete").disabled).toBe(true)
  expect(named(root, "Delete").props.focusable).toBe(false)
  await press(named(root, "Delete"))
  await pressKey(named(root, "Delete"), "Enter")
  expect(log).toEqual([])
})

test("it stays focusable and says it's disabled", async () => {
  const { root } = await render(<Buttons log={[]} />)
  expect(state(root, "Archive").disabled).toBe(true)
  expect(named(root, "Archive").props.focusable).not.toBe(false)
})

test("clicking it runs nothing", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await press(named(root, "Archive"))
  expect(log).toEqual([])
})

for (const key of [" ", "Enter"]) {
  test(`${key} on it runs nothing`, async () => {
    const log: string[] = []
    const { root } = await render(<Buttons log={log} />)
    await pressKey(named(root, "Archive"), key)
    expect(log).toEqual([])
  })
}

test("a returned Promise makes it busy, and it keeps focus until the Promise settles", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await pressKey(named(root, "Publish"), "Enter")
  expect(log).toEqual(["publishing"])
  expect(state(root, "Publish").busy).toBe(true)
  expect(named(root, "Publish").props.focusable).not.toBe(false)
  await press(named(root, "Finish publishing"))
  expect(state(root, "Publish").busy).toBeUndefined()
  expect(log).toEqual(["publishing", "published"])
})

test("a Promise from the handler makes the button pending until it settles", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await pressKey(named(root, "Publish"), "Enter")
  expect(state(root, "Publish").busy).toBe(true)
  await press(named(root, "Finish publishing"))
  expect(state(root, "Publish").busy).toBeUndefined()
  expect(log).toEqual(["publishing", "published"])
})

test("while pending, it says it's unavailable and keeps focus", async () => {
  const { root } = await render(<Buttons log={[]} />)
  expect(state(root, "Publish").disabled).toBeUndefined()
  await press(named(root, "Publish"))
  expect(state(root, "Publish").disabled).toBe(true)
  expect(named(root, "Publish").props.focusable).not.toBe(false)
  await press(named(root, "Finish publishing"))
  expect(state(root, "Publish").disabled).toBeUndefined()
})

test("a pending button ignores presses", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await press(named(root, "Publish"))
  await press(named(root, "Publish"))
  await pressKey(named(root, "Publish"), "Enter")
  expect(log).toEqual(["publishing"])
  await press(named(root, "Finish publishing"))
  await press(named(root, "Publish"))
  expect(log).toEqual(["publishing", "published", "publishing"])
})

test("a rejected Promise ends the pending state", async () => {
  const log: string[] = []
  const { root } = await render(<Buttons log={log} />)
  await press(named(root, "Publish"))
  await press(named(root, "Fail publishing"))
  expect(state(root, "Publish").busy).toBeUndefined()
  expect(log).toEqual(["publishing"])
})

test("the handler hears whether a mouse or the keyboard pressed the button", async () => {
  const sources: string[] = []
  const { root } = await render(
    <Button
      aria-label="Save"
      onPress={(_, { source }) => void sources.push(source)}
    />
  )
  await press(named(root, "Save"))
  await pressKey(named(root, "Save"), "Enter")
  expect(sources).toEqual(["touch", "keyboard"])
})

test("a style function gets the button's state", async () => {
  const seen: unknown[] = []
  await render(
    <Button
      aria-label="Save"
      disabled
      style={(state) => (seen.push(state), undefined)}
    />
  )
  expect(seen[0]).toMatchObject({ disabled: true, pending: false })
})

test("a Pressable prop like testID reaches the host", async () => {
  const { root } = await render(<Button aria-label="Save" testID="save" />)
  expect(named(root, "Save").props.testID).toBe("save")
})

test("merging array styles with a render element preserves style properties", async () => {
  const { root } = await render(
    <Button
      aria-label="Save"
      style={[{ height: 48 }, false, { opacity: 0.9 }]}
      render={<Pressable style={{ padding: 8 }} />}
    />
  )
  expect(named(root, "Save").props.style).toEqual({
    height: 48,
    opacity: 0.9,
    padding: 8,
  })
})

test.skip("a submit button submits its form", () => {
  // There is no form on native, and Button takes no `type`.
})
test.skip("a reset button resets its form", () => {
  // There is no form on native.
})
test.skip("Tab reaches it", () => {
  // The OS owns focus order.
})
test.skip("still pending after a second, it tells screen readers it's loading", () => {
  // The announcer writes to a DOM live region. Native has `busy` in the accessibility state, tested above.
})
test.skip("a pending submit button blocks a second submit, also from Enter in a field", () => {
  // There is no form on native.
})
test.skip("a button rendered as a link stays a link, and follows it", () => {
  // There are no links on native.
})
test.skip("a button rendered as a link stays a link", () => {
  // There are no links on native.
})
