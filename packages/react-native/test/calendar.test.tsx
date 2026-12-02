import * as React from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import {
  Calendar,
  CalendarDay,
  CalendarGrid,
  createCalendarController,
} from "../src/calendar"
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

const today = "2026-10-16"

// A date's accessible name, as a day reads in English: "Friday, October 16, 2026".
function dateName(date: string) {
  const [year, month, day] = date.split("-").map(Number) as [
    number,
    number,
    number,
  ]
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, day))
}

// Any calendar option, which TypeScript can't pick out of the union of modes.
type Props = { log?: string[] } & { [option: string]: any }

function Dates({ log = [], ...props }: Props) {
  return (
    <Calendar
      today={today}
      onValueChange={(value: unknown, { reason }: { reason: string }) =>
        log.push(`value: ${JSON.stringify(value)} (${reason})`)
      }
      onMonthChange={(month: string, { reason }: { reason: string }) =>
        log.push(`month: ${JSON.stringify(month)} (${reason})`)
      }
      {...props}
    />
  )
}

const days = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "gridcell")

const day = (root: Root, date: string) =>
  days(root).find((node) => node.props.accessibilityLabel === dateName(date))!

const heading = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "heading")!.props
    .children as string

const grids = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "grid")

const step = (root: Root, name: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "button" && node.props.accessibilityLabel === name
  )!

// A day with no tab stop has no `tabindex`, which reads as React Native's
// default of focusable. Outside days say nothing of being selected, and
// disabled ones say so, so the stop is the one day that is neither.
const stops = (root: Root) =>
  days(root)
    .filter(
      (node) =>
        node.props.focusable === true &&
        node.props.accessibilityState?.selected !== undefined &&
        !node.props.accessibilityState?.disabled
    )
    .map((node) => node.props.accessibilityLabel)

const selected = (root: Root) =>
  days(root)
    .filter((node) => node.props.accessibilityState?.selected === true)
    .map((node) => node.props.accessibilityLabel)

const rootOf: { current: Root | null } = { current: null }
async function show(element: React.ReactElement) {
  const shown = await render(element)
  rootOf.current = shown.root
  return shown
}

// The date the day that has focus stands for, from its label.
const focused = () => focuses.at(-1)
const isFocused = (date: string) => focused() === dateName(date)

// A native focus() call is followed by the platform's onFocus on that view.
async function followFocus(root: Root, from: number) {
  if (focuses.length === from) {
    return
  }
  const target = days(root).find(
    (node) => node.props.accessibilityLabel === focused()
  )!
  await fire(target, "onFocus")
}

// Focus lands on a day the way a screen reader's does, with no press.
async function focusOn(root: Root, date: string) {
  await fire(day(root, date), "onFocus")
  focuses.push(dateName(date))
}

// A key goes to the day that has focus, as a hardware keyboard sends it.
async function key(name: string, modifiers: Record<string, boolean> = {}) {
  const root = rootOf.current!
  const before = focuses.length
  const target = days(root).find(
    (node) => node.props.accessibilityLabel === focused()
  )!
  const down = { nativeEvent: { key: name, ...modifiers } }
  await fire(target, "onKeyDown", down)
  await fire(target, "onKeyUp", down)
  await followFocus(root, before)
}

async function tap(root: Root, date: string) {
  const before = focuses.length
  await press(day(root, date))
  await followFocus(root, before)
}

async function tapStep(root: Root, name: string) {
  await press(step(root, name))
}

// ---- the grid

test("the calendar shows a month as a grid of days under weekday headers", async () => {
  const { root } = await show(<Dates />)
  expect(heading(root)).toBe("October 2026")
  const grid = grids(root)[0]!
  expect(grid.props.accessibilityLabel).toBe("October 2026")
  const weekdays = hostNodes(root).filter(
    (node) => node.props.role === "columnheader"
  )
  expect(weekdays.map((node) => node.props.children)).toEqual([
    "Sun",
    "Mon",
    "Tue",
    "Wed",
    "Thu",
    "Fri",
    "Sat",
  ])
  expect(weekdays[0]!.props.accessibilityLabel).toBe("Sunday")
  expect(day(root, "2026-10-16").props.children).toBeDefined()
  expect(
    hostNodes(day(root, today)).some((node) => node.props.children === "16")
  ).toBe(true)
})

test("the selected date holds the tab stop, else today", async () => {
  const { root } = await show(<Dates defaultValue="2026-10-20" />)
  expect(stops(root)).toEqual([dateName("2026-10-20")])
})

test("the tab stop is today when nothing is selected", async () => {
  const { root } = await show(<Dates />)
  expect(stops(root)).toEqual([dateName(today)])
})

test("arrow keys move focus by day and week", async () => {
  const { root } = await show(<Dates />)
  await focusOn(root, "2026-10-16")
  await key("ArrowRight")
  expect(isFocused("2026-10-17")).toBe(true)
  await key("ArrowDown")
  expect(isFocused("2026-10-24")).toBe(true)
  await key("ArrowLeft")
  expect(isFocused("2026-10-23")).toBe(true)
  await key("ArrowUp")
  expect(isFocused("2026-10-16")).toBe(true)
  expect(stops(root)).toEqual([dateName("2026-10-16")])
})

test("moving past the month's edge shows the next month and focuses the day there", async () => {
  const log: string[] = []
  const { root } = await show(<Dates defaultValue="2026-10-31" log={log} />)
  await focusOn(root, "2026-10-31")
  await key("ArrowRight")
  expect(isFocused("2026-11-01")).toBe(true)
  expect(heading(root)).toBe("November 2026")
  expect(log.at(-1)).toBe('month: "2026-11" (list-navigation)')
  await key("ArrowUp")
  expect(isFocused("2026-10-25")).toBe(true)
  expect(heading(root)).toBe("October 2026")
})

test("Page Up and Page Down move by month, and with Shift by year", async () => {
  const { root } = await show(<Dates />)
  await focusOn(root, "2026-10-16")
  await key("PageDown")
  expect(isFocused("2026-11-16")).toBe(true)
  await key("PageDown", { shiftKey: true })
  expect(isFocused("2027-11-16")).toBe(true)
  await key("PageUp")
  expect(isFocused("2027-10-16")).toBe(true)
  await key("PageUp", { shiftKey: true })
  expect(isFocused("2026-10-16")).toBe(true)
})

test("the day of the month stays the same, or the month's last, when moving by month", async () => {
  const { root } = await show(
    <Dates defaultValue="2027-01-31" defaultMonth="2027-01" />
  )
  await focusOn(root, "2027-01-31")
  await key("PageDown")
  expect(isFocused("2027-02-28")).toBe(true)
})

test("Home and End go to the first and last day of the week", async () => {
  const { root } = await show(<Dates />)
  await focusOn(root, "2026-10-14")
  await key("Home")
  expect(isFocused("2026-10-11")).toBe(true)
  await key("End")
  expect(isFocused("2026-10-17")).toBe(true)
})

test("the week starts on the locale's first day", async () => {
  const { root } = await show(<Dates locale="de-DE" />)
  expect(
    hostNodes(root)
      .filter((node) => node.props.role === "columnheader")
      .map((node) => node.props.children)
  ).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"])
  expect(heading(root)).toBe("Oktober 2026")
})

// ---- pressing

test("pressing a day selects it", async () => {
  const log: string[] = []
  const { root } = await show(<Dates log={log} />)
  await tap(root, "2026-10-20")
  expect(log).toEqual(['value: "2026-10-20" (item-press)'])
  expect(selected(root)).toEqual([dateName("2026-10-20")])
  expect(isFocused("2026-10-20")).toBe(true)
})

for (const name of ["Enter", " "]) {
  test(`${name === " " ? "Space" : name} on a focused day selects it`, async () => {
    const log: string[] = []
    const { root } = await show(<Dates log={log} />)
    await focusOn(root, "2026-10-16")
    await key("ArrowRight")
    await key(name)
    expect(log.at(-1)).toBe('value: "2026-10-17" (item-press)')
  })
}

test("Previous and Next show the month before and after, and the heading announces it", async () => {
  const log: string[] = []
  const { root } = await show(<Dates log={log} />)
  expect(
    hostNodes(root).find((node) => node.props.role === "heading")!.props[
      "aria-live"
    ] ??
      hostNodes(root).find((node) => node.props.role === "heading")!.props
        .accessibilityLiveRegion
  ).toBe("polite")
  await tapStep(root, "Next month")
  expect(heading(root)).toBe("November 2026")
  expect(log.at(-1)).toBe('month: "2026-11" (next-press)')
  await tapStep(root, "Previous month")
  await tapStep(root, "Previous month")
  expect(heading(root)).toBe("September 2026")
  expect(log.at(-1)).toBe('month: "2026-09" (previous-press)')
  // The grid keeps one tab stop in the month shown.
  expect(stops(root)).toEqual([dateName("2026-09-01")])
})

test("min and max stop keys there, and Previous and Next at their months", async () => {
  const log: string[] = []
  const { root } = await show(
    <Dates
      min="2026-10-10"
      max="2026-10-20"
      defaultValue="2026-10-12"
      log={log}
    />
  )
  expect(step(root, "Previous month").props.accessibilityState.disabled).toBe(
    true
  )
  expect(step(root, "Next month").props.accessibilityState.disabled).toBe(true)
  expect(day(root, "2026-10-09").props.accessibilityState.disabled).toBe(true)
  await focusOn(root, "2026-10-12")
  await key("ArrowUp")
  expect(isFocused("2026-10-10")).toBe(true)
  await key("PageDown")
  expect(isFocused("2026-10-20")).toBe(true)
  log.length = 0
  await tap(root, "2026-10-21")
  expect(log).toEqual([])
})

test("unavailable dates can be focused but not selected", async () => {
  const log: string[] = []
  const { root } = await show(
    <Dates unavailable={{ weekday: [0, 6] }} log={log} />
  )
  expect(day(root, "2026-10-17").props.accessibilityState.disabled).toBe(true)
  await focusOn(root, "2026-10-16")
  await key("ArrowRight")
  expect(isFocused("2026-10-17")).toBe(true)
  await key("Enter")
  await tap(root, "2026-10-18")
  expect(log).toEqual([])
})

test("in multiple mode, presses toggle dates", async () => {
  const log: string[] = []
  const { root } = await show(<Dates mode="multiple" log={log} />)
  await tap(root, "2026-10-20")
  await tap(root, "2026-10-02")
  expect(log.at(-1)).toBe('value: ["2026-10-02","2026-10-20"] (item-press)')
  await tap(root, "2026-10-20")
  expect(log.at(-1)).toBe('value: ["2026-10-02"] (item-press)')
})

test("in range mode, two presses pick a range", async () => {
  const log: string[] = []
  const { root } = await show(<Dates mode="range" log={log} />)
  await tap(root, "2026-10-16")
  expect(log).toEqual([])
  await tap(root, "2026-10-19")
  expect(log.at(-1)).toBe('value: ["2026-10-16","2026-10-19"] (item-press)')
  expect(selected(root)).toEqual(
    ["2026-10-16", "2026-10-17", "2026-10-18", "2026-10-19"].map(dateName)
  )
})

test("in range mode, keys preview the end and Escape drops the start", async () => {
  const log: string[] = []
  const { root } = await show(
    <Dates mode="range" defaultValue={["2026-10-05", "2026-10-07"]} log={log} />
  )
  await focusOn(root, "2026-10-05")
  await key("ArrowDown")
  await key("Enter")
  await key("ArrowRight")
  await key("ArrowRight")
  expect(
    day(root, "2026-10-13").props.accessibilityState.selected
  ).toBeDefined()
  await key("Escape")
  expect(selected(root)).toEqual(
    ["2026-10-05", "2026-10-06", "2026-10-07"].map(dateName)
  )
  await key("Enter")
  await key("ArrowDown")
  await key("Enter")
  expect(log.at(-1)).toBe('value: ["2026-10-14","2026-10-21"] (item-press)')
})

test("a range keeps to its fewest and most days, and keeps its start", async () => {
  const log: string[] = []
  const { root } = await show(
    <Dates mode="range" minDays={3} maxDays={5} log={log} />
  )
  await tap(root, "2026-10-12")
  expect(day(root, "2026-10-13").props.accessibilityState.disabled).toBe(true)
  expect(day(root, "2026-10-19").props.accessibilityState.disabled).toBe(true)
  expect(day(root, "2026-10-14").props.accessibilityState.disabled).toBeFalsy()
  await tap(root, "2026-10-13")
  await tap(root, "2026-10-19")
  expect(log).toEqual([])
  await tap(root, "2026-10-15")
  expect(log.at(-1)).toBe('value: ["2026-10-12","2026-10-15"] (item-press)')
})

test("two months show side by side, and focus moves between them without turning", async () => {
  const { root } = await show(<Dates months={2} />)
  expect(heading(root)).toMatch(/October\s–\sNovember 2026/)
  expect(grids(root)).toHaveLength(2)
  await focusOn(root, "2026-10-31")
  await key("ArrowRight")
  expect(isFocused("2026-11-01")).toBe(true)
  expect(heading(root)).toMatch(/October\s–\sNovember 2026/)
  await key("PageDown")
  expect(isFocused("2026-12-01")).toBe(true)
  expect(heading(root)).toMatch(/November\s–\sDecember 2026/)
})

test("pressing a day of the next month selects it and shows its month", async () => {
  const log: string[] = []
  const { root } = await show(<Dates defaultMonth="2026-09" log={log} />)
  // October 1 shows after September's last week, as an outside day.
  const outside = days(root).filter(
    (node) => node.props.accessibilityLabel === dateName("2026-10-01")
  )
  expect(outside.length).toBeGreaterThan(0)
  await press(outside.at(-1)!)
  expect(log).toContain('month: "2026-10" (item-press)')
  expect(heading(root)).toBe("October 2026")
  expect(selected(root)).toEqual([dateName("2026-10-01")])
})

test("pressing another month's day before min keeps the month shown", async () => {
  const log: string[] = []
  const { root } = await show(<Dates min="2026-10-01" log={log} />)
  const before = days(root).find(
    (node) => node.props.accessibilityLabel === dateName("2026-09-28")
  )!
  expect(before.props.accessibilityState.disabled).toBe(true)
  await press(before)
  expect(heading(root)).toBe("October 2026")
  expect(log).toEqual([])
})

test("pressing another month's day before min leaves focus on the day that had it", async () => {
  const { root } = await show(<Dates min="2026-10-01" />)
  await focusOn(root, "2026-10-16")
  const before = days(root).find(
    (node) => node.props.accessibilityLabel === dateName("2026-09-28")
  )!
  await press(before)
  expect(heading(root)).toBe("October 2026")
  expect(isFocused("2026-10-16")).toBe(true)
  await key("ArrowRight")
  expect(isFocused("2026-10-17")).toBe(true)
})

test("a controlled calendar shows what the app passes", async () => {
  function Controlled() {
    const [value, setValue] = React.useState<string | null>("2026-10-31")
    const [month, setMonth] = React.useState("2026-10")
    return (
      <Dates
        value={value}
        onValueChange={(next: string | null) => setValue(next)}
        month={month}
        onMonthChange={(next: string) => setMonth(next)}
      />
    )
  }
  const { root } = await show(<Controlled />)
  await focusOn(root, "2026-10-31")
  await key("ArrowRight")
  expect(isFocused("2026-11-01")).toBe(true)
  await key("Enter")
  expect(selected(root)).toEqual([dateName("2026-11-01")])
})

test("a controller turns to a date and focuses it", async () => {
  const controller = createCalendarController()
  const { root } = await show(<Dates controller={controller} />)
  await act(async () => {
    controller.focus("2027-01-05")
  })
  expect(heading(root)).toBe("January 2027")
  expect(isFocused("2027-01-05")).toBe(true)
})

test("a disabled calendar has no tab stop and selects nothing", async () => {
  const log: string[] = []
  const { root } = await show(<Dates disabled log={log} />)
  expect(stops(root)).toEqual([])
  await tap(root, "2026-10-20")
  expect(log).toEqual([])
  expect(step(root, "Next month").props.accessibilityState.disabled).toBe(true)
})

test("a read-only calendar moves focus but selects nothing", async () => {
  const log: string[] = []
  const { root } = await show(<Dates readOnly log={log} />)
  await focusOn(root, today)
  await key("ArrowRight")
  await key("Enter")
  expect(isFocused("2026-10-17")).toBe(true)
  expect(log).toEqual([])
})

// ---- enhancements

test("keys pressed without waiting still land on the right day", async () => {
  const { root } = await show(<Dates />)
  await focusOn(root, "2026-10-16")
  for (const name of [
    "PageDown",
    "PageDown",
    "ArrowRight",
    "ArrowDown",
    "PageUp",
  ]) {
    await key(name)
  }
  expect(isFocused("2026-11-24")).toBe(true)
})

test("a day of next month takes focus even when its month renders after the key", async () => {
  const { root } = await show(<Dates defaultValue="2026-10-31" />)
  await focusOn(root, "2026-10-31")
  await key("ArrowDown")
  expect(isFocused("2026-11-07")).toBe(true)
  await key("ArrowUp")
  expect(isFocused("2026-10-31")).toBe(true)
})

// ---- a11y

test("days are named by their full date, and the steps by their labels", async () => {
  const { root } = await show(<Dates />)
  expect(day(root, today).props.accessibilityLabel).toBe(
    "Friday, October 16, 2026"
  )
  expect(step(root, "Previous month")).toBeDefined()
  expect(step(root, "Next month")).toBeDefined()
})

test("today is marked without being selected", async () => {
  const { root } = await show(<Dates />)
  expect(day(root, today).props.accessibilityState.selected).toBe(false)
})

test("custom days and weekdays render with the grid's state", async () => {
  const { root } = await show(
    <Calendar today={today} defaultMonth="2026-10">
      <CalendarGrid>
        <CalendarDay value="2026-10-16">{() => null}</CalendarDay>
      </CalendarGrid>
    </Calendar>
  )
  expect(days(root)).toHaveLength(1)
})

// Each of these needs a browser, a form, a screen reader or a server. See PARITY.md.
for (const name of [
  "Tab leaves the grid after one stop",
  "they show the first month shown and turn the calendar, with the select-change reason",
  "years run from min to max, and months past them are disabled",
  "they follow the page's language",
  "no axe violations with nothing selected",
  "no axe violations with a date selected",
  "no axe violations with several dates selected",
  "no axe violations with a range selected",
  "no axe violations with two months",
  "no axe violations with unavailable dates",
  "no axe violations with min and max",
  "no axe violations disabled",
  "no axe violations read only",
  "no axe violations while a range is being picked",
  "accessibility tree",
  "Left and Right swap in a right-to-left page",
  "the first day of the week sits on the right in a right-to-left page",
  "moving past the month's edge in a right-to-left page shows the next month",
  "a calendar hydrates without mismatches, with one tab stop",
  "a calendar showing two months hydrates without mismatches",
  "a calendar in another language hydrates and then reads the page's language",
]) {
  test.skip(name, () => {})
}
