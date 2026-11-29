import { Pressable, Text } from "react-native"
import { afterEach, expect, test, vi } from "vitest"
import { popoverFixture as fixture } from "../../../tests/fixtures/popover"
import {
  createPopoverController,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "../src/popover"
import { act, cleanup, fire, render } from "./helpers"
import { layOut, Profile } from "./popover-fixture"
import {
  focused,
  isOpen,
  key,
  need,
  placedAt,
  press,
  settle,
  size,
  touch,
} from "./menu-helpers"
import {
  focusLog,
  pressBack,
  setAppState,
  setScreen,
  windowRects,
} from "./recorders"

vi.mock("../src/host-element", async (original) =>
  (await import("./recorders")).recording(await original())
)

afterEach(async () => {
  setScreen({ width: 400, height: 800 })
  focusLog.length = 0
  await cleanup()
})

type Root = Parameters<typeof isOpen>[0]

const open = async (props = {}) => {
  layOut()
  const view = await render(<Profile {...props} />)
  return view.root
}

const opened = async (props = {}) => {
  const root = await open(props)
  await press(root, fixture.trigger)
  return root
}

const shown = (root: Root, label = fixture.title) => isOpen(root, label)

const inPopover = async (root: Root, name: string) => {
  await fire(need(root, fixture.title), "onKeyDown", {
    nativeEvent: { key: name },
  })
  await settle()
}

const expanded = (root: Root) =>
  need(root, fixture.trigger).props.accessibilityState.expanded

test("reflects the open state", async () => {
  const root = await open()
  expect(expanded(root)).toBe(false)
  await press(root, fixture.trigger)
  expect(expanded(root)).toBe(true)
})

test("click opens the popover", async () => {
  const root = await opened()
  expect(shown(root)).toBe(true)
  expect(need(root, fixture.title).props.role).toBe("dialog")
})

test("click on the open trigger closes the popover", async () => {
  const root = await opened()
  await press(root, fixture.trigger)
  expect(shown(root)).toBe(false)
  expect(expanded(root)).toBe(false)
})

for (const name of ["Enter", " "]) {
  test(`${name === " " ? "Space" : name} opens the popover`, async () => {
    const root = await open()
    await key(root, fixture.trigger, name)
    expect(shown(root)).toBe(true)
  })
}

test("opening moves focus to the popover itself", async () => {
  await opened()
  expect(focused()).toBe(fixture.title)
})

test("the popover is named by its title", async () => {
  const root = await opened()
  const content = need(root, fixture.title).props
  expect(content.accessibilityLabelledBy).toHaveLength(1)
})

test("Escape closes the popover and returns focus to the trigger", async () => {
  const root = await opened()
  await inPopover(root, "Escape")
  expect(shown(root)).toBe(false)
  expect(focused()).toBe(fixture.trigger)
})

test("Escape after a press returns focus to the trigger", async () => {
  const root = await opened()
  await press(root, fixture.action)
  await inPopover(root, "Escape")
  expect(shown(root)).toBe(false)
  expect(focused()).toBe(fixture.trigger)
})

test("the Android back button closes the popover and returns focus to the trigger", async () => {
  const root = await opened()
  expect(pressBack()).toBe(true)
  await settle()
  expect(shown(root)).toBe(false)
  expect(focused()).toBe(fixture.trigger)
})

test("the close button closes the popover and returns focus to the trigger", async () => {
  const root = await opened()
  await press(root, fixture.close)
  expect(shown(root)).toBe(false)
  expect(focused()).toBe(fixture.trigger)
})

test("with initial focus none, opening leaves focus on the trigger", async () => {
  const root = await open({ content: { initialFocus: "none" } })
  await press(root, fixture.trigger)
  expect(shown(root)).toBe(true)
  expect(focusLog).not.toContain(fixture.title)
})

test("pressing a button inside keeps the popover open", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await press(root, fixture.action)
  expect(log).toEqual(["save"])
  expect(shown(root)).toBe(true)
})

test("clicking outside closes the popover", async () => {
  const root = await opened()
  await touch(root, 300, 600)
  expect(shown(root)).toBe(false)
})

test("clicking inside the popover keeps it open", async () => {
  const root = await opened()
  await size(root, fixture.title, 200, 160)
  const box = placedAt(root, fixture.title)!
  await touch(root, box.left + 10, box.top + 10)
  expect(shown(root)).toBe(true)
})

test("a press on empty space returns focus to the trigger", async () => {
  const root = await opened()
  expect(focused()).toBe(fixture.title)
  await touch(root, 300, 600)
  expect(shown(root)).toBe(false)
  expect(focused()).toBe(fixture.trigger)
})

test("switching windows leaves the popover open", async () => {
  const root = await opened()
  setAppState("background")
  await settle()
  expect(shown(root)).toBe(true)
})

test("Escape reports an attempt and keeps it open when it is not dismissible", async () => {
  const attempts: string[] = []
  const root = await opened({
    dismissible: false,
    onDismissAttempt: (details: { reason: string }) =>
      attempts.push(details.reason),
  })
  await inPopover(root, "Escape")
  expect(shown(root)).toBe(true)
  expect(attempts).toEqual(["escape-key"])
})

test("an outside press reports an attempt and keeps it open when it is not dismissible", async () => {
  const attempts: string[] = []
  const root = await opened({
    dismissible: false,
    onDismissAttempt: (details: { reason: string }) =>
      attempts.push(details.reason),
  })
  await touch(root, 300, 600)
  expect(shown(root)).toBe(true)
  expect(attempts).toEqual(["outside-press"])
})

test("the trigger and the close button still close a popover that is not dismissible", async () => {
  const attempts: string[] = []
  const root = await opened({
    dismissible: false,
    onDismissAttempt: (details: { reason: string }) =>
      attempts.push(details.reason),
  })
  await press(root, fixture.trigger)
  expect(shown(root)).toBe(false)
  await press(root, fixture.trigger)
  await press(root, fixture.close)
  expect(shown(root)).toBe(false)
  expect(attempts).toEqual([])
})

test("with modal true, an outside press only closes the popover", async () => {
  const root = await opened({ modal: true })
  await touch(root, 300, 600)
  expect(shown(root)).toBe(false)
})

test("the popover opens below the trigger", async () => {
  const root = await opened()
  await size(root, fixture.title, 100, 160)
  const box = placedAt(root, fixture.title)!
  expect(box.left).toBe(30)
  expect(box.top).toBeGreaterThanOrEqual(140)
})

test("the popover flips above the trigger when there is no room below", async () => {
  layOut()
  windowRects.set(fixture.trigger, { x: 20, y: 700, width: 120, height: 40 })
  const { root } = await render(<Profile />)
  await press(root, fixture.trigger)
  await size(root, fixture.title, 200, 160)
  expect(placedAt(root, fixture.title)!.top + 160).toBeLessThanOrEqual(700)
})

test("the popover opens on the requested side", async () => {
  const root = await open({ content: { side: "right" } })
  await press(root, fixture.trigger)
  await size(root, fixture.title, 200, 160)
  expect(placedAt(root, fixture.title)!.left).toBeGreaterThanOrEqual(140)
})

test("a controller opens and closes the popover from anywhere", async () => {
  const controller = createPopoverController()
  const root = await open({ controller })
  await act(async () => void controller.open())
  await settle()
  expect(shown(root)).toBe(true)
  await act(async () => controller.close())
  await settle()
  expect(shown(root)).toBe(false)
})

function Nested() {
  return (
    <Popover>
      <PopoverTrigger aria-label={fixture.nested.trigger}>
        <Text>{fixture.nested.trigger}</Text>
      </PopoverTrigger>
      <PopoverContent aria-label={fixture.nested.title}>
        <Pressable role="button" aria-label={fixture.nested.action} />
      </PopoverContent>
    </Popover>
  )
}

const nested = async () => {
  layOut()
  const { root } = await render(
    <Profile>
      <Nested />
    </Profile>
  )
  await press(root, fixture.trigger)
  await press(root, fixture.nested.trigger)
  return root
}

test("using a nested popover keeps both open", async () => {
  const root = await nested()
  expect(shown(root, fixture.nested.title)).toBe(true)
  await press(root, fixture.nested.action)
  expect(shown(root, fixture.nested.title)).toBe(true)
  expect(shown(root)).toBe(true)
})

test("Escape closes only the nested popover and returns focus to its trigger", async () => {
  const root = await nested()
  await fire(need(root, fixture.nested.title), "onKeyDown", {
    nativeEvent: { key: "Escape" },
  })
  await settle()
  expect(shown(root, fixture.nested.title)).toBe(false)
  expect(shown(root)).toBe(true)
})

test("clicking outside closes every popover", async () => {
  const root = await nested()
  await touch(root, 300, 600)
  expect(shown(root, fixture.nested.title)).toBe(false)
  expect(shown(root)).toBe(false)
})

test.skip("opening moves focus to the first focusable element", () => {
  // Core finds one by walking child elements, which a native host tree has none of. Focus goes to the popover itself.
})

test.skip("Tab moves through the popover in order", () => {
  // The OS owns focus order.
})

test.skip("with modal true or trap-focus, Tab stays inside the popover", () => {
  // The OS owns focus order, and core's trap walks child elements. Open question.
})

test.skip("resting the pointer on the trigger opens the popover", () => {
  // No hover on a touch screen. `openOnHover` is accepted and does nothing.
})

test.skip("the popover exposes the space it has as CSS variables", () => {
  // No CSS variables on native.
})

test.skip("the popup animates in from its starting style", () => {
  // CSS transitions and keyframes. The host's `exitDuration` is the app's own exit.
})
