import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  SegmentedControl,
  SegmentedControlIndicator,
  SegmentedControlItem,
  createSegmentedControlController,
} from "../src/segmented-control"
import { focusLog as focuses } from "./recorders"
import { act, cleanup, fire, hostNodes, press, render } from "./helpers"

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

const items = [
  { value: "list", label: "List" },
  { value: "grid", label: "Grid" },
  { value: "board", label: "Board", disabled: true },
  { value: "calendar", label: "Calendar" },
]

function View({
  log = [],
  indicator = false,
  ...props
}: { log?: string[]; indicator?: boolean } & Partial<
  React.ComponentProps<typeof SegmentedControl>
>) {
  return (
    <SegmentedControl
      aria-label="View"
      defaultValue="list"
      onValueChange={(value, { reason }) => log.push(`${value}:${reason}`)}
      {...props}
    >
      {indicator ? (
        <SegmentedControlIndicator
          style={(state) => ({
            left: state.left,
            top: state.top,
            width: state.width,
            height: state.height,
            opacity: state.visible ? 1 : 0,
            direction: state.direction,
          })}
        />
      ) : null}
      {items.map((item) => (
        <SegmentedControlItem
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          aria-label={item.label}
        >
          <Text>{item.label}</Text>
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  )
}

const item = (root: Root, label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "radio" && node.props.accessibilityLabel === label
  )!

const checked = (root: Root, label: string) =>
  item(root, label).props.accessibilityState.checked

const indicator = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "presentation")!

const focusable = (root: Root) =>
  items
    .filter((entry) => !entry.disabled)
    .filter((entry) => item(root, entry.label).props.focusable !== false)
    .map((entry) => entry.label)

const key = async (root: Root, label: string, name: string) => {
  await fire(item(root, label), "onFocus")
  await fire(item(root, label), "onKeyDown", { nativeEvent: { key: name } })
}

const box = (x: number, y: number, width: number, height: number) => ({
  nativeEvent: { layout: { x, y, width, height } },
})

async function layOut(root: Root, vertical = false) {
  for (const [index, entry] of items.entries()) {
    await fire(
      item(root, entry.label),
      "onLayout",
      vertical ? box(0, index * 40, 100, 40) : box(index * 100, 0, 100, 40)
    )
  }
}

test("the default item is checked, and only that one", async () => {
  const { root } = await render(<View />)
  expect(checked(root, "List")).toBe(true)
  for (const name of ["Grid", "Board", "Calendar"]) {
    expect(checked(root, name)).toBe(false)
  }
})

test("a segmented control is a radiogroup", async () => {
  const { root } = await render(<View />)
  expect(hostNodes(root).some((node) => node.props.role === "radiogroup")).toBe(
    true
  )
})

test("clicking an item checks it and says why", async () => {
  const log: string[] = []
  const { root } = await render(<View log={log} />)
  await press(item(root, "Grid"))
  expect(checked(root, "Grid")).toBe(true)
  expect(checked(root, "List")).toBe(false)
  expect(log).toEqual(["grid:item-press"])
})

test("clicking a disabled item does nothing", async () => {
  const log: string[] = []
  const { root } = await render(<View log={log} />)
  await press(item(root, "Board"))
  expect(checked(root, "List")).toBe(true)
  expect(log).toEqual([])
})

test("a change can be cancelled", async () => {
  const { root } = await render(
    <View
      onValueChange={(value, details) => value === "grid" && details.cancel()}
    />
  )
  await press(item(root, "Grid"))
  expect(checked(root, "List")).toBe(true)
})

test("a controller checks an item", async () => {
  const controller = createSegmentedControlController()
  const { root } = await render(<View controller={controller} />)
  await act(async () => controller.setValue("calendar"))
  expect(checked(root, "Calendar")).toBe(true)
})

test("Tab lands on the checked item, and the next Tab leaves", async () => {
  const { root } = await render(<View defaultValue="grid" />)
  expect(focusable(root)).toEqual(["Grid"])
})

test("arrow keys on both axes check the next item, skip disabled ones and wrap", async () => {
  const log: string[] = []
  const { root } = await render(<View log={log} />)
  await key(root, "List", "ArrowRight")
  expect(checked(root, "Grid")).toBe(true)
  expect(log).toEqual(["grid:list-navigation"])
  await key(root, "Grid", "ArrowDown")
  expect(checked(root, "Calendar")).toBe(true)
  expect(focuses.at(-1)).toBe("Calendar")
  await key(root, "Calendar", "ArrowRight")
  expect(checked(root, "List")).toBe(true)
  await key(root, "List", "ArrowUp")
  expect(checked(root, "Calendar")).toBe(true)
})

test("a segmented control is horizontal unless it says otherwise", async () => {
  const seen: string[] = []
  await render(
    <View style={(state) => (seen.push(state.orientation), undefined)} />
  )
  expect(seen).toContain("horizontal")
})

test("a vertical segmented control reports it", async () => {
  const seen: string[] = []
  await render(
    <View
      orientation="vertical"
      indicator
      style={(state) => (seen.push(state.orientation), undefined)}
    />
  )
  expect(seen).toContain("vertical")
})

test("the indicator covers the checked item", async () => {
  const { root } = await render(<View indicator />)
  expect(indicator(root).props.style.opacity).toBe(0)
  await layOut(root)
  expect(indicator(root).props.style).toMatchObject({
    left: 0,
    top: 0,
    width: 100,
    height: 40,
    opacity: 1,
  })
})

test("the indicator follows the checked item", async () => {
  const { root } = await render(<View indicator />)
  await layOut(root)
  await press(item(root, "Calendar"))
  expect(indicator(root).props.style).toMatchObject({ left: 300, width: 100 })
})

test("the indicator says which way the checked item moved, and none at first", async () => {
  const { root } = await render(<View indicator />)
  await layOut(root)
  expect(indicator(root).props.style.direction).toBe("none")
  await press(item(root, "Calendar"))
  expect(indicator(root).props.style.direction).toBe("right")
  await press(item(root, "List"))
  expect(indicator(root).props.style.direction).toBe("left")
})

test("the indicator covers the checked item in a vertical control", async () => {
  const { root } = await render(<View orientation="vertical" indicator />)
  await layOut(root, true)
  await press(item(root, "Grid"))
  expect(indicator(root).props.style).toMatchObject({
    top: 40,
    width: 100,
    height: 40,
  })
  expect(indicator(root).props.style.direction).toBe("down")
})

test("with nothing checked, the indicator has no box", async () => {
  const { root } = await render(
    <View defaultValue={undefined} value={null} indicator />
  )
  await layOut(root)
  expect(indicator(root).props.style.opacity).toBe(0)
})

for (const name of [
  "with followHover, the indicator follows the hovered item and goes back when the pointer leaves",
  "the indicator matches items with fractional widths exactly",
  "a scaled ancestor doesn't move the indicator off fractional items",
  "the checked value submits under the control's name",
  "a form reset checks the default item again",
  "a disabled control submits nothing, and its items can't be focused or checked",
  "a segmented control hydrates without mismatches",
  "the server renders the default item checked",
  "the indicator gets data-visible only once it has a position",
]) {
  test.skip(name, () => {
    // Hover, CSS pixel rounding and scaling, forms and server rendering have no native form.
  })
}
