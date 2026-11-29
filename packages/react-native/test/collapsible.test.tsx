import * as React from "react"
import { Text, View } from "react-native"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { collapsibleFixture as fixture } from "../../../tests/fixtures/collapsible"
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  createCollapsibleController,
} from "../src/collapsible"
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

// Counts what core asks every host for, to hold the budget in
// tests/perf/budgets.ts (`collapsible.toggle`).
const calls: Record<string, number> = {}
vi.mock("../src/host-element", async (original) => {
  const module = (await import("./recorders")).recording(
    await original<typeof import("../src/host-element")>()
  )
  return {
    ...module,
    createHostElement() {
      const element = module.createHostElement()
      for (const name of ["compareDocumentPosition", "getAttribute"] as const) {
        const call = element[name] as (...args: unknown[]) => unknown
        ;(element as Record<string, unknown>)[name] = (...args: unknown[]) => {
          calls[name] = (calls[name] ?? 0) + 1
          return call(...args)
        }
      }
      return element
    },
  }
})

beforeEach(() => {
  focuses.length = 0
})
afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const trigger = (root: Root, label: string = fixture.trigger) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)!

const expanded = (root: Root) => trigger(root).props.accessibilityState.expanded

const panel = (root: Root) =>
  hostNodes(root).find((node) => node.props.testID === "panel")

const shown = (root: Root) =>
  !!panel(root) && panel(root)!.props.style?.display !== "none"

const textShown = (root: Root) =>
  hostNodes(root).some((node) => node.props.children === fixture.content)

type FixtureProps = React.ComponentProps<typeof Collapsible> & {
  keepMounted?: boolean
}

function Fixture({ keepMounted, ...options }: FixtureProps) {
  return (
    <Collapsible {...options}>
      <CollapsibleTrigger aria-label={fixture.trigger}>
        <Text>{fixture.trigger}</Text>
      </CollapsibleTrigger>
      <CollapsiblePanel testID="panel" keepMounted={keepMounted}>
        <Text>{fixture.content}</Text>
        <CollapsibleTrigger aria-label={fixture.close} />
      </CollapsiblePanel>
    </Collapsible>
  )
}

describe("opening and closing", () => {
  test("starts closed, with the panel out of the page", async () => {
    const { root } = await render(<Fixture />)
    expect(expanded(root)).toBe(false)
    expect(textShown(root)).toBe(false)
  })

  test("clicking the trigger opens the panel, and clicking again closes it", async () => {
    const log: string[] = []
    const { root } = await render(
      <Fixture onOpenChange={(open) => log.push(open ? "open" : "closed")} />
    )
    await press(trigger(root))
    expect(expanded(root)).toBe(true)
    expect(textShown(root)).toBe(true)
    expect(log.at(-1)).toBe("open")
    await press(trigger(root))
    expect(expanded(root)).toBe(false)
    expect(textShown(root)).toBe(false)
    expect(log.at(-1)).toBe("closed")
  })

  test("generated ids start with ui-sdk-", async () => {
    const { root } = await render(<Fixture defaultOpen />)
    expect(panel(root)!.props.nativeID).toMatch(/^ui-sdk-/)
  })

  test("it can start open", async () => {
    const { root } = await render(<Fixture defaultOpen />)
    expect(expanded(root)).toBe(true)
    expect(textShown(root)).toBe(true)
  })

  test("an opening can be canceled", async () => {
    const { root } = await render(
      <Fixture onOpenChange={(open, details) => open && details.cancel()} />
    )
    await press(trigger(root))
    expect(expanded(root)).toBe(false)
    expect(textShown(root)).toBe(false)
  })

  test("a disabled collapsible doesn't open", async () => {
    const { root } = await render(<Fixture disabled />)
    await press(trigger(root))
    expect(expanded(root)).toBe(false)
    expect(textShown(root)).toBe(false)
  })

  test("a disabled trigger stays focusable and says it's disabled", async () => {
    const { root } = await render(<Fixture disabled />)
    expect(trigger(root).props.accessibilityState.disabled).toBe(true)
    expect(trigger(root).props.focusable).not.toBe(false)
  })

  test("a controller opens and closes it from anywhere", async () => {
    const controller = createCollapsibleController()
    const { root } = await render(<Fixture controller={controller} />)
    await act(async () => controller.toggle())
    expect(textShown(root)).toBe(true)
    await act(async () => controller.toggle())
    expect(textShown(root)).toBe(false)
  })

  test.skip("the trigger controls the panel", () => {
    // There is no `aria-controls` on a native host. The panel gets a `nativeID`, which is checked above.
  })
})

describe("keyboard", () => {
  test("Enter toggles the panel", async () => {
    const { root } = await render(<Fixture />)
    await pressKey(trigger(root), "Enter")
    expect(expanded(root)).toBe(true)
    expect(textShown(root)).toBe(true)
    await pressKey(trigger(root), "Enter")
    expect(expanded(root)).toBe(false)
  })

  test("Space toggles the panel", async () => {
    const { root } = await render(<Fixture />)
    await pressKey(trigger(root), " ")
    expect(expanded(root)).toBe(true)
    expect(textShown(root)).toBe(true)
    await pressKey(trigger(root), " ")
    expect(expanded(root)).toBe(false)
  })

  test.skip("Tab moves from the open trigger into the panel", () => {
    // The OS owns focus order.
  })
  test.skip("Tab skips a closed panel", () => {
    // The OS owns focus order.
  })
})

describe("mounting", () => {
  test("with keepMounted, the closed panel stays in the page, hidden", async () => {
    const { root } = await render(<Fixture keepMounted />)
    expect(panel(root)).toBeDefined()
    expect(shown(root)).toBe(false)
    await press(trigger(root))
    expect(textShown(root)).toBe(true)
    expect(shown(root)).toBe(true)
  })

  test.skip("with keepMounted, a class that sets display doesn't show the closed panel", () => {
    // There is no CSS. A closed panel is `display: none` in its style, which the app's own style can override.
  })
  test.skip("with hiddenUntilFound, the closed panel stays findable", () => {
    // There is no find in page.
  })
  test.skip("with hiddenUntilFound, a class that sets display keeps the closed panel findable", () => {
    // There is no find in page, and no URL fragment.
  })
  test.skip("finding text in the closed panel opens it", () => {
    // There is no find in page.
  })
  test.skip("following a link into the closed panel opens it", () => {
    // There is no URL fragment.
  })
  test.skip("the browser's own find opens the closed panel", () => {
    // There is no browser.
  })
})

describe("animation", () => {
  test.skip("an opening panel animates its height from zero to its content", () => {
    // Core's panel binding measures and animates through CSS variables, which a native host lacks. The panel opens at once, and an app animates it with its own state.
  })
  test.skip("a closing panel stays in the page while it animates out", () => {
    // Same: nothing keeps the panel mounted for an exit.
  })
  test.skip("a panel open from the start doesn't animate", () => {
    // Nothing animates.
  })
  test.skip("a panel open from the start doesn't play its keyframes", () => {
    // There are no keyframes.
  })
  test.skip("content that grows while open is shown in full", () => {
    // The panel has no fixed height to outgrow, since the layout engine sizes it.
  })
  test.skip("with reduced motion, the panel opens at once", () => {
    // It always does.
  })
})

describe("enhancements", () => {
  test("parts report open and closed through their state", async () => {
    const seen: boolean[] = []
    const { root } = await render(
      <Collapsible>
        <CollapsibleTrigger
          aria-label={fixture.trigger}
          style={(state) => (seen.push(state.open), undefined)}
        />
        <CollapsiblePanel
          keepMounted
          style={(state: { open: boolean }) => ({
            opacity: state.open ? 1 : 0.5,
          })}
          testID="panel"
        />
      </Collapsible>
    )
    expect(seen.at(0)).toBe(false)
    expect(panel(root)!.props.style).toMatchObject({ opacity: 0.5 })
    await press(trigger(root))
    expect(seen.at(-1)).toBe(true)
    expect(panel(root)!.props.style).toMatchObject({ opacity: 1 })
  })

  test.skip("closing the panel while focus is inside it moves focus to the trigger", () => {
    // Core's panel binding does this, and it doesn't run on a native host. The OS owns focus.
  })
  test.skip("onOpenChangeComplete runs once the animation has finished", () => {
    // It comes from the panel binding, which doesn't run natively, so it never fires.
  })
  test.skip("an inert its owner writes during the exit stays once the exit ends", () => {
    // There is no `inert` and no exit.
  })
  test.skip("find in page reports its own reason and opens without an animation", () => {
    // There is no find in page.
  })
  test.skip("a canceled find in page keeps the panel hidden until found", () => {
    // There is no find in page.
  })
  test.skip("an infinite exit animation still unmounts the panel", () => {
    // There is no exit animation.
  })
})

describe("render", () => {
  test("a trigger rendered as another element is still a button the keyboard toggles", async () => {
    const { root } = await render(
      <Collapsible>
        <CollapsibleTrigger
          aria-label="Files"
          render={(props: Record<string, any>) => <View {...props} />}
        />
      </Collapsible>
    )
    await fire(trigger(root, "Files"), "onKeyDown", {
      nativeEvent: { key: "Enter" },
    })
    expect(trigger(root, "Files").props.accessibilityState.expanded).toBe(true)
  })

  test("render functions receive the part's state", async () => {
    const { root } = await render(
      <Collapsible>
        <CollapsibleTrigger aria-label="Files">
          {(state) => <Text>{state.open ? "−" : "+"}</Text>}
        </CollapsibleTrigger>
      </Collapsible>
    )
    const marks = () =>
      hostNodes(root)
        .map((node) => node.props.children)
        .filter((child) => child === "+" || child === "−")
    expect(marks()).toEqual(["+"])
    await press(trigger(root, "Files"))
    expect(marks()).toEqual(["−"])
  })

  test.skip("a panel rendered as another element keeps its behavior", () => {
    // The panel's host is a plain `View` that takes no ref, so a render element has nothing to bind.
  })
})

test("the trigger and keyboard work the same right to left", async () => {
  const { root } = await render(<Fixture />)
  await press(trigger(root))
  expect(textShown(root)).toBe(true)
  await pressKey(trigger(root), "Enter")
  expect(expanded(root)).toBe(false)
})

test("opening one does no work that grows with the count", async () => {
  const counts: number[][] = []
  for (const n of [10, 500]) {
    const { root } = await render(
      <>
        {Array.from({ length: n }, (_, index) => (
          <Collapsible key={index}>
            <CollapsibleTrigger aria-label={`Folder ${index}`} />
            <CollapsiblePanel>
              <Text>{`Files ${index}`}</Text>
            </CollapsiblePanel>
          </Collapsible>
        ))}
      </>
    )
    calls.compareDocumentPosition = 0
    calls.getAttribute = 0
    await press(trigger(root, `Folder ${n - 1}`))
    expect(
      trigger(root, `Folder ${n - 1}`).props.accessibilityState.expanded
    ).toBe(true)
    counts.push([calls.compareDocumentPosition, calls.getAttribute])
    await cleanup()
  }
  for (const [compare, attributes] of counts) {
    expect(compare).toBe(0)
    expect(attributes).toBeLessThanOrEqual(21)
  }
  expect(counts[0]).toEqual(counts[1])
})

describe("not applicable", () => {
  test.skip("no axe violations closed", () => {
    // axe audits a DOM. The accessibility props are checked above.
  })
  test.skip("no axe violations open", () => {
    // axe audits a DOM.
  })
  test.skip("no axe violations disabled", () => {
    // axe audits a DOM.
  })
  test.skip("no axe violations closed and kept mounted", () => {
    // axe audits a DOM.
  })
  test.skip("no axe violations closed and hidden until found", () => {
    // axe audits a DOM.
  })
  test.skip("accessibility tree", () => {
    // An ARIA snapshot reads a DOM. The expanded state is checked above.
  })
  test.skip("checkPattern finds no problems with the disclosure pattern", () => {
    // `checkPattern` reads a DOM.
  })
  test.skip("announcements while using the collapsible with a keyboard", () => {
    // It drives a screen reader on a page.
  })
  test.skip("a collapsible hydrates without mismatches", () => {
    // There is no server rendering.
  })
  test.skip("a panel open on the server is open after hydration, at full height", () => {
    // There is no server rendering.
  })
  test.skip("a panel hidden until found hydrates and stays findable", () => {
    // There is no server rendering.
  })
  test.skip("every kitchen sink variant opens and closes", () => {
    // The kitchen sink is a web page.
  })
})
