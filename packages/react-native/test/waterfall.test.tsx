import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Waterfall,
  WaterfallAxis,
  WaterfallBar,
  WaterfallCell,
  WaterfallColumnHeader,
  WaterfallHeaderRow,
  WaterfallIndicator,
  WaterfallMark,
  WaterfallRow,
  WaterfallRowHeader,
  createWaterfallController,
} from "../src/waterfall"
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

type Span = {
  value: string
  label: string
  start: number
  duration: number
  status: string
  children?: Span[]
}

const spans: Span[] = [
  {
    value: "document",
    label: "GET /",
    start: 0,
    duration: 1000,
    status: "200",
    children: [
      {
        value: "styles",
        label: "GET /app.css",
        start: 120,
        duration: 340,
        status: "200",
      },
      {
        value: "script",
        label: "GET /app.js",
        start: 120,
        duration: 480,
        status: "200",
        children: [
          {
            value: "user",
            label: "GET /api/user",
            start: 600,
            duration: 300,
            status: "200",
          },
          {
            value: "flags",
            label: "GET /api/flags",
            start: 620,
            duration: 180,
            status: "404",
          },
        ],
      },
    ],
  },
  {
    value: "font",
    label: "GET /font.woff2",
    start: 1000,
    duration: 1000,
    status: "200",
  },
]

const flat = (list: Span[]): Span[] =>
  list.flatMap((span) => [span, ...flat(span.children ?? [])])

type Props = { log?: string[] } & { [option: string]: any }

function Requests({ log = [], ...props }: Props) {
  return (
    <Waterfall
      aria-label="Requests"
      items={spans}
      onExpandedChange={(value: string[], details: any) => {
        log.push(`expanded ${value.join(",") || "none"}`)
        if (props.cancel && value.includes(props.cancel)) {
          details.cancel()
        }
      }}
      onValueChange={(value: string | null) => log.push(`selected ${value}`)}
      {...props}
    >
      <WaterfallHeaderRow>
        <WaterfallColumnHeader>Name</WaterfallColumnHeader>
        <WaterfallColumnHeader>Status</WaterfallColumnHeader>
        <WaterfallColumnHeader>
          <WaterfallAxis />
          <WaterfallMark time={820}>
            <Text>DOMContentLoaded</Text>
          </WaterfallMark>
        </WaterfallColumnHeader>
      </WaterfallHeaderRow>
      {flat(spans).map((span) => (
        <WaterfallRow key={span.value} value={span.value}>
          <WaterfallRowHeader>
            {span.children && (
              <WaterfallIndicator testID={`indicator-${span.value}`}>
                <Text>›</Text>
              </WaterfallIndicator>
            )}
            <Text>{span.label}</Text>
          </WaterfallRowHeader>
          <WaterfallCell>
            <Text>{span.status}</Text>
          </WaterfallCell>
          <WaterfallBar testID={`bar-${span.value}`} />
        </WaterfallRow>
      ))}
    </Waterfall>
  )
}

const grid = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "treegrid")!

const rows = (root: Root) =>
  hostNodes(root).filter(
    (node) => node.props.role === "row" && labelOf(node) !== undefined
  )

const textsIn = (node: Root) =>
  node
    .queryAll(() => true)
    .flatMap((child) =>
      typeof child.props.children === "string" ? [child.props.children] : []
    )

// A span's row is named by its header, which holds the label last.
const labelOf = (row: Root) => {
  const header = row
    .queryAll(() => true)
    .find((node) => node.props.role === "rowheader")
  return header ? textsIn(header).at(-1) : undefined
}

const row = (root: Root, label: string) =>
  rows(root).find((node) => labelOf(node) === label)!

const hidden = (node: Root) => node.props.style?.display === "none"
const shown = (root: Root) =>
  rows(root)
    .filter((node) => !hidden(node))
    .map((node) => labelOf(node))

const state = (root: Root, label: string) =>
  row(root, label).props.accessibilityState

const focusedLabel = (root: Root) => {
  const found = rows(root).find(
    (node) => node.props.nativeID === focuses.at(-1)
  )
  return found && labelOf(found)
}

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
  const target = rows(root).find(
    (node) => node.props.nativeID === focuses.at(-1)
  )
  if (target) {
    await fire(target, "onFocus")
  }
}

// Focus lands on a row the way a screen reader's does, with no press.
async function focusOn(root: Root, label: string) {
  await fire(row(root, label), "onFocus")
  focuses.push(row(root, label).props.nativeID)
}

// A key goes to the row that has focus, as a hardware keyboard sends it.
async function key(name: string, modifiers: Record<string, boolean> = {}) {
  const root = rootOf.current!
  const before = focuses.length
  const target = rows(root).find(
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

const byId = (root: Root, id: string) =>
  hostNodes(root).find((node) => node.props.testID === id)!

// ---- rows

test("spans start collapsed, and only top-level rows show", async () => {
  const { root } = await show(<Requests />)
  expect(grid(root).props.accessibilityLabel).toBe("Requests")
  expect(state(root, "GET /").expanded).toBe(false)
  expect(state(root, "GET /font.woff2").expanded).toBeUndefined()
  expect(shown(root)).toEqual(["GET /", "GET /font.woff2"])
})

test("clicking the indicator expands a span without selecting it", async () => {
  const log: string[] = []
  const { root } = await show(<Requests log={log} />)
  await tap(root, byId(root, "indicator-document"))
  expect(state(root, "GET /").expanded).toBe(true)
  expect(state(root, "GET /").selected).toBeFalsy()
  expect(shown(root)).toEqual([
    "GET /",
    "GET /app.css",
    "GET /app.js",
    "GET /font.woff2",
  ])
  expect(log.at(-1)).toBe("expanded document")
})

test("clicking a row selects the row", async () => {
  const log: string[] = []
  const { root } = await show(<Requests log={log} />)
  await tap(root, row(root, "GET /font.woff2"))
  expect(state(root, "GET /font.woff2").selected).toBe(true)
  expect(state(root, "GET /").selected).toBeFalsy()
  expect(log.at(-1)).toBe("selected font")
})

test("a change can be canceled", async () => {
  const { root } = await show(<Requests cancel="document" />)
  await tap(root, byId(root, "indicator-document"))
  expect(state(root, "GET /").expanded).toBe(false)
})

test("a controller expands and collapses everything, and reveals a span", async () => {
  const controller = createWaterfallController()
  const { root } = await show(<Requests controller={controller} />)
  await act(async () => {
    controller.expandAll()
  })
  expect(shown(root)).toContain("GET /api/flags")
  await act(async () => {
    controller.collapseAll()
  })
  expect(shown(root)).toEqual(["GET /", "GET /font.woff2"])
  await act(async () => {
    controller.reveal("flags")
  })
  expect(shown(root)).toContain("GET /api/flags")
  expect(focusedLabel(root)).toBe("GET /api/flags")
})

test("collapsing a span from its indicator moves focus out of it", async () => {
  const { root } = await show(
    <Requests defaultExpanded={["document", "script"]} />
  )
  await tap(root, row(root, "GET /api/user"))
  expect(focusedLabel(root)).toBe("GET /api/user")
  await tap(root, byId(root, "indicator-document"))
  await act(async () => {
    await Promise.resolve()
  })
  expect(focusedLabel(root)).toBe("GET /")
})

// ---- keyboard

const open = { defaultExpanded: ["document"] }

test("the waterfall is one tab stop", async () => {
  const { root } = await show(<Requests {...open} />)
  expect(
    rows(root)
      .filter((node) => node.props.focusable === true && !hidden(node))
      .map((node) => labelOf(node))
  ).toEqual(["GET /"])
})

test("Down and Up move between rows, Home and End to the first and last", async () => {
  const { root } = await show(<Requests {...open} />)
  await focusOn(root, "GET /")
  await key("ArrowDown")
  expect(focusedLabel(root)).toBe("GET /app.css")
  await key("ArrowDown")
  expect(focusedLabel(root)).toBe("GET /app.js")
  await key("ArrowUp")
  expect(focusedLabel(root)).toBe("GET /app.css")
  await key("End")
  expect(focusedLabel(root)).toBe("GET /font.woff2")
  await key("Home")
  expect(focusedLabel(root)).toBe("GET /")
  await key("PageDown")
  expect(focusedLabel(root)).toBe("GET /font.woff2")
  await key("PageUp")
  expect(focusedLabel(root)).toBe("GET /")
})

test("Right expands a collapsed row", async () => {
  const { root } = await show(<Requests {...open} />)
  await focusOn(root, "GET /app.js")
  await key("ArrowRight")
  expect(state(root, "GET /app.js").expanded).toBe(true)
  expect(focusedLabel(root)).toBe("GET /app.js")
})

test("Left collapses the row, then moves to the parent", async () => {
  const { root } = await show(<Requests {...open} />)
  await focusOn(root, "GET /app.css")
  await key("ArrowLeft")
  expect(focusedLabel(root)).toBe("GET /")
  await key("ArrowLeft")
  expect(state(root, "GET /").expanded).toBe(false)
  expect(focusedLabel(root)).toBe("GET /")
})

test("Enter and Space select the focused row", async () => {
  const log: string[] = []
  const { root } = await show(<Requests {...open} log={log} />)
  await focusOn(root, "GET /app.css")
  await key("Enter")
  expect(state(root, "GET /app.css").selected).toBe(true)
  await key("ArrowDown")
  await key(" ")
  expect(state(root, "GET /app.js").selected).toBe(true)
  expect(state(root, "GET /app.css").selected).toBeFalsy()
  expect(log.at(-1)).toBe("selected script")
})

test("typing moves to the next row whose name starts with it", async () => {
  const { root } = await show(<Requests {...open} />)
  await focusOn(root, "GET /")
  for (const char of "GET /f") {
    await key(char)
  }
  expect(focusedLabel(root)).toBe("GET /font.woff2")
})

// ---- time axis

// A bar's fill is placed by margin and width, as shares of the cell.
const place = (root: Root, id: string) => {
  const fill = byId(root, id)
    .queryAll(() => true)
    .find((node) => node.props.style)
  const style = [fill!.props.style].flat() as {
    marginLeft: string
    width: string
  }[]
  return [style[0].marginLeft, style[0].width]
}

test("each row places its bar as a share of the range", async () => {
  const { root, update } = await show(<Requests {...open} />)
  expect(place(root, "bar-document")).toEqual(["0%", "50%"])
  expect(place(root, "bar-styles")).toEqual(["6%", "17%"])
  await update(<Requests {...open} range={[500, 1000]} />)
  expect(place(root, "bar-styles")).toEqual(["0%", "0%"])
  expect(place(root, "bar-document")).toEqual(["0%", "100%"])
})

test("each bar tells screen readers when its span starts and how long it lasts", async () => {
  const { root } = await show(<Requests {...open} />)
  expect(byId(root, "bar-styles").props.accessibilityLabel).toBe(
    "Starts at 120 ms, lasts 340 ms"
  )
  expect(byId(root, "bar-font").props.accessibilityLabel).toBe(
    "Starts at 1 sec, lasts 1 sec"
  )
})

// A node's style, whether it is one object or a list of them.
const styleOf = (node: Root) =>
  Object.assign({}, ...[node.props.style].flat()) as Record<string, unknown>

test("the axis shows round times, hidden from screen readers", async () => {
  const { root } = await show(<Requests />)
  const ticks = hostNodes(root).filter(
    (node) =>
      styleOf(node).position === "absolute" &&
      typeof node.props.children === "string"
  )
  expect(ticks.map((node) => node.props.children)).toEqual([
    "0 sec",
    "0.5 sec",
    "1 sec",
    "1.5 sec",
  ])
  expect(styleOf(ticks[1]!).left).toBe("25%")
  expect(hostNodes(root).some((node) => styleOf(node).left === "41%")).toBe(
    true
  )
  expect(
    hostNodes(root).some(
      (node) => node.props.accessibilityElementsHidden === true
    )
  ).toBe(true)
})

test("a waterfall without children renders a row for every span", async () => {
  const { root } = await show(
    <Waterfall
      aria-label="Requests"
      items={spans}
      defaultExpanded={["document"]}
    />
  )
  expect(shown(root)).toEqual([
    "GET /",
    "GET /app.css",
    "GET /app.js",
    "GET /font.woff2",
  ])
})

// Each of these needs a browser, a form, a screen reader or a server. See PARITY.md.
for (const name of [
  "Down and Up in a cell keep its column",
  "Home and End in a cell go to the row's ends, and with Control to the column's",
  "a focused cell keeps the tab stop",
  "a cell hidden by a collapse gives up the tab stop",
  "no axe violations with every span collapsed",
  "no axe violations with nested spans expanded, a span selected and a cell focused",
  "the accessibility tree",
  "arrow keys and selection do no work that grows with the span count (n=10)",
  "arrow keys and selection do no work that grows with the span count (n=500)",
  "every waterfall kitchen sink variant renders its rows",
  "Left expands a span, then moves into its cells",
  "Right moves back to the row, then collapses it, then moves to the parent",
  "a waterfall hydrates without mismatches",
  "the server's markup has one tab stop, on the selected row",
  "levels, positions, bars and their labels render on the server",
]) {
  test.skip(name, () => {})
}
