import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { Toggle, ToggleGroup } from "../src/toggle"
import {
  Toolbar,
  ToolbarButton,
  ToolbarGroup,
  ToolbarSeparator,
  createToolbarController,
} from "../src/toolbar"
import { focusLog as focuses } from "./recorders"
import {
  act,
  call,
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

const order = [
  "Bold",
  "Italic",
  "Underline",
  "Left",
  "Center",
  "Right",
  "Font",
  "Undo",
  "Redo",
  "Spellcheck",
]

function Fixture({
  log = [],
  locked = false,
  ...props
}: { log?: string[]; locked?: boolean } & Partial<
  React.ComponentProps<typeof Toolbar>
>) {
  return (
    <Toolbar aria-label="Formatting" {...props}>
      <ToolbarGroup disabled={locked}>
        <ToggleGroup
          aria-label="Text style"
          multiple
          defaultValue={["bold"]}
          onValueChange={(value) => log.push(`Text style: ${value.join(", ")}`)}
        >
          <Toggle value="bold" aria-label="Bold" />
          <Toggle value="italic" aria-label="Italic" />
          <Toggle value="underline" aria-label="Underline" disabled />
        </ToggleGroup>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToggleGroup
        aria-label="Alignment"
        defaultValue={["left"]}
        onValueChange={(value) => log.push(`Alignment: ${value.join(", ")}`)}
      >
        <Toggle value="left" aria-label="Left" />
        <Toggle value="center" aria-label="Center" />
        <Toggle value="right" aria-label="Right" />
      </ToggleGroup>
      <ToolbarButton aria-label="Font" />
      <ToolbarSeparator />
      <ToolbarGroup aria-label="History" disabled={locked}>
        <ToolbarButton aria-label="Undo" onPress={() => log.push("undo")} />
        <ToolbarButton aria-label="Redo" disabled />
      </ToolbarGroup>
      <ToolbarGroup disabled={locked}>
        <Toggle
          aria-label="Spellcheck"
          onPressedChange={(on) => log.push(`spellcheck: ${on ? "on" : "off"}`)}
        >
          <Text>Spellcheck</Text>
        </Toggle>
      </ToolbarGroup>
    </Toolbar>
  )
}

const item = (root: Root, label: string) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)!

const state = (root: Root, label: string) =>
  item(root, label).props.accessibilityState ?? {}

const tabStops = (root: Root) =>
  order.filter((label) => item(root, label).props.focusable !== false)

let focused = ""

async function focusOn(root: Root, label: string) {
  focused = label
  await fire(item(root, label), "onFocus")
}

// Keys reach the toolbar's root with the focused item as the event target, as
// they bubble to it on a device.
async function key(root: Root, name: string, modifiers = {}) {
  const toolbar = hostNodes(root).find((node) => node.props.role === "toolbar")!
  await call(toolbar, "onKeyDown", { nativeEvent: { key: name, ...modifiers } })
  focused = focuses.at(-1) ?? focused
}

const walk = async (root: Root, name: string) => {
  await focusOn(root, "Bold")
  while (focused !== name) {
    await key(root, "ArrowRight")
    await focusOn(root, focused)
  }
}

test("the toolbar is named and has a horizontal orientation", async () => {
  const seen: string[] = []
  const { root } = await render(
    <Fixture style={(state) => (seen.push(state.orientation), undefined)} />
  )
  expect(root).toBeDefined()
  expect(
    hostNodes(root).some(
      (node) =>
        node.props.role === "toolbar" &&
        node.props.accessibilityLabel === "Formatting"
    )
  ).toBe(true)
  expect(seen).toContain("horizontal")
})

test("Tab lands on the first item, and Tab again leaves the toolbar", async () => {
  const { root } = await render(<Fixture />)
  expect(tabStops(root)).toEqual(["Bold"])
})

test("ArrowRight moves through every item, into toggle groups", async () => {
  const { root } = await render(<Fixture />)
  await focusOn(root, "Bold")
  const seen: string[] = []
  for (let index = 1; index < order.length; index++) {
    await key(root, "ArrowRight")
    seen.push(focused)
    await focusOn(root, focused)
  }
  expect(seen).toEqual(order.slice(1))
})

test("ArrowRight on the last item wraps to the first, and ArrowLeft back", async () => {
  const { root } = await render(<Fixture />)
  await walk(root, "Spellcheck")
  await key(root, "ArrowRight")
  expect(focuses.at(-1)).toBe("Bold")
  await focusOn(root, "Bold")
  await key(root, "ArrowLeft")
  expect(focuses.at(-1)).toBe("Spellcheck")
})

test("arrow keys never press a toggle, and Space and Enter do", async () => {
  const log: string[] = []
  const { root } = await render(<Fixture log={log} />)
  await focusOn(root, "Italic")
  expect(state(root, "Italic").checked).toBe(false)
  await key(root, "ArrowRight")
  expect(state(root, "Italic").checked).toBe(false)
  await focusOn(root, "Italic")
  await pressKey(item(root, "Italic"), " ")
  expect(state(root, "Italic").checked).toBe(true)
  expect(log.at(-1)).toBe("Text style: bold, italic")
  await pressKey(item(root, "Center"), "Enter")
  expect(log.at(-1)).toBe("Alignment: center")
})

test("a toggle group in the toolbar is no tab stop of its own", async () => {
  const { root } = await render(<Fixture />)
  expect(item(root, "Left").props.focusable).toBe(false)
  expect(item(root, "Alignment").props.focusable).not.toBe(true)
})

test("a disabled button stays reachable, says it's disabled and does nothing", async () => {
  const log: string[] = []
  const { root } = await render(<Fixture log={log} />)
  await walk(root, "Redo")
  expect(state(root, "Redo").disabled).toBe(true)
  await key(root, "Enter")
  await press(item(root, "Redo"))
  expect(log).toEqual([])
  await key(root, "ArrowRight")
  expect(focuses.at(-1)).toBe("Spellcheck")
})

test("a button runs its action when pressed", async () => {
  const log: string[] = []
  const { root } = await render(<Fixture log={log} />)
  await press(item(root, "Undo"))
  expect(log).toEqual(["undo"])
})

test("separators run across the toolbar", async () => {
  const seen: string[] = []
  const { root } = await render(
    <Toolbar aria-label="Formatting">
      <ToolbarSeparator
        style={(state) => (seen.push(state.orientation), undefined)}
      />
    </Toolbar>
  )
  expect(hostNodes(root).some((node) => node.props.role === "separator")).toBe(
    true
  )
  expect(seen).toContain("vertical")
})

test("a group of buttons is named", async () => {
  const { root } = await render(<Fixture />)
  expect(item(root, "History").props.role).toBe("group")
})

test("ArrowDown and ArrowUp move between items, and Left and Right don't", async () => {
  const { root } = await render(<Fixture orientation="vertical" />)
  await focusOn(root, "Bold")
  await key(root, "ArrowDown")
  expect(focuses.at(-1)).toBe("Italic")
  focuses.length = 0
  await focusOn(root, "Italic")
  await key(root, "ArrowRight")
  expect(focuses).toEqual([])
  await key(root, "ArrowUp")
  expect(focuses.at(-1)).toBe("Bold")
})

test("separators run across a vertical toolbar", async () => {
  const seen: string[] = []
  await render(
    <Toolbar aria-label="Formatting" orientation="vertical">
      <ToolbarSeparator
        style={(state) => (seen.push(state.orientation), undefined)}
      />
    </Toolbar>
  )
  expect(seen).toContain("horizontal")
})

test("with loop off, arrows stop at the ends", async () => {
  const { root } = await render(<Fixture loop={false} />)
  await focusOn(root, "Bold")
  await key(root, "ArrowLeft")
  expect(focuses).toEqual([])
})

test("a disabled toolbar keeps one tab stop, and every item says it's disabled", async () => {
  const { root } = await render(<Fixture disabled />)
  expect(tabStops(root)).toEqual(["Bold"])
  expect(state(root, "Bold").disabled).toBe(true)
  expect(state(root, "Undo").disabled).toBe(true)
  await focusOn(root, "Bold")
  await key(root, " ")
  await key(root, "ArrowRight")
  expect(focuses.at(-1)).toBe("Italic")
})

test("toggles and toggle groups in a disabled group are disabled", async () => {
  const log: string[] = []
  const { root } = await render(<Fixture locked log={log} />)
  for (const name of ["Bold", "Italic", "Spellcheck", "Undo"]) {
    expect(state(root, name).disabled).toBe(true)
  }
  await press(item(root, "Spellcheck"))
  await press(item(root, "Italic"))
  expect(log).toEqual([])
  expect(state(root, "Italic").checked).toBe(false)
})

test("enabling a group enables the toggles and buttons in it", async () => {
  const log: string[] = []
  const { root, update } = await render(<Fixture locked log={log} />)
  await update(<Fixture log={log} />)
  for (const name of ["Bold", "Italic", "Spellcheck", "Undo"]) {
    expect(state(root, name).disabled).toBeFalsy()
  }
  await press(item(root, "Spellcheck"))
  expect(log.at(-1)).toBe("spellcheck: on")
  await press(item(root, "Italic"))
  expect(log.at(-1)).toBe("Text style: bold, italic")
  await press(item(root, "Undo"))
  expect(log.at(-1)).toBe("undo")
})

test("Home and End go to the first and last items", async () => {
  const { root } = await render(<Fixture />)
  await walk(root, "Center")
  await key(root, "End")
  expect(focuses.at(-1)).toBe("Spellcheck")
  await focusOn(root, "Spellcheck")
  await key(root, "Home")
  expect(focuses.at(-1)).toBe("Bold")
})

test("a controller focuses the toolbar's tab stop from anywhere", async () => {
  const controller = createToolbarController()
  const { root } = await render(<Fixture controller={controller} />)
  await walk(root, "Right")
  focuses.length = 0
  await act(async () => controller.focus())
  expect(focuses).toEqual(["Bold"])
})

for (const name of [
  "Shift+Tab from after the toolbar lands on its tab stop",
  "Tab comes back to the item focused last",
  "a menu trigger rendered through a button opens with ArrowDown, and arrows still move past it",
  "choosing from a menu in the toolbar returns focus to its trigger",
  "a text field keeps Home and End for its caret",
  "Up and Down step a number field in the toolbar",
  "a link in the toolbar follows its href with Enter",
  "a link in a disabled group is disabled, and follows its href once enabled",
  "a toolbar button that renders a toggle is one item and one tab stop",
  "one arrow press moves through a text field each way, and the other way edits it",
  "arrow keys do no work that grows with the item count",
  "a button rendered as a span is still a button and roves",
  "a disabled button rendered as a link stays a link, says it's disabled and doesn't navigate",
  "class names follow the part's state",
  "a separator rendered as a rule keeps its role and orientation",
  "moving focus renders only the items whose tab stop moved",
  "ArrowLeft moves to the next item and ArrowRight to the previous one",
  "a text field keeps the arrow toward its text, and the other one leaves it",
  "no axe violations at rest",
  "no axe violations in a vertical toolbar",
  "no axe violations in a disabled toolbar",
  "no axe violations with focus on a disabled button",
  "no axe violations with a menu open from the toolbar",
  "accessibility tree",
  "checkPattern finds no problems with the toolbar pattern",
  "announcements while moving through the toolbar with a keyboard",
  "the toolbar hydrates without mismatches and works",
  "the server renders exactly one tab stop in the toolbar, on its first item",
]) {
  test.skip(name, () => {
    // These need Tab, a link, a text field, a menu, a DOM, a direction seam or a server. See PARITY.md.
  })
}
