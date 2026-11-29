import { afterEach, expect, test, vi } from "vitest"
import { Switch, SwitchThumb } from "../src/switch"
import {
  byRole,
  cleanup,
  fire,
  hostNodes,
  press,
  pressKey,
  render,
} from "./helpers"

afterEach(cleanup)

const checked = (node: { props: Record<string, any> }) =>
  node.props.accessibilityState?.checked

function Settings({ log }: { log: string[] }) {
  return (
    <>
      <Switch
        aria-label="Wi-Fi"
        defaultChecked
        onCheckedChange={(on) => log.push(`wifi:${on}`)}
      >
        <SwitchThumb />
      </Switch>
      <Switch aria-label="Airplane mode" />
    </>
  )
}

const named = (root: Parameters<typeof byRole>[0], label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "switch" && node.props.accessibilityLabel === label
  )!

test("starts in its default state", async () => {
  const { root } = await render(<Settings log={[]} />)
  expect(checked(named(root, "Wi-Fi"))).toBe(true)
  expect(checked(named(root, "Airplane mode"))).toBe(false)
})

test("pressing toggles it", async () => {
  const log: string[] = []
  const { root } = await render(<Settings log={log} />)
  await press(named(root, "Wi-Fi"))
  expect(checked(named(root, "Wi-Fi"))).toBe(false)
  expect(log).toEqual(["wifi:false"])
  await press(named(root, "Wi-Fi"))
  expect(checked(named(root, "Wi-Fi"))).toBe(true)
})

test("Space toggles it on release", async () => {
  const { root } = await render(<Settings log={[]} />)
  await fire(named(root, "Airplane mode"), "onKeyDown", {
    nativeEvent: { key: " " },
  })
  expect(checked(named(root, "Airplane mode"))).toBe(false)
  await fire(named(root, "Airplane mode"), "onKeyUp", {
    nativeEvent: { key: " " },
  })
  expect(checked(named(root, "Airplane mode"))).toBe(true)
})

test("Enter never toggles it", async () => {
  const { root } = await render(<Settings log={[]} />)
  await pressKey(named(root, "Airplane mode"), "Enter")
  expect(checked(named(root, "Airplane mode"))).toBe(false)
})

test("the thumb follows the state", async () => {
  const states: boolean[] = []
  const { root } = await render(
    <Switch aria-label="Thumb">
      <SwitchThumb>{(state) => (states.push(state.checked), null)}</SwitchThumb>
    </Switch>
  )
  await press(byRole(root, "switch"))
  expect(states.at(0)).toBe(false)
  expect(states.at(-1)).toBe(true)
})

test("a style function gets the state", async () => {
  const { root } = await render(
    <Switch
      aria-label="Styled"
      style={(state) => ({ opacity: state.checked ? 1 : 0.5 })}
    />
  )
  expect(byRole(root, "switch").props.style).toEqual({ opacity: 0.5 })
  await press(byRole(root, "switch"))
  expect(byRole(root, "switch").props.style).toEqual({ opacity: 1 })
})

test("onCheckedChange reports the reason and can cancel", async () => {
  const reasons: string[] = []
  const { root } = await render(
    <Switch
      aria-label="Cancelable"
      onCheckedChange={(_, details) => {
        reasons.push(details.reason)
        details.cancel()
      }}
    />
  )
  await press(byRole(root, "switch"))
  expect(reasons).toEqual(["press"])
  expect(checked(byRole(root, "switch"))).toBe(false)
})

test("a controlled switch follows its prop", async () => {
  const onCheckedChange = vi.fn()
  const view = (on: boolean) => (
    <Switch
      aria-label="Controlled"
      checked={on}
      onCheckedChange={onCheckedChange}
    />
  )
  const renderer = await render(view(false))
  await press(byRole(renderer.root, "switch"))
  expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
  expect(checked(byRole(renderer.root, "switch"))).toBe(false)
  await renderer.update(view(true))
  expect(checked(byRole(renderer.root, "switch"))).toBe(true)
})

test("a disabled switch ignores presses and says so", async () => {
  const onCheckedChange = vi.fn()
  const { root } = await render(
    <Switch aria-label="Off" disabled onCheckedChange={onCheckedChange} />
  )
  const node = byRole(root, "switch")
  expect(node.props.accessibilityState.disabled).toBe(true)
  await press(node)
  expect(onCheckedChange).not.toHaveBeenCalled()
})

test("a read-only switch keeps its value", async () => {
  const { root } = await render(
    <Switch aria-label="Fixed" readOnly defaultChecked />
  )
  await press(byRole(root, "switch"))
  expect(checked(byRole(root, "switch"))).toBe(true)
})

test("name, value and form are accepted and ignored", async () => {
  const { root } = await render(
    <Switch aria-label="Form" name="wifi" value="on" form="prefs" />
  )
  const node = byRole(root, "switch")
  expect(node.props.name).toBeUndefined()
  expect(node.props.form).toBeUndefined()
})

test("the app's own onPress runs with the built-in one", async () => {
  const onPress = vi.fn()
  const { root } = await render(<Switch aria-label="Both" onPress={onPress} />)
  await press(byRole(root, "switch"))
  expect(onPress).toHaveBeenCalledOnce()
  expect(checked(byRole(root, "switch"))).toBe(true)
})

test("a press reports touch and a key reports keyboard", async () => {
  const sources: string[] = []
  const { root } = await render(
    <Switch
      aria-label="Source"
      onCheckedChange={(_, details) => sources.push(details.source)}
    />
  )
  await press(byRole(root, "switch"))
  await pressKey(byRole(root, "switch"), " ")
  expect(sources).toEqual(["touch", "keyboard"])
})

test("Pressable props like hitSlop reach the host", async () => {
  const hitSlop = { top: 8, bottom: 8, left: 8, right: 8 }
  const { root } = await render(
    <Switch aria-label="Slop" hitSlop={hitSlop} testID="slop" />
  )
  expect(byRole(root, "switch").props.hitSlop).toEqual(hitSlop)
  expect(byRole(root, "switch").props.testID).toBe("slop")
})
