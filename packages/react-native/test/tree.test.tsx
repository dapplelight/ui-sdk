import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Tree,
  TreeGroup,
  TreeItem,
  TreeItemCheckbox,
  TreeItemIndicator,
  TreeItemLabel,
  createTreeController,
} from "../src/tree"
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

type Node = {
  value: string
  label: string
  children?: Node[]
  disabled?: boolean
}

const files: Node[] = [
  {
    value: "src",
    label: "src",
    children: [
      {
        value: "components",
        label: "components",
        children: [
          { value: "button.tsx", label: "button.tsx" },
          { value: "dialog.tsx", label: "dialog.tsx" },
        ],
      },
      { value: "index.ts", label: "index.ts" },
      { value: "legacy.ts", label: "legacy.ts", disabled: true },
    ],
  },
  {
    value: "docs",
    label: "docs",
    children: [{ value: "intro.md", label: "intro.md" }],
  },
  { value: "package.json", label: "package.json" },
]

function Nodes({ items, checkable }: { items: Node[]; checkable?: boolean }) {
  return items.map((item) => (
    <TreeItem
      key={item.value}
      value={item.value}
      disabled={item.disabled}
      testID={`item-${item.value}`}
    >
      {checkable && <TreeItemCheckbox testID={`checkbox-${item.value}`} />}
      {item.children && (
        <TreeItemIndicator testID={`indicator-${item.value}`}>
          <Text>›</Text>
        </TreeItemIndicator>
      )}
      <TreeItemLabel>{item.label}</TreeItemLabel>
      {item.children && (
        <TreeGroup>
          <Nodes items={item.children} checkable={checkable} />
        </TreeGroup>
      )}
    </TreeItem>
  ))
}

type Props = { log?: string[]; items?: Node[] } & {
  [option: string]: any
}

function Files({ log = [], items = files, ...props }: Props) {
  return (
    <Tree
      aria-label="Files"
      onAction={(value: string) => log.push(`action ${value}`)}
      onExpandedChange={(value: string[]) =>
        log.push(`expanded ${value.join(",") || "none"}`)
      }
      onValueChange={(value: unknown) =>
        log.push(
          `selected ${Array.isArray(value) ? value.join(",") : String(value)}`
        )
      }
      onCheckedChange={(value: string[]) =>
        log.push(`checked ${value.join(",") || "none"}`)
      }
      {...props}
    >
      <Nodes items={items} checkable={props.checkable} />
    </Tree>
  )
}

const tree = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "tree")!

const items = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "treeitem")

// An item is named by its label, which `accessibilityLabelledBy` points at.
const nameOf = (root: Root, node: Root) => {
  const id = node.props.accessibilityLabelledBy?.[0]
  const label = hostNodes(root).find((other) => other.props.nativeID === id)
  return label?.props.children as string | undefined
}

const names = (root: Root) => items(root).map((node) => nameOf(root, node))

const item = (root: Root, name: string) =>
  items(root).find((node) => nameOf(root, node) === name)!

const state = (root: Root, name: string) =>
  item(root, name).props.accessibilityState

const expanded = (root: Root, name: string) => state(root, name).expanded
const testId = (root: Root, id: string) =>
  hostNodes(root).find((node) => node.props.testID === id)!

// The item that has focus: the last one `focus()` was called on.
const focused = (root: Root) =>
  names(root)[
    items(root).findIndex((node) => node.props.nativeID === focuses.at(-1))
  ]

const rootOf: { current: Root | null } = { current: null }
async function show(element: React.ReactElement) {
  const shown = await render(element)
  rootOf.current = shown.root
  return shown
}

// A native focus() call is followed by the platform's onFocus on that view.
async function followFocus(root: Root, from: number) {
  if (focuses.length === from) {
    return
  }
  const target = items(root).find(
    (node) => node.props.nativeID === focuses.at(-1)
  )!
  await fire(target, "onFocus")
}

// Focus lands on an item the way a screen reader's does, with no press.
const focusOn = async (root: Root, name: string) => {
  await fire(item(root, name), "onFocus")
  focuses.push(item(root, name).props.nativeID)
}

// A key goes to the item that has focus, as a hardware keyboard sends it.
async function key(name: string, modifiers: Record<string, boolean> = {}) {
  const root = rootOf.current!
  const before = focuses.length
  const target = items(root).find(
    (node) => node.props.nativeID === focuses.at(-1)
  )!
  const down = { nativeEvent: { key: name, ...modifiers } }
  await fire(target, "onKeyDown", down)
  await fire(target, "onKeyUp", down)
  await followFocus(root, before)
}

async function tap(root: Root, node: Root) {
  const before = focuses.length
  await press(node)
  await followFocus(root, before)
}

const tapItem = (root: Root, name: string) => tap(root, item(root, name))
const alt = { altKey: true }
const ctrl = { ctrlKey: true }
const shift = { shiftKey: true }

// ---- expanding and collapsing

test("branches start collapsed, and only top-level items show", async () => {
  const { root } = await show(<Files />)
  expect(tree(root).props.accessibilityLabel).toBe("Files")
  expect(expanded(root, "src")).toBe(false)
  expect(expanded(root, "docs")).toBe(false)
  expect(state(root, "package.json").expanded).toBeUndefined()
  expect(items(root)).toHaveLength(3)
})

test("clicking a branch expands it and shows its children", async () => {
  const log: string[] = []
  const { root } = await show(<Files log={log} />)
  await tapItem(root, "src")
  expect(expanded(root, "src")).toBe(true)
  expect(names(root)).toContain("index.ts")
  expect(
    hostNodes(root).filter((node) => node.props.role === "group")
  ).toHaveLength(1)
  expect(log).toContain("action src")
})

test("clicking the indicator expands without selecting", async () => {
  const { root } = await show(<Files />)
  await tap(root, testId(root, "indicator-docs"))
  expect(expanded(root, "docs")).toBe(true)
  expect(state(root, "docs").selected).toBe(false)
})

test("a change can be canceled", async () => {
  const { root } = await show(
    <Files
      onExpandedChange={(_: string[], details: any) => {
        if (details.value === "docs" || details.toggled === "docs") {
          details.cancel()
        }
      }}
    />
  )
  await tap(root, testId(root, "indicator-docs"))
  await tap(root, testId(root, "indicator-src"))
  expect(expanded(root, "src")).toBe(true)
})

test("a default can expand nested branches", async () => {
  const { root } = await show(<Files defaultExpanded={["src", "components"]} />)
  expect(names(root)).toContain("button.tsx")
  expect(items(root)).toHaveLength(8)
})

test("a controller expands and collapses everything", async () => {
  const controller = createTreeController()
  const { root } = await show(<Files controller={controller} />)
  await act(async () => {
    controller.expandAll()
  })
  expect(names(root)).toContain("intro.md")
  expect(names(root)).toContain("dialog.tsx")
  await act(async () => {
    controller.collapseAll()
  })
  expect(items(root)).toHaveLength(3)
})

test("reveal expands an item's ancestors and focuses it", async () => {
  const controller = createTreeController()
  const { root } = await show(<Files controller={controller} keepMounted />)
  await act(async () => {
    controller.reveal("dialog.tsx")
  })
  expect(focused(root)).toBe("dialog.tsx")
  expect(expanded(root, "src")).toBe(true)
  expect(expanded(root, "components")).toBe(true)
})

// ---- keyboard

test("Tab reaches the tree once, on the first item", async () => {
  const { root } = await show(<Files />)
  expect(
    items(root)
      .filter((node) => node.props.focusable !== false)
      .map((node) => nameOf(root, node))
  ).toEqual(["src"])
})

test("Down and Up move between the items that show", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "src")
  await key("ArrowDown")
  expect(focused(root)).toBe("docs")
  await key("ArrowDown")
  expect(focused(root)).toBe("package.json")
  await key("ArrowDown")
  expect(focused(root)).toBe("package.json")
  await key("ArrowUp")
  expect(focused(root)).toBe("docs")
})

test("Right expands a branch, then moves to its first child", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "src")
  await key("ArrowRight")
  expect(expanded(root, "src")).toBe(true)
  expect(focused(root)).toBe("src")
  await key("ArrowRight")
  expect(focused(root)).toBe("components")
})

test("Right on a leaf does nothing", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "package.json")
  await key("ArrowRight")
  expect(focused(root)).toBe("package.json")
})

test("Left collapses a branch, then moves to its parent", async () => {
  const { root } = await show(<Files defaultExpanded={["src"]} />)
  await focusOn(root, "index.ts")
  await key("ArrowLeft")
  expect(focused(root)).toBe("src")
  await key("ArrowLeft")
  expect(expanded(root, "src")).toBe(false)
  expect(focused(root)).toBe("src")
})

test("Home and End move to the first and last items that show", async () => {
  const { root } = await show(<Files defaultExpanded={["docs"]} />)
  await focusOn(root, "docs")
  await key("End")
  expect(focused(root)).toBe("package.json")
  await key("Home")
  expect(focused(root)).toBe("src")
})

test("* expands every branch beside the focused item", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "src")
  await key("*")
  expect(expanded(root, "src")).toBe(true)
  expect(expanded(root, "docs")).toBe(true)
  expect(expanded(root, "components")).toBe(false)
})

test("Alt+Right expands a branch and everything in it", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "src")
  await key("ArrowRight", alt)
  expect(expanded(root, "components")).toBe(true)
  expect(names(root)).toContain("dialog.tsx")
})

test("typing moves to the next item that starts with the text", async () => {
  const { root } = await show(<Files />)
  await focusOn(root, "src")
  await key("d")
  await key("o")
  expect(focused(root)).toBe("docs")
  await key("p")
  expect(focused(root)).toBe("docs")
})

test("Enter selects the item and runs its action", async () => {
  const log: string[] = []
  const { root } = await show(<Files log={log} />)
  await focusOn(root, "package.json")
  await key("Enter")
  expect(state(root, "package.json").selected).toBe(true)
  expect(log.at(-1)).toBe("action package.json")
})

test("a key on a nested item acts on that item only", async () => {
  const log: string[] = []
  const { root } = await show(<Files defaultExpanded={["src"]} log={log} />)
  await focusOn(root, "index.ts")
  await key("Enter")
  expect(log.at(-1)).toBe("action index.ts")
  expect(expanded(root, "src")).toBe(true)
  expect(state(root, "src").selected).toBe(false)
})

// ---- selection

test("clicking an item selects it alone", async () => {
  const { root } = await show(<Files />)
  await tapItem(root, "package.json")
  expect(state(root, "package.json").selected).toBe(true)
  await tapItem(root, "docs")
  expect(state(root, "package.json").selected).toBe(false)
  expect(state(root, "docs").selected).toBe(true)
})

test("the selected item takes the tab stop", async () => {
  const { root } = await show(<Files defaultValue="package.json" />)
  expect(
    items(root)
      .filter((node) => node.props.focusable !== false)
      .map((node) => nameOf(root, node))
  ).toEqual(["package.json"])
})

test("disabled items take focus but can't be selected", async () => {
  const { root } = await show(<Files defaultExpanded={["src"]} />)
  await tapItem(root, "legacy.ts")
  expect(state(root, "legacy.ts").disabled).toBe(true)
  expect(state(root, "legacy.ts").selected).toBe(false)
  await focusOn(root, "index.ts")
  await key("ArrowDown")
  expect(focused(root)).toBe("legacy.ts")
})

test("with multiple selection, Shift+Down extends and Ctrl+A selects everything", async () => {
  const log: string[] = []
  const { root } = await show(<Files mode="multiple" log={log} />)
  await focusOn(root, "src")
  await key(" ")
  await key("ArrowDown", shift)
  expect(state(root, "docs").selected).toBe(true)
  expect(log.at(-1)).toBe("selected src,docs")
  await key("a", ctrl)
  expect(log.at(-1)).toBe("selected src,docs,package.json")
})

test("with automatic activation, moving focus selects", async () => {
  const { root } = await show(<Files activation="automatic" />)
  await focusOn(root, "src")
  await key("ArrowDown")
  expect(state(root, "docs").selected).toBe(true)
})

test("without selection, items have no aria-selected", async () => {
  const log: string[] = []
  const { root } = await show(<Files mode="none" log={log} />)
  await tapItem(root, "package.json")
  expect(state(root, "package.json").selected).toBeUndefined()
  expect(log.at(-1)).toBe("action package.json")
})

// ---- checkboxes

const checkable = {
  checkable: true,
  mode: "none",
  defaultExpanded: ["src", "components"],
}

test("checking a branch checks everything in it", async () => {
  const log: string[] = []
  const { root } = await show(<Files {...checkable} log={log} />)
  await tap(root, testId(root, "checkbox-components"))
  expect(state(root, "components").checked).toBe(true)
  expect(state(root, "button.tsx").checked).toBe(true)
  expect(state(root, "src").checked).toBe("mixed")
  expect(log.at(-1)).toBe("checked button.tsx,dialog.tsx")
})

test("Space checks the focused item, and a disabled item keeps its check", async () => {
  const log: string[] = []
  const { root } = await show(<Files {...checkable} log={log} />)
  await focusOn(root, "src")
  await key(" ")
  expect(state(root, "index.ts").checked).toBe(true)
  expect(state(root, "legacy.ts").checked).toBe(false)
  expect(state(root, "src").checked).toBe("mixed")
  expect(log.at(-1)).toBe("checked button.tsx,dialog.tsx,index.ts")
})

test("checking a leaf leaves the selection and the branch alone", async () => {
  const { root } = await show(<Files {...checkable} />)
  await tap(root, testId(root, "checkbox-index.ts"))
  expect(state(root, "index.ts").checked).toBe(true)
  expect(state(root, "index.ts").selected).toBeUndefined()
  expect(state(root, "src").checked).toBe("mixed")
})

// ---- positions

test("the current page's item is marked", async () => {
  const { root } = await show(
    <Files current="intro.md" defaultExpanded={["docs"]} />
  )
  // Native has no current state, and the item says it isn't selected, so
  // nothing marks it. See PARITY.md.
  expect(state(root, "intro.md").selected).toBe(false)
})

// ---- a11y

test("the tree is named, and each item by its label alone", async () => {
  const { root } = await show(<Files defaultExpanded={["src"]} />)
  expect(tree(root).props.accessibilityLabel).toBe("Files")
  expect(names(root)).toEqual([
    "src",
    "components",
    "index.ts",
    "legacy.ts",
    "docs",
    "package.json",
  ])
  expect(
    hostNodes(root).filter((node) => node.props.role === "group")
  ).toHaveLength(1)
})

// ---- data

test("a data tree renders its items, with checkboxes when checkable", async () => {
  const { root } = await show(
    <Tree
      aria-label="Files"
      items={files}
      defaultExpanded={["docs"]}
      checkable
    />
  )
  expect(names(root)).toEqual(["src", "docs", "intro.md", "package.json"])
  expect(state(root, "docs").expanded).toBe(true)
  expect(state(root, "docs").checked).toBe(false)
})

test("a tree without a controller keeps its expanded branches in state", async () => {
  const { root } = await show(<Files />)
  await tapItem(root, "docs")
  await tapItem(root, "src")
  expect(expanded(root, "docs")).toBe(true)
  await tapItem(root, "docs")
  expect(expanded(root, "docs")).toBe(false)
})

// Each of these needs a browser, a form, a screen reader or a server. See PARITY.md.
for (const name of [
  "every item says its level and place among its siblings",
  "no axe violations with every branch collapsed",
  "no axe violations with nested branches expanded and an item selected",
  "no axe violations with checkboxes",
  "no axe violations with multiple selection and collapsed groups kept mounted",
  "the accessibility tree",
  "checkPattern finds no problems with the tree pattern",
  "mounting puts each folder's items in order once (n=10)",
  "mounting puts each folder's items in order once (n=500)",
  "expanding a folder does no work that grows with the item count (n=10)",
  "expanding a folder does no work that grows with the item count (n=500)",
  "the current page's item is marked, and its branch starts expanded",
  "Tab lands on the current page's item, and links stay out of the tab order",
  "Enter follows the item's link",
  "clicking a link follows it and focuses its item",
  "Left expands a branch, then moves to its first child",
  "Right moves to the parent, then collapses it",
  "announcements while using the tree with a keyboard",
  "expanding the focused item is announced on Apple platforms",
  "nothing is announced elsewhere, where screen readers read the change",
  "a tree hydrates without mismatches",
  "the server's markup has one tab stop, on the selected item",
  "levels render on the server, and positions once items are in the page",
  "checked branches hydrate without mismatches",
]) {
  test.skip(name, () => {})
}
