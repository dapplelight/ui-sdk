import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Pagination,
  PaginationEllipsis,
  PaginationFirst,
  PaginationItem,
  PaginationLast,
  PaginationLink,
  PaginationList,
  PaginationNext,
  PaginationPrevious,
  createPaginationController,
  type PaginationState,
} from "../src/pagination"
import { focusLog as focuses } from "./recorders"
import { act, cleanup, hostNodes, press, render } from "./helpers"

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

const labels = {
  first: "First page",
  previous: "Previous page",
  next: "Next page",
  last: "Last page",
}

function Pages(
  props: Partial<React.ComponentProps<typeof Pagination>> & {
    log?: string[]
    rekey?: boolean
  }
) {
  const { log = [], rekey, ...rest } = props
  return (
    <Pagination
      aria-label="Results pages"
      pageCount={10}
      onPageChange={(page, { reason }) => log.push(`${page}:${reason}`)}
      {...rest}
    >
      <PaginationList>
        {(state: PaginationState) => (
          <>
            <PaginationItem>
              <PaginationFirst aria-label={labels.first}>
                <Text>«</Text>
              </PaginationFirst>
            </PaginationItem>
            <PaginationItem>
              <PaginationPrevious aria-label={labels.previous}>
                <Text>‹</Text>
              </PaginationPrevious>
            </PaginationItem>
            {state.items.map((item, at) => (
              <PaginationItem key={rekey ? `${state.page}-${at}` : at}>
                {typeof item === "number" ? (
                  <PaginationLink page={item} />
                ) : (
                  <PaginationEllipsis />
                )}
              </PaginationItem>
            ))}
            <PaginationItem>
              <PaginationNext aria-label={labels.next}>
                <Text>›</Text>
              </PaginationNext>
            </PaginationItem>
            <PaginationItem>
              <PaginationLast aria-label={labels.last}>
                <Text>»</Text>
              </PaginationLast>
            </PaginationItem>
          </>
        )}
      </PaginationList>
    </Pagination>
  )
}

// Numbers too: a page shows its number as it is.
const textOf = (node: Root) =>
  node
    .queryAll(() => true)
    .flatMap((child) =>
      ["string", "number"].includes(typeof child.props.children)
        ? [String(child.props.children)]
        : []
    )
    .join("")

const buttons = (root: Root) =>
  hostNodes(root).filter((node) => node.props.accessibilityState)

const named = (root: Root, name: string) =>
  buttons(root).find((node) => node.props.accessibilityLabel === name)!

// A page's button, found by the number it shows.
const page = (root: Root, n: number) =>
  buttons(root).find(
    (node) =>
      node.props.accessibilityLabel === undefined && textOf(node) === String(n)
  )!

const current = (root: Root) =>
  buttons(root)
    .filter((node) => node.props.accessibilityState.selected === true)
    .map(textOf)

// What each list item shows, like "1 2 3 4 5 … 10".
const range = (root: Root) =>
  hostNodes(root)
    .filter((node) => node.props.role === "listitem")
    .map(textOf)
    .slice(2, -2)
    .join(" ")

const entries = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "listitem").length

const disabled = (root: Root, name: string) =>
  named(root, name).props.accessibilityState?.disabled === true

test("the pagination is a named navigation landmark with a list of pages", async () => {
  const { root } = await render(<Pages />)
  const nodes = hostNodes(root)
  expect(
    nodes.some(
      (node) =>
        node.props.role === "navigation" &&
        node.props.accessibilityLabel === "Results pages"
    )
  ).toBe(true)
  expect(nodes.some((node) => node.props.role === "list")).toBe(true)
  expect(range(root)).toBe("1 2 3 4 5 … 10")
  for (const name of Object.values(labels)) {
    expect(named(root, name)).toBeDefined()
  }
})

test("the first page is current to start with, or the default page", async () => {
  const { root } = await render(<Pages />)
  expect(current(root)).toEqual(["1"])
  const other = await render(<Pages defaultPage={5} />)
  expect(current(other.root)).toEqual(["5"])
  expect(range(other.root)).toBe("1 … 4 5 6 … 10")
})

test("pressing a page goes there", async () => {
  const log: string[] = []
  const { root } = await render(<Pages log={log} />)
  await press(page(root, 5))
  expect(current(root)).toEqual(["5"])
  expect(log).toEqual(["5:item-press"])
  expect(range(root)).toBe("1 … 4 5 6 … 10")
})

test("Next and Previous step one page", async () => {
  const log: string[] = []
  const { root } = await render(<Pages defaultPage={5} log={log} />)
  await press(named(root, labels.next))
  expect(current(root)).toEqual(["6"])
  await press(named(root, labels.previous))
  await press(named(root, labels.previous))
  expect(current(root)).toEqual(["4"])
  expect(log).toEqual(["6:next-press", "5:previous-press", "4:previous-press"])
})

test("First and Last go to the ends", async () => {
  const log: string[] = []
  const { root } = await render(<Pages defaultPage={5} log={log} />)
  await press(named(root, labels.last))
  expect(current(root)).toEqual(["10"])
  await press(named(root, labels.first))
  expect(current(root)).toEqual(["1"])
  expect(log).toEqual(["10:last-press", "1:first-press"])
})

test("First and Previous say they're disabled on the first page, and do nothing", async () => {
  const log: string[] = []
  const { root } = await render(<Pages log={log} />)
  for (const name of [labels.first, labels.previous]) {
    expect(disabled(root, name)).toBe(true)
    await press(named(root, name))
  }
  expect(current(root)).toEqual(["1"])
  expect(log).toEqual([])
  expect(disabled(root, labels.next)).toBe(false)
})

test("Next and Last say they're disabled on the last page, and do nothing", async () => {
  const { root } = await render(<Pages defaultPage={10} />)
  for (const name of [labels.next, labels.last]) {
    expect(disabled(root, name)).toBe(true)
    await press(named(root, name))
  }
  expect(current(root)).toEqual(["10"])
  expect(range(root)).toBe("1 … 6 7 8 9 10")
})

test("a single page has nothing to step to", async () => {
  const { root } = await render(<Pages pageCount={1} />)
  expect(range(root)).toBe("1")
  for (const name of Object.values(labels)) {
    expect(disabled(root, name)).toBe(true)
  }
})

test("siblings and boundaries widen the range", async () => {
  const { root } = await render(
    <Pages pageCount={20} defaultPage={10} siblings={2} boundaries={2} />
  )
  expect(range(root)).toBe("1 2 … 8 9 10 11 12 … 19 20")
})

test("ellipses are hidden from screen readers", async () => {
  const { root } = await render(<Pages />)
  const hidden = hostNodes(root).filter(
    (node) => node.props.accessibilityElementsHidden === true
  )
  expect(hidden.length).toBeGreaterThan(0)
  expect(
    hidden.filter(
      (node) =>
        node.queryAll((child) => child.props.children === "…").length > 0
    ).length
  ).toBeGreaterThan(0)
})

test("with getHref, parts stay buttons, and an end step says it's disabled", async () => {
  const log: string[] = []
  const { root } = await render(
    <Pages getHref={(n) => `#page-${n}`} defaultPage={5} log={log} />
  )
  await press(page(root, 4))
  expect(current(root)).toEqual(["4"])
  expect(log).toEqual(["4:item-press"])
  const start = await render(<Pages getHref={(n) => `#page-${n}`} />)
  expect(disabled(start.root, labels.previous)).toBe(true)
  expect(named(start.root, labels.previous).props.focusable).toBe(false)
})

test("a change can be canceled", async () => {
  const { root } = await render(
    <Pages onPageChange={(n, details) => n === 3 && details.cancel()} />
  )
  await press(page(root, 3))
  expect(current(root)).toEqual(["1"])
  await press(page(root, 2))
  expect(current(root)).toEqual(["2"])
})

test("the controller pages it from outside", async () => {
  const controller = createPaginationController()
  const log: string[] = []
  const { root } = await render(<Pages controller={controller} log={log} />)
  await act(async () => {
    controller.setPage(7)
  })
  expect(current(root)).toEqual(["7"])
  expect(log).toEqual(["7:imperative"])
})

test("a controlled pagination follows its owner", async () => {
  function Owner() {
    const [value, setValue] = React.useState(1)
    return <Pages page={value} onPageChange={setValue} />
  }
  const { root } = await render(<Owner />)
  await press(page(root, 4))
  expect(current(root)).toEqual(["4"])
  await press(named(root, labels.next))
  expect(current(root)).toEqual(["5"])
})

test("disabled does nothing", async () => {
  const { root } = await render(<Pages disabled />)
  await press(page(root, 3))
  expect(current(root)).toEqual(["1"])
})

test("pressing Next onto the last page goes there and Next is disabled", async () => {
  const { root } = await render(<Pages defaultPage={9} />)
  await press(named(root, labels.next))
  expect(current(root)).toEqual(["10"])
  expect(disabled(root, labels.next)).toBe(true)
})

test("paging through every page with Next", async () => {
  const { root } = await render(<Pages />)
  for (let target = 2; target <= 10; target++) {
    await press(named(root, labels.next))
    expect(current(root)).toEqual([String(target)])
  }
})

test("the list renders again from scratch on every page and keeps working", async () => {
  const { root } = await render(<Pages rekey defaultPage={5} />)
  await press(page(root, 6))
  expect(current(root)).toEqual(["6"])
  await press(named(root, labels.next))
  expect(current(root)).toEqual(["7"])
})

test("the list has the same number of entries on every page", async () => {
  const { root } = await render(<Pages pageCount={20} />)
  const counts = new Set<number>()
  for (let target = 1; target <= 20; target++) {
    counts.add(entries(root))
    await press(named(root, labels.next))
  }
  expect([...counts]).toEqual([11])
})

test("a gap of one page shows that page instead of an ellipsis", async () => {
  const { root } = await render(<Pages defaultPage={4} />)
  expect(range(root)).toBe("1 2 3 4 5 … 10")
})

test("steps at the ends can still take focus", async () => {
  const { root } = await render(<Pages />)
  expect(named(root, labels.first).props.focusable).not.toBe(false)
})

test("each page's render function gets its state", async () => {
  const { root } = await render(
    <Pagination aria-label="Pages" pageCount={3}>
      <PaginationList>
        <PaginationLink
          page={1}
          testID="one"
          style={(state: { current: boolean }) => ({
            opacity: state.current ? 1 : 0.5,
          })}
        />
        <PaginationLink
          page={2}
          testID="two"
          style={(state: { current: boolean }) => ({
            opacity: state.current ? 1 : 0.5,
          })}
        />
      </PaginationList>
    </Pagination>
  )
  const opacity = (id: string) =>
    hostNodes(root).find((node) => node.props.testID === id)!.props.style
  expect(JSON.stringify(opacity("one"))).toContain("1")
  await press(hostNodes(root).find((node) => node.props.testID === "two")!)
  expect(JSON.stringify(opacity("two"))).toContain("1")
  expect(JSON.stringify(opacity("one"))).toContain("0.5")
})

test("pressing Previous onto the first page goes there and Previous is disabled", async () => {
  const { root } = await render(<Pages defaultPage={2} />)
  await press(named(root, labels.previous))
  expect(current(root)).toEqual(["1"])
  expect(disabled(root, labels.previous)).toBe(true)
})

test("the tree is a navigation of a list of eleven entries", async () => {
  const { root } = await render(<Pages defaultPage={5} />)
  const items = hostNodes(root).filter((node) => node.props.role === "listitem")
  expect(items.map(textOf)).toEqual([
    "«",
    "‹",
    "1",
    "…",
    "4",
    "5",
    "6",
    "…",
    "10",
    "›",
    "»",
  ])
})

test("the list keeps its list role", async () => {
  const { root } = await render(<Pages />)
  expect(
    hostNodes(root).filter((node) => node.props.role === "list")
  ).toHaveLength(1)
})

// Each of these needs Tab or focus order, a link, a router, axe, a direction,
// a server or a screen reader. See PARITY.md.
for (const name of [
  "Enter on a focused page goes there",
  "Space on a focused page goes there",
  "pressing a page keeps focus on it while the range moves around it",
  "a link pressed with a modifier opens elsewhere and leaves the page as it is",
  "a Next link goes to the next page, not past it, even after the page renders again",
  "a Next link onto the last page still goes there, though it ends there",
  ...[
    "on the first page",
    "in the middle",
    "on the last page",
    "with links",
    "with links at an end",
    "with one page",
    "with focus on a disabled step",
  ].map((state) => `no axe violations ${state}`),
  "a router's link keeps its role and current page, and navigates on the client",
  "Enter on a router's link goes to its page",
  "a canceled change stops the router too",
  "steps rendered as router links go where they say",
  "every kitchen sink variant renders and responds",
  "Next goes to the next page and the range reads the same in a right-to-left page",
  "announcements while paging with a keyboard",
  "a pagination hydrates without mismatches and pages",
  "the server renders links with their hrefs, and the ends without",
]) {
  test.skip(name, () => {})
}
