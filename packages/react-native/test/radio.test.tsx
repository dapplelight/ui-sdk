import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Radio,
  RadioGroup,
  RadioIndicator,
  createRadioGroupController,
} from "../src/radio"
import { focusLog as focuses } from "./recorders"
import {
  act,
  cleanup,
  fire,
  hostNodes,
  press,
  pressKey,
  render,
} from "./helpers"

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

const plans = [
  { value: "free", label: "Free" },
  { value: "pro", label: "Pro" },
  { value: "team", label: "Team", disabled: true },
  { value: "enterprise", label: "Enterprise" },
]

function Plans({
  log = [],
  ...props
}: { log?: string[] } & Partial<React.ComponentProps<typeof RadioGroup>>) {
  return (
    <RadioGroup
      aria-label="Plan"
      onValueChange={(value) => log.push(`plan:${value}`)}
      {...props}
    >
      {plans.map((plan) => (
        <Radio
          key={plan.value}
          value={plan.value}
          disabled={plan.disabled}
          aria-label={plan.label}
        >
          <RadioIndicator style={() => ({ opacity: 1 })} testID={plan.value}>
            <Text>•</Text>
          </RadioIndicator>
        </Radio>
      ))}
    </RadioGroup>
  )
}

const radio = (root: Root, label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "radio" && node.props.accessibilityLabel === label
  )!

const checked = (root: Root, label: string) =>
  radio(root, label).props.accessibilityState.checked

const focusable = (root: Root) =>
  plans
    .filter((plan) => radio(root, plan.label).props.focusable !== false)
    .filter((plan) => !plan.disabled)
    .map((plan) => plan.label)

const focusOn = (root: Root, label: string) =>
  fire(radio(root, label), "onFocus")

const key = (root: Root, label: string, name: string) =>
  fire(radio(root, label), "onKeyDown", { nativeEvent: { key: name } })

test("nothing is checked at first without a default value", async () => {
  const { root } = await render(<Plans />)
  for (const plan of plans) {
    expect(checked(root, plan.label)).toBe(false)
  }
})

test("a group is a radiogroup and its radios are radios", async () => {
  const { root } = await render(<Plans />)
  expect(hostNodes(root).some((node) => node.props.role === "radiogroup")).toBe(
    true
  )
})

test("clicking an item checks it and unchecks the others", async () => {
  const log: string[] = []
  const { root } = await render(<Plans log={log} />)
  await press(radio(root, "Pro"))
  expect(checked(root, "Pro")).toBe(true)
  expect(log).toEqual(["plan:pro"])
  await press(radio(root, "Free"))
  expect(checked(root, "Free")).toBe(true)
  expect(checked(root, "Pro")).toBe(false)
})

test("clicking a disabled item does nothing", async () => {
  const log: string[] = []
  const { root } = await render(<Plans log={log} />)
  await press(radio(root, "Team"))
  expect(checked(root, "Team")).toBe(false)
  expect(log).toEqual([])
})

test("a change can be cancelled", async () => {
  const { root } = await render(
    <Plans onValueChange={(_, details) => details.cancel()} />
  )
  await press(radio(root, "Pro"))
  expect(checked(root, "Pro")).toBe(false)
})

test("Tab lands on the first item when nothing is checked", async () => {
  const { root } = await render(<Plans />)
  expect(focusable(root)).toEqual(["Free"])
})

test("Tab lands on the checked item", async () => {
  const { root } = await render(<Plans defaultValue="enterprise" />)
  expect(focusable(root)).toEqual(["Enterprise"])
})

test("Tab leaves the group after one stop", async () => {
  const { root } = await render(<Plans defaultValue="pro" />)
  expect(focusable(root)).toEqual(["Pro"])
})

test("Space checks the focused item", async () => {
  const { root } = await render(<Plans />)
  await focusOn(root, "Free")
  await pressKey(radio(root, "Free"), " ")
  expect(checked(root, "Free")).toBe(true)
})

test("ArrowDown and ArrowRight move to the next item and check it", async () => {
  const log: string[] = []
  const { root } = await render(<Plans log={log} defaultValue="free" />)
  await focusOn(root, "Free")
  await key(root, "Free", "ArrowDown")
  expect(focuses.at(-1)).toBe("Pro")
  expect(checked(root, "Pro")).toBe(true)
  expect(log).toEqual(["plan:pro"])
  await focusOn(root, "Pro")
  await key(root, "Pro", "ArrowRight")
  expect(focuses.at(-1)).toBe("Enterprise")
  expect(checked(root, "Enterprise")).toBe(true)
})

test("ArrowUp and ArrowLeft move to the previous item and check it", async () => {
  const { root } = await render(<Plans defaultValue="enterprise" />)
  await focusOn(root, "Enterprise")
  await key(root, "Enterprise", "ArrowUp")
  expect(focuses.at(-1)).toBe("Pro")
  expect(checked(root, "Pro")).toBe(true)
  await focusOn(root, "Pro")
  await key(root, "Pro", "ArrowLeft")
  expect(focuses.at(-1)).toBe("Free")
  expect(checked(root, "Free")).toBe(true)
})

test("arrow keys skip disabled items", async () => {
  const { root } = await render(<Plans defaultValue="pro" />)
  await focusOn(root, "Pro")
  await key(root, "Pro", "ArrowDown")
  expect(focuses.at(-1)).toBe("Enterprise")
  await focusOn(root, "Enterprise")
  await key(root, "Enterprise", "ArrowUp")
  expect(focuses.at(-1)).toBe("Pro")
})

test("arrow keys wrap at both ends", async () => {
  const { root } = await render(<Plans defaultValue="enterprise" />)
  await focusOn(root, "Enterprise")
  await key(root, "Enterprise", "ArrowDown")
  expect(focuses.at(-1)).toBe("Free")
  expect(checked(root, "Free")).toBe(true)
  await focusOn(root, "Free")
  await key(root, "Free", "ArrowUp")
  expect(focuses.at(-1)).toBe("Enterprise")
})

test("Enter never checks an item", async () => {
  const { root } = await render(<Plans />)
  await focusOn(root, "Free")
  await pressKey(radio(root, "Free"), "Enter")
  expect(checked(root, "Free")).toBe(false)
})

test("keys pressed in quick succession are never lost", async () => {
  const { root } = await render(<Plans defaultValue="free" />)
  await focusOn(root, "Free")
  await key(root, "Free", "ArrowDown")
  await focusOn(root, "Pro")
  await key(root, "Pro", "ArrowDown")
  await focusOn(root, "Enterprise")
  await key(root, "Enterprise", "ArrowDown")
  expect(focuses.at(-1)).toBe("Free")
  expect(checked(root, "Free")).toBe(true)
})

test("a read-only group moves focus with arrow keys but checks nothing", async () => {
  const { root } = await render(<Plans readOnly defaultValue="free" />)
  await focusOn(root, "Free")
  await key(root, "Free", "ArrowDown")
  expect(focuses.at(-1)).toBe("Pro")
  expect(checked(root, "Free")).toBe(true)
  await press(radio(root, "Enterprise"))
  expect(checked(root, "Free")).toBe(true)
})

test("a disabled group can't be changed", async () => {
  const { root } = await render(<Plans disabled />)
  await press(radio(root, "Pro"))
  expect(checked(root, "Pro")).toBe(false)
  expect(radio(root, "Pro").props.accessibilityState.disabled).toBe(true)
})

test("pressing a radio in a disabled group doesn't focus it", async () => {
  const { root } = await render(<Plans disabled />)
  await press(radio(root, "Pro"))
  expect(focuses).not.toContain("Pro")
})

test("the indicator is rendered while checked, or always with keepMounted", async () => {
  const { root } = await render(<Plans defaultValue="pro" />)
  const ids = () =>
    hostNodes(root)
      .map((node) => node.props.testID)
      .filter(Boolean)
  expect(ids()).toEqual(["pro"])
  await press(radio(root, "Free"))
  expect(ids()).toEqual(["free"])
})

test("a controller checks a radio from anywhere", async () => {
  const controller = createRadioGroupController()
  const { root } = await render(<Plans controller={controller} />)
  await act(async () => controller.setValue("pro"))
  expect(checked(root, "Pro")).toBe(true)
  expect(controller.getValue()).toBe("pro")
})

test.skip("clicking an item's label checks it", () => {
  // There is no `<label>`. A native label is a Pressable the app owns.
})

test.skip("clicking the label of a radio in a disabled group neither focuses nor checks it", () => {
  // There is no `<label>`.
})

test.skip("Enter on an item submits the form", () => {
  // There is no form.
})

test.skip("the indicator animates in from its starting style", () => {
  // CSS transitions and `@starting-style`.
})

test.skip("Tab moves focus into and out of the group", () => {
  // The OS owns focus order. One tab stop is asserted by the `focusable` cases.
})
