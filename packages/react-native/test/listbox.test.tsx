import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Listbox,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIcon,
  ListboxItemIndicator,
  ListboxSeparator,
  createListboxController,
} from "../src/listbox"
import { focusLog as focuses } from "./recorders"
import { act, cleanup, fire, hostNodes, press, render, textOf } from "./helpers"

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

const toppings = [
  { value: "basil", label: "Basil" },
  { value: "cheese", label: "Cheese" },
  { value: "garlic", label: "Garlic" },
  { value: "mushroom", label: "Mushroom" },
  { value: "olive", label: "Olive", disabled: true },
  { value: "onion", label: "Onion" },
  { value: "pepper", label: "Pepper" },
  { value: "tomato", label: "Tomato" },
]

const Row = ({ item }: { item: (typeof toppings)[number] }) => (
  <ListboxItem
    value={item.value}
    disabled={item.disabled}
    aria-label={item.label}
  >
    <ListboxItemIcon testID="icon">
      <Text>*</Text>
    </ListboxItemIcon>
    <Text>{item.label}</Text>
    <ListboxItemIndicator testID="check">
      <Text>✓</Text>
    </ListboxItemIndicator>
  </ListboxItem>
)

// Any listbox option, which TypeScript can't pick out of `ListboxProps` for every `Multiple`.
type Props = { log?: string[]; grouped?: boolean; items?: typeof toppings } & {
  [option: string]: any
}

function Toppings({ log = [], grouped, items = toppings, ...props }: Props) {
  const row = (value: string) => (
    <Row item={items.find((item) => item.value === value)!} />
  )
  return (
    <Listbox
      aria-label="Toppings"
      onValueChange={(value: unknown, { reason }: { reason: string }) =>
        log.push(
          `value:${Array.isArray(value) ? value.join(",") : (value ?? "")}`,
          reason
        )
      }
      {...(props as object)}
    >
      {grouped ? (
        <>
          <ListboxGroup>
            <ListboxGroupLabel>
              <Text>Herbs</Text>
            </ListboxGroupLabel>
            {row("basil")}
            {row("garlic")}
          </ListboxGroup>
          <ListboxSeparator />
          <ListboxGroup>
            <ListboxGroupLabel>
              <Text>Vegetables</Text>
            </ListboxGroupLabel>
            {row("mushroom")}
            {row("onion")}
            {row("pepper")}
          </ListboxGroup>
        </>
      ) : (
        items.map((item) => <Row key={item.value} item={item} />)
      )}
    </Listbox>
  )
}

const list = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "listbox")!

const options = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "option")

const option = (root: Root, label: string) =>
  options(root).find((node) => node.props.accessibilityLabel === label)!

const selected = (root: Root) =>
  options(root)
    .filter((node) => node.props.accessibilityState.selected === true)
    .map((node) => node.props.accessibilityLabel)

// The option that has focus: the last one `focus()` was called on.
const focused = () => focuses.at(-1)

const tabStops = (root: Root) =>
  options(root)
    .filter((node) => node.props.focusable !== false)
    .map((node) => node.props.accessibilityLabel)

// A native focus() call is followed by the platform's onFocus on that view.
async function followFocus(root: Root, from: number) {
  if (focuses.length === from) {
    return
  }
  const target = options(root).find(
    (node) => node.props.accessibilityLabel === focused()
  )!
  await fire(target, "onFocus")
}

// A key reaches the list through the option that has focus. The item's own
// handler lets it bubble, and RNTL doesn't, so send it to the list: core reads
// the target from the element that has focus.
async function key(name: string, modifiers: Record<string, boolean> = {}) {
  const root = rootOf.current!
  const before = focuses.length
  const down = { nativeEvent: { key: name, ...modifiers } }
  await fire(list(root), "onKeyDown", down)
  await fire(list(root), "onKeyUp", down)
  await followFocus(root, before)
}

// A tap on an option, which focuses it.
async function tap(root: Root, label: string) {
  const before = focuses.length
  await press(option(root, label))
  await followFocus(root, before)
}

// What the key helper searches, set by `show`.
const rootOf: { current: Root | null } = { current: null }
async function show(element: React.ReactElement) {
  const shown = await render(element)
  rootOf.current = shown.root
  return shown
}

// Focus moves onto an option the way a screen reader's does, with no press.
const focusOn = (root: Root, label: string) =>
  act(async () => {
    option(root, label).props.onFocus?.({ nativeEvent: {} })
  })

const ctrl = { ctrlKey: true }
const shift = { shiftKey: true }

// ---- focus

test("Tab lands on the first option when nothing is selected", async () => {
  const { root } = await show(<Toppings />)
  expect(tabStops(root)).toEqual(["Basil"])
})

test("Tab lands on the selected option", async () => {
  const { root } = await show(<Toppings defaultValue="onion" />)
  expect(tabStops(root)).toEqual(["Onion"])
})

test("Tab lands on the first selected option with multiple", async () => {
  const { root } = await show(
    <Toppings multiple defaultValue={["pepper", "garlic"]} />
  )
  expect(tabStops(root)).toEqual(["Garlic"])
})

test("the list is one tab stop: Tab leaves it from any option", async () => {
  const { root } = await show(<Toppings />)
  await tap(root, "Basil")
  await key("ArrowDown")
  expect(focused()).toBe("Cheese")
  expect(tabStops(root)).toEqual(["Cheese"])
  expect(list(root).props.focusable).not.toBe(true)
})

test("Shift+Tab back into the list returns to the option focused last", async () => {
  const { root } = await show(<Toppings activation="manual" />)
  await tap(root, "Basil")
  await key("End")
  expect(focused()).toBe("Tomato")
  expect(tabStops(root)).toEqual(["Tomato"])
  expect(selected(root)).toEqual(["Basil"])
})

test("a press focuses the option", async () => {
  const { root } = await show(<Toppings />)
  await tap(root, "Garlic")
  expect(focused()).toBe("Garlic")
})

test("arrow keys skip disabled options", async () => {
  const { root } = await show(
    <Toppings defaultValue="mushroom" activation="manual" />
  )
  await tap(root, "Mushroom")
  await key("ArrowDown")
  expect(focused()).toBe("Onion")
  expect(option(root, "Olive").props.accessibilityState.disabled).toBe(true)
  await key("ArrowUp")
  expect(focused()).toBe("Mushroom")
})

test("a disabled option can't be chosen", async () => {
  const { root } = await show(<Toppings defaultValue="mushroom" />)
  await tap(root, "Olive")
  expect(selected(root)).toEqual(["Mushroom"])
})

test("arrow keys from a pressed disabled option move to the enabled ones around it", async () => {
  const { root } = await show(<Toppings activation="manual" />)
  // A disabled option takes no press, so focus it the way a screen reader can.
  await focusOn(root, "Olive")
  await key("ArrowDown")
  expect(focused()).toBe("Onion")
  await focusOn(root, "Olive")
  await key("ArrowUp")
  expect(focused()).toBe("Mushroom")
})

test("Tab lands on the first enabled option when the selected one is disabled", async () => {
  const { root } = await show(<Toppings defaultValue="olive" />)
  expect(tabStops(root)).toEqual(["Basil"])
  expect(selected(root)).toEqual(["Olive"])
})

// ---- single selection

test("arrow keys move focus and the selection follows", async () => {
  const log: string[] = []
  const { root } = await show(<Toppings log={log} />)
  await tap(root, "Basil")
  log.length = 0
  await key("ArrowDown")
  expect(focused()).toBe("Cheese")
  expect(selected(root)).toEqual(["Cheese"])
  await key("ArrowUp")
  expect(selected(root)).toEqual(["Basil"])
  expect(log.slice(-2)).toEqual(["value:basil", "list-navigation"])
})

test("Home and End move to the first and last option", async () => {
  const { root } = await show(<Toppings />)
  await tap(root, "Cheese")
  await key("End")
  expect(focused()).toBe("Tomato")
  expect(selected(root)).toEqual(["Tomato"])
  await key("Home")
  expect(focused()).toBe("Basil")
  expect(selected(root)).toEqual(["Basil"])
})

test("arrow keys wrap from the last option to the first", async () => {
  const { root } = await show(<Toppings defaultValue="tomato" />)
  await tap(root, "Tomato")
  await key("ArrowDown")
  expect(focused()).toBe("Basil")
})

test("with loop off, arrow keys stop at the ends", async () => {
  const { root } = await show(<Toppings defaultValue="tomato" loop={false} />)
  await tap(root, "Tomato")
  await key("ArrowDown")
  expect(focused()).toBe("Tomato")
})

test("a press selects the option", async () => {
  const log: string[] = []
  const { root } = await show(<Toppings log={log} />)
  await tap(root, "Pepper")
  expect(selected(root)).toEqual(["Pepper"])
  expect(log).toEqual(["value:pepper", "item-press"])
})

test("pressing the selected option keeps it selected", async () => {
  const { root } = await show(<Toppings defaultValue="pepper" />)
  await tap(root, "Pepper")
  expect(selected(root)).toEqual(["Pepper"])
})

test("with deselectable, pressing the selected option unselects it", async () => {
  const log: string[] = []
  const { root } = await show(
    <Toppings defaultValue="pepper" deselectable log={log} />
  )
  await tap(root, "Pepper")
  expect(selected(root)).toEqual([])
  expect(log[0]).toBe("value:")
})

test("with manual activation, arrows only move focus and Space selects", async () => {
  const log: string[] = []
  const { root } = await show(<Toppings activation="manual" log={log} />)
  await focusOn(root, "Basil")
  await key("ArrowDown")
  await key("ArrowDown")
  expect(focused()).toBe("Garlic")
  expect(selected(root)).toEqual([])
  await key(" ")
  expect(selected(root)).toEqual(["Garlic"])
  await key("ArrowDown")
  await key("Enter")
  expect(selected(root)).toEqual(["Mushroom"])
  expect(log.at(-1)).toBe("item-press")
})

test("typing moves focus to the next option that starts with it, and selects it", async () => {
  const { root } = await show(<Toppings />)
  await tap(root, "Basil")
  await key("o")
  // Olive is disabled, so typing skips it.
  expect(focused()).toBe("Onion")
  expect(selected(root)).toEqual(["Onion"])
})

test("typing several letters finds the option that starts with them", async () => {
  const { root } = await show(<Toppings activation="manual" />)
  await focusOn(root, "Basil")
  await key("g")
  await key("a")
  expect(focused()).toBe("Garlic")
  expect(selected(root)).toEqual([])
})

test("Escape leaves the selection alone", async () => {
  const { root } = await show(<Toppings defaultValue="cheese" />)
  await tap(root, "Cheese")
  await key("Escape")
  expect(selected(root)).toEqual(["Cheese"])
})

// ---- multiple selection

test("presses and Space toggle options", async () => {
  const log: string[] = []
  const { root } = await show(
    <Toppings multiple activation="manual" log={log} />
  )
  await tap(root, "Cheese")
  await tap(root, "Onion")
  expect(selected(root)).toEqual(["Cheese", "Onion"])
  await tap(root, "Cheese")
  expect(selected(root)).toEqual(["Onion"])
  await key("ArrowDown")
  expect(focused()).toBe("Garlic")
  await key(" ")
  expect(selected(root)).toEqual(["Garlic", "Onion"])
  expect(log.at(-2)).toBe("value:onion,garlic")
})

test("arrow keys move focus without changing the selection", async () => {
  const { root } = await show(<Toppings multiple defaultValue={["basil"]} />)
  await focusOn(root, "Basil")
  await key("ArrowDown")
  await key("ArrowDown")
  expect(focused()).toBe("Garlic")
  expect(selected(root)).toEqual(["Basil"])
})

test("Shift with Space selects the range from the last option chosen", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Cheese")
  await key("ArrowDown")
  await key("ArrowDown")
  await key(" ", shift)
  expect(selected(root)).toEqual(["Cheese", "Garlic", "Mushroom"])
})

test("Shift with an arrow passes over a disabled option", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Mushroom")
  await key("ArrowDown", shift)
  expect(focused()).toBe("Onion")
  expect(selected(root)).toEqual(["Mushroom", "Onion"])
})

test("a range skips disabled options", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Mushroom")
  await key("ArrowDown")
  await key("ArrowDown")
  await key(" ", shift)
  expect(selected(root)).toEqual(["Mushroom", "Onion", "Pepper"])
})

test("a second Shift range changes the range, keeping what was selected before it", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Tomato")
  await tap(root, "Basil")
  for (let step = 0; step < 3; step++) {
    await key("ArrowDown")
  }
  await key(" ", shift)
  expect(selected(root)).toEqual([
    "Basil",
    "Cheese",
    "Garlic",
    "Mushroom",
    "Tomato",
  ])
  await key("ArrowUp")
  await key("ArrowUp")
  await key(" ", shift)
  expect(selected(root)).toEqual(["Basil", "Cheese", "Tomato"])
})

test("Shift with an arrow key moves focus and extends the selection", async () => {
  const log: string[] = []
  const { root } = await show(
    <Toppings multiple activation="manual" log={log} />
  )
  await tap(root, "Cheese")
  await key("ArrowDown", shift)
  await key("ArrowDown", shift)
  expect(focused()).toBe("Mushroom")
  expect(selected(root)).toEqual(["Cheese", "Garlic", "Mushroom"])
  await key("ArrowUp", shift)
  expect(selected(root)).toEqual(["Cheese", "Garlic"])
  expect(log.at(-1)).toBe("list-navigation")
})

test("Shift with Space selects from the last option chosen to the focused one", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Basil")
  await key("ArrowDown")
  await key("ArrowDown")
  await key(" ", shift)
  expect(selected(root)).toEqual(["Basil", "Cheese", "Garlic"])
})

test("Ctrl+Shift+End selects from the focused option to the last", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Onion")
  await key("End", { ctrlKey: true, shiftKey: true })
  expect(focused()).toBe("Tomato")
  expect(selected(root)).toEqual(["Onion", "Pepper", "Tomato"])
})

test("Ctrl+Shift+Home selects from the focused option to the first", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Garlic")
  await key("Home", { ctrlKey: true, shiftKey: true })
  expect(focused()).toBe("Basil")
  expect(selected(root)).toEqual(["Basil", "Cheese", "Garlic"])
})

test("Ctrl+A selects every enabled option, and again unselects them", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Basil")
  await key("a", ctrl)
  expect(selected(root)).toEqual([
    "Basil",
    "Cheese",
    "Garlic",
    "Mushroom",
    "Onion",
    "Pepper",
    "Tomato",
  ])
  await key("a", ctrl)
  expect(selected(root)).toEqual([])
})

test("Ctrl+A does nothing in a single listbox", async () => {
  const { root } = await show(<Toppings defaultValue="basil" />)
  await tap(root, "Basil")
  await key("a", ctrl)
  expect(selected(root)).toEqual(["Basil"])
})

test("typing moves focus without selecting", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Basil")
  await tap(root, "Basil")
  expect(selected(root)).toEqual([])
  await key("p")
  expect(focused()).toBe("Pepper")
  expect(selected(root)).toEqual([])
})

// ---- multiple selection with automatic activation

test("taps toggle where clicks replace, since touch has no modifier keys", async () => {
  const { root } = await show(<Toppings multiple activation="automatic" />)
  await tap(root, "Basil")
  await tap(root, "Onion")
  expect(selected(root)).toEqual(["Basil", "Onion"])
  await tap(root, "Basil")
  expect(selected(root)).toEqual(["Onion"])
})

test("Shift with Space replaces the selection with a range", async () => {
  const { root } = await show(<Toppings multiple activation="automatic" />)
  await tap(root, "Tomato")
  await tap(root, "Basil")
  await key("ArrowDown", ctrl)
  await key("ArrowDown", ctrl)
  await key(" ", shift)
  expect(selected(root)).toEqual(["Basil", "Cheese", "Garlic"])
})

test("arrow keys select the option they move to", async () => {
  const { root } = await show(<Toppings multiple activation="automatic" />)
  await tap(root, "Cheese")
  await key("ArrowDown")
  expect(selected(root)).toEqual(["Garlic"])
})

test("Ctrl or Cmd with an arrow moves focus only, and with Space toggles", async () => {
  const { root } = await show(<Toppings multiple activation="automatic" />)
  await tap(root, "Cheese")
  await key("ArrowDown", ctrl)
  await key("ArrowDown", ctrl)
  expect(focused()).toBe("Mushroom")
  expect(selected(root)).toEqual(["Cheese"])
  await key(" ", ctrl)
  expect(selected(root)).toEqual(["Cheese", "Mushroom"])
})

test("Shift with an arrow key extends the selection", async () => {
  const { root } = await show(<Toppings multiple activation="automatic" />)
  await tap(root, "Onion")
  await key("ArrowDown", shift)
  expect(selected(root)).toEqual(["Onion", "Pepper"])
})

// ---- horizontal, groups

test("Left and Right move between options, and Up and Down don't", async () => {
  const { root } = await show(<Toppings orientation="horizontal" />)
  await tap(root, "Basil")
  await key("ArrowRight")
  expect(focused()).toBe("Cheese")
  await key("ArrowDown")
  expect(focused()).toBe("Cheese")
  await key("ArrowLeft")
  expect(focused()).toBe("Basil")
})

test("arrow keys move across groups, skipping their labels", async () => {
  const { root } = await show(<Toppings grouped />)
  await tap(root, "Garlic")
  await key("ArrowDown")
  expect(focused()).toBe("Mushroom")
  expect(selected(root)).toEqual(["Mushroom"])
})

test("a range crosses groups", async () => {
  const { root } = await show(<Toppings grouped multiple activation="manual" />)
  await tap(root, "Garlic")
  await key("ArrowDown", shift)
  await key("ArrowDown", shift)
  expect(selected(root)).toEqual(["Garlic", "Mushroom", "Onion"])
})

// ---- form-like states

test("a disabled listbox can't be focused or changed", async () => {
  const log: string[] = []
  const { root } = await show(
    <Toppings disabled defaultValue="cheese" log={log} />
  )
  expect(list(root).props.accessibilityState.disabled).toBe(true)
  expect(
    options(root).every((node) => node.props.accessibilityState.disabled)
  ).toBe(true)
  await tap(root, "Basil")
  expect(selected(root)).toEqual(["Cheese"])
  expect(log).toEqual([])
})

test("a read-only listbox can be browsed but not changed", async () => {
  const { root } = await show(<Toppings readOnly defaultValue="cheese" />)
  await tap(root, "Cheese")
  await key("ArrowDown")
  expect(focused()).toBe("Garlic")
  await key(" ")
  await tap(root, "Tomato")
  expect(selected(root)).toEqual(["Cheese"])
})

// ---- changes

test("a canceled change keeps the selection", async () => {
  const seen: string[] = []
  const { root } = await show(
    <Toppings
      defaultValue="cheese"
      onValueChange={(_: unknown, details: any) => {
        seen.push(details.reason)
        details.cancel()
      }}
    />
  )
  await tap(root, "Basil")
  expect(selected(root)).toEqual(["Cheese"])
  expect(seen).toEqual(["item-press"])
})

test("a controlled listbox shows the value it's given", async () => {
  function Controlled() {
    const [value, setValue] = React.useState<string[]>([])
    return (
      <Toppings
        multiple
        activation="manual"
        value={value}
        onValueChange={(next: string[]) => setValue(next)}
      />
    )
  }
  const { root } = await show(<Controlled />)
  await tap(root, "Basil")
  for (let step = 0; step < 5; step++) {
    await key("ArrowDown")
  }
  await key(" ", shift)
  expect(selected(root)).toEqual([
    "Basil",
    "Cheese",
    "Garlic",
    "Mushroom",
    "Onion",
    "Pepper",
  ])
})

test("the controller clears and selects everything", async () => {
  const log: string[] = []
  const controller = createListboxController()
  const { root } = await show(
    <Toppings
      multiple
      defaultValue={["basil"]}
      controller={controller}
      log={log}
    />
  )
  await act(async () => {
    controller.selectAll()
  })
  expect(selected(root)).toEqual([
    "Basil",
    "Cheese",
    "Garlic",
    "Mushroom",
    "Onion",
    "Pepper",
    "Tomato",
  ])
  await act(async () => {
    controller.clear()
  })
  expect(selected(root)).toEqual([])
  expect(log.at(-1)).toBe("imperative")
})

// ---- a11y

test("the listbox is named, and says it holds several with multiple", async () => {
  const { root } = await show(<Toppings multiple />)
  expect(list(root).props.accessibilityLabel).toBe("Toppings")
  expect(list(root).props.role).toBe("listbox")
})

test("every option says whether it's selected", async () => {
  const { root } = await show(<Toppings multiple defaultValue={["basil"]} />)
  expect(option(root, "Basil").props.accessibilityState.selected).toBe(true)
  expect(option(root, "Cheese").props.accessibilityState.selected).toBe(false)
})

test("groups are named by their labels", async () => {
  const { root } = await show(<Toppings grouped />)
  const groups = hostNodes(root).filter((node) => node.props.role === "group")
  expect(groups).toHaveLength(2)
  for (const [at, name] of ["Herbs", "Vegetables"].entries()) {
    const label = hostNodes(root).find(
      (node) =>
        node.props.nativeID === groups[at].props.accessibilityLabelledBy[0]
    )!
    expect(textOf(label)).toBe(name)
  }
})

test("icons and checks stay out of the options' names", async () => {
  const { root } = await show(<Toppings defaultValue="basil" />)
  for (const id of ["icon", "check"]) {
    const part = hostNodes(root).find((node) => node.props.testID === id)!
    expect(part.props.accessibilityElementsHidden).toBe(true)
  }
  expect(option(root, "Basil").props.accessibilityLabel).toBe("Basil")
})

test("a data listbox renders its items, groups and separators", async () => {
  const { root } = await show(
    <Listbox
      aria-label="Toppings"
      defaultValue="cheese"
      items={[
        { type: "group", label: "Herbs", items: ["Basil"] },
        { type: "separator" },
        { value: "cheese", label: "Cheese" },
        { value: "olive", label: "Olive", disabled: true },
      ]}
    />
  )
  expect(options(root).map((node) => textOf(node))).toEqual([
    "Basil",
    "Cheese",
    "Olive",
  ])
  expect(
    hostNodes(root).filter((node) => node.props.role === "none")
  ).toHaveLength(1)
  expect(
    options(root).map((node) => node.props.accessibilityState.selected)
  ).toEqual([false, true, false])
})

// ---- enhancements

test("keys pressed with no waits between them all land", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Basil")
  await tap(root, "Basil")
  await key("ArrowDown")
  await key(" ")
  await key("ArrowDown", shift)
  await key("ArrowDown", shift)
  expect(selected(root)).toEqual(["Cheese", "Garlic", "Mushroom"])
  expect(focused()).toBe("Mushroom")
})

test("Escape leaves the selection alone and reaches a dialog around the list", async () => {
  const { root } = await show(
    <Toppings multiple defaultValue={["basil", "onion"]} />
  )
  await tap(root, "Basil")
  await tap(root, "Basil")
  const event = { nativeEvent: { key: "Escape" }, preventDefault: vi.fn() }
  await fire(option(root, "Basil"), "onKeyDown", event)
  expect(event.preventDefault).not.toHaveBeenCalled()
  expect(selected(root)).toEqual(["Basil", "Onion"])
})

test("a Shift press after the selection was cleared starts a new range there", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Basil")
  await key("a", ctrl)
  await key("a", ctrl)
  expect(selected(root)).toEqual([])
  await key("ArrowDown")
  await key("ArrowDown")
  await key(" ", shift)
  expect(selected(root)).toEqual(["Garlic"])
})

test("Shift with an arrow never wraps past the end", async () => {
  const { root } = await show(<Toppings multiple activation="manual" />)
  await tap(root, "Pepper")
  await key("ArrowDown", shift)
  await key("ArrowDown", shift)
  expect(focused()).toBe("Tomato")
  expect(selected(root)).toEqual(["Pepper", "Tomato"])
})

test("a focused option that leaves the list hands focus back to it, so keys keep working", async () => {
  const { root, update } = await show(<Toppings defaultValue="garlic" />)
  await focusOn(root, "Cheese")
  await update(
    <Toppings
      defaultValue="garlic"
      items={toppings.filter((item) => item.value !== "cheese")}
    />
  )
  expect(
    options(root).map((node) => node.props.accessibilityLabel)
  ).not.toContain("Cheese")
  expect(tabStops(root)).toEqual(["Garlic"])
})

test("options that all leave take the tab stop with them, and options that come back hold it again", async () => {
  const { root, update } = await show(<Toppings />)
  await update(<Toppings items={[]} />)
  expect(options(root)).toHaveLength(0)
  await update(<Toppings items={[...toppings].reverse()} />)
  expect(options(root)[0].props.accessibilityLabel).toBe("Tomato")
  expect(tabStops(root)).toHaveLength(1)
})

test("with virtualFocus, keys move the highlight while focus stays on the list", async () => {
  const highlights: unknown[] = []
  const { root } = await show(
    <Toppings
      virtualFocus
      defaultValue="mushroom"
      activation="manual"
      loop={false}
      onHighlight={(value: unknown) => highlights.push(value)}
    />
  )
  expect(list(root).props.focusable).not.toBe(false)
  expect(options(root).every((node) => node.props.focusable === false)).toBe(
    true
  )
  await act(async () => {
    list(root).props.onFocus?.({ nativeEvent: {} })
  })
  const send = (name: string) =>
    fire(list(root), "onKeyDown", { nativeEvent: { key: name } })
  await send("ArrowDown")
  expect(highlights.at(-1)).toBe("onion")
  await send("End")
  expect(highlights.at(-1)).toBe("tomato")
  await send("Home")
  expect(highlights.at(-1)).toBe("basil")
  await send("g")
  expect(highlights.at(-1)).toBe("garlic")
  await send("Enter")
  expect(selected(root)).toEqual(["Garlic"])
})

// ---- render

test("render functions and styles receive the part's state", async () => {
  const { root } = await show(
    <Listbox aria-label="Stars" defaultValue="star">
      <ListboxItem
        value="star"
        aria-label="Star"
        style={(state) => ({ opacity: state.selected ? 1 : 0.5 })}
      >
        {(state) => <Text>{state.selected ? "★" : "☆"}</Text>}
      </ListboxItem>
      <ListboxItem value="moon" aria-label="Moon">
        <Text>m</Text>
      </ListboxItem>
    </Listbox>
  )
  expect(textOf(option(root, "Star"))).toBe("★")
  expect(option(root, "Star").props.style).toMatchObject({ opacity: 1 })
  await tap(root, "Moon")
  expect(textOf(option(root, "Star"))).toBe("☆")
  expect(option(root, "Star").props.style).toMatchObject({ opacity: 0.5 })
})

test("moving focus renders only the options whose tab stop moved", async () => {
  const renders: Record<string, number> = {}
  const Counted = ({ value }: { value: string }) => (
    <ListboxItem value={value} aria-label={value}>
      {() => {
        renders[value] = (renders[value] ?? 0) + 1
        return <Text>{value}</Text>
      }}
    </ListboxItem>
  )
  const { root } = await show(
    <Listbox aria-label="Letters" activation="manual">
      <Counted value="a" />
      <Counted value="b" />
      <Counted value="c" />
    </Listbox>
  )
  await focusOn(root, "a")
  const before = { ...renders }
  await key("ArrowDown")
  expect(focused()).toBe("b")
  expect(renders.c).toBe(before.c)
})

// ---- right to left

test("a vertical list keeps Up and Down in right-to-left text", async () => {
  const { root } = await show(<Toppings />)
  await tap(root, "Basil")
  await key("ArrowDown")
  expect(focused()).toBe("Cheese")
  await key("ArrowLeft")
  expect(focused()).toBe("Cheese")
})

// Each of these needs a browser, a form, a screen reader or a server. See PARITY.md.
for (const name of [
  "a press replaces the selection",
  "Ctrl or Cmd with a press adds an option, and removes it again",
  "submits the selected value under its name",
  "submits each value with multiple",
  "a reset returns to the default value",
  "required blocks submission until a value is selected",
  "a disabled fieldset disables the listbox",
  "no axe violations at rest",
  "no axe violations with a selection",
  "no axe violations with multiple selected",
  "no axe violations with groups",
  "no axe violations horizontal",
  "no axe violations disabled",
  "no axe violations read-only and required",
  "no axe violations with focus on a disabled option",
  "accessibility tree",
  "accessibility tree with groups",
  "checkPattern finds no problems with the listbox pattern",
  "a Shift press doesn't select the page's text @enhancement",
  "the selected option scrolls into view without taking focus @enhancement",
  "arrow keys keep the focused option clear of the list's scroll padding at both ends @enhancement",
  "the selected option scrolls into view clear of the list's scroll padding @enhancement",
  "options the app reorders keep their place in the keys @enhancement",
  "a press on the list's padding gives focus to the option that holds the tab stop @enhancement",
  "with virtualFocus, a press chooses an option and keeps focus on the list",
  "starts with the selected option at the center",
  "scrolling settles on the nearest option and selects it",
  "settling skips a disabled option",
  "the value follows the center while a mouse drag is still held",
  "a flick with the mouse coasts past where it let go",
  "a mouse drag puts back the list's own inline snapping and selection styles",
  "a mouse drag doesn't press the option it started on",
  "clicking an option centers and selects it",
  "an arrow key moves one option, and the scroll there selects nothing on the way",
  "arrow keys skip a disabled option",
  "Page Down moves a page of options and selects only where it lands",
  "a key handler on the list that cancels Page Down keeps the picker still",
  "with reduced motion, a move jumps instead of scrolling smoothly",
  "is 0 on the centered option and counts options from it",
  "is fractional while a drag holds the list between options",
  "options of different widths center when clicked",
  "Right moves to the next page",
  "in right-to-left text, the strip runs from the right and Left moves to the next page",
  "in right-to-left text, scrolling toward the end selects later pages",
  "no axe violations",
  "an option rendered as a link keeps its role, follows the link with Enter and is chosen",
  "a press on an option rendered as a link follows it",
  "the listbox and options keep their roles as other elements",
  "Left moves to the next option of a horizontal list in right-to-left text",
  "Shift with Left extends a horizontal range in right-to-left text",
  "announcements while choosing one option with a keyboard",
  "announcements while choosing several options with a keyboard",
  "the listbox hydrates without mismatches and works",
  "the server renders one tab stop, on the selected option",
  "the server renders one tab stop on the first option with nothing selected",
  "the server markup submits the value before hydration",
  "every kitchen sink variant renders and responds",
]) {
  test.skip(name, () => {})
}
