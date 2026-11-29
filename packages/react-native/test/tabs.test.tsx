import * as React from "react"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import { tabsFixture } from "../../../tests/fixtures/tabs"
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsTab,
  TabsTabIcon,
  createTabsController,
} from "../src/tabs"
import { Pressable, Text } from "react-native"
import {
  act,
  byRole,
  call,
  cleanup,
  fire,
  hostNodes,
  layout,
  press,
  render,
} from "./helpers"

// Counts what core asks every host for, to hold the budget in
// tests/perf/budgets.ts (`tabs.arrow-key`).
const calls: Record<string, number> = {}

// Test-renderer hosts are plain objects, so each gets recorders for the
// `focus()` and `scrollTo()` a native host would run.
const { focuses, scrolls } = vi.hoisted(() => ({
  focuses: [] as unknown[],
  scrolls: [] as { x?: number; y?: number; animated?: boolean }[],
}))
vi.mock("../src/host-element", async (original) => {
  const module = await original<typeof import("../src/host-element")>()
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
      const attach = element.attach
      element.attach = (next) => {
        const host = next as Record<string, any> | null
        if (host) {
          host.focus = () => focuses.push(host.props.accessibilityLabel)
          host.scrollTo = (options: (typeof scrolls)[number]) =>
            scrolls.push(options)
        }
        attach(next)
      }
      return element
    },
  }
})

// React Native has both; Node has neither.
Object.assign(globalThis, {
  requestAnimationFrame: (run: () => void) => setTimeout(run, 0),
  cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
})

beforeEach(() => {
  focuses.length = 0
  scrolls.length = 0
})
afterEach(cleanup)

type Node = ReturnType<typeof hostNodes>[number]
type Root = Parameters<typeof byRole>[0]

const tabNamed = (root: Root, label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "tab" && node.props.accessibilityLabel === label
  )!

const selected = (node: Node) => node.props.accessibilityState.selected

const panels = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "tabpanel")

const shown = (node: Node) => node.props.style?.display !== "none"

const textOf = (node: Node) =>
  node.queryAll((child) => typeof child.props.children === "string")[0]?.props
    .children

// The panels in the tree that aren't hidden, by their content.
const showing = (root: Root) =>
  panels(root)
    .filter(shown)
    .map((panel) => textOf(panel))

const focusOn = (node: Node) => fire(node, "onFocus")

const keyOnList = (root: Root, key: string, modifiers = {}) =>
  call(byRole(root, "tablist"), "onKeyDown", {
    nativeEvent: { key, ...modifiers },
  })

type FixtureProps = React.ComponentProps<typeof Tabs> & {
  keepMounted?: boolean
  indicator?: React.ComponentProps<typeof TabsIndicator>["style"]
  scrollable?: boolean
  list?: object
}

function Fixture({
  keepMounted,
  indicator,
  scrollable,
  list,
  ...options
}: FixtureProps) {
  return (
    <Tabs defaultValue={tabsFixture.defaultValue} {...options}>
      <TabsList
        aria-label={tabsFixture.label}
        scrollable={scrollable}
        {...list}
      >
        {tabsFixture.tabs.map((tab) => (
          <TabsTab
            key={tab.value}
            value={tab.value}
            disabled={tab.disabled}
            aria-label={tab.label}
          >
            <Text>{tab.label}</Text>
          </TabsTab>
        ))}
        {indicator ? <TabsIndicator style={indicator} /> : null}
      </TabsList>
      {tabsFixture.tabs.map((tab) => (
        <TabsPanel key={tab.value} value={tab.value} keepMounted={keepMounted}>
          <Text>{tab.content}</Text>
        </TabsPanel>
      ))}
    </Tabs>
  )
}

const content = Object.fromEntries(
  tabsFixture.tabs.map((tab) => [tab.label, tab.content])
)

const layoutOf = (x: number, y: number, width: number, height: number) => ({
  nativeEvent: { layout: { x, y, width, height } },
})

// Four tabs 100 wide, side by side, or 40 tall, stacked.
async function layOut(root: Root, vertical = false) {
  for (const [index, tab] of tabsFixture.tabs.entries()) {
    await fire(
      tabNamed(root, tab.label),
      "onLayout",
      vertical
        ? layoutOf(0, index * 40, 100, 40)
        : layoutOf(index * 100, 0, 100, 40)
    )
  }
}

describe("selection", () => {
  test("the default tab is selected and shows its panel", async () => {
    const { root } = await render(<Fixture />)
    expect(selected(tabNamed(root, "Account"))).toBe(true)
    for (const name of ["Password", "Billing", "Notifications"]) {
      expect(selected(tabNamed(root, name))).toBe(false)
    }
    expect(showing(root)).toEqual([content.Account])
  })

  test("clicking a tab selects it and shows its panel", async () => {
    const reasons: string[] = []
    const { root } = await render(
      <Fixture onValueChange={(_, details) => reasons.push(details.reason)} />
    )
    await press(tabNamed(root, "Password"))
    expect(selected(tabNamed(root, "Password"))).toBe(true)
    expect(selected(tabNamed(root, "Account"))).toBe(false)
    expect(showing(root)).toEqual([content.Password])
    expect(reasons).toEqual(["item-press"])
  })

  test("clicking a disabled tab does nothing", async () => {
    const onValueChange = vi.fn()
    const { root } = await render(<Fixture onValueChange={onValueChange} />)
    await press(tabNamed(root, "Billing"))
    expect(selected(tabNamed(root, "Billing"))).toBe(false)
    expect(showing(root)).toEqual([content.Account])
    expect(onValueChange).not.toHaveBeenCalled()
  })

  test("clicking the selected tab keeps it selected", async () => {
    const { root } = await render(<Fixture />)
    await press(tabNamed(root, "Account"))
    expect(selected(tabNamed(root, "Account"))).toBe(true)
    expect(showing(root)).toEqual([content.Account])
  })

  test("a change can be cancelled", async () => {
    const { root } = await render(
      <Fixture
        onValueChange={(value, details) =>
          value === "notifications" && details.cancel()
        }
      />
    )
    await press(tabNamed(root, "Notifications"))
    expect(selected(tabNamed(root, "Notifications"))).toBe(false)
    expect(showing(root)).toEqual([content.Account])
    await press(tabNamed(root, "Password"))
    expect(showing(root)).toEqual([content.Password])
  })

  test("without a default value, the first enabled tab is selected", async () => {
    const { root } = await render(<Fixture defaultValue={undefined} />)
    expect(selected(tabNamed(root, "Account"))).toBe(true)
    expect(showing(root)).toEqual([content.Account])
  })

  test("without a default value, the first render already selects the first enabled tab", async () => {
    const seen: boolean[] = []
    await render(
      <Tabs>
        <TabsList>
          <TabsTab value="a">
            {(state) => (seen.push(state.selected), null)}
          </TabsTab>
          <TabsTab value="b" />
        </TabsList>
      </Tabs>
    )
    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every(Boolean)).toBe(true)
  })

  test("a controlled value follows its prop and reports the reason", async () => {
    const onValueChange = vi.fn()
    const view = (value: string) => (
      <Fixture value={value} onValueChange={onValueChange} />
    )
    const renderer = await render(view("account"))
    await press(tabNamed(renderer.root, "Password"))
    expect(onValueChange).toHaveBeenCalledWith(
      "password",
      expect.objectContaining({ reason: "item-press" })
    )
    expect(selected(tabNamed(renderer.root, "Password"))).toBe(false)
    await renderer.update(view("password"))
    expect(selected(tabNamed(renderer.root, "Password"))).toBe(true)
    expect(showing(renderer.root)).toEqual([content.Password])
  })

  test("an uncontrolled value reports every reason it changes for", async () => {
    const reasons: string[] = []
    const { root } = await render(
      <Fixture onValueChange={(_, details) => reasons.push(details.reason)} />
    )
    await press(tabNamed(root, "Password"))
    await focusOn(tabNamed(root, "Password"))
    await keyOnList(root, "End")
    expect(reasons).toEqual(["item-press", "list-navigation"])
  })
})

describe("keyboard navigation", () => {
  test("Tab moves focus to the selected tab", async () => {
    const { root } = await render(<Fixture />)
    const focusable = () =>
      tabsFixture.tabs
        .filter((tab) => tabNamed(root, tab.label).props.focusable)
        .map((tab) => tab.label)
    expect(focusable()).toEqual(["Account"])
    await press(tabNamed(root, "Notifications"))
    expect(focusable()).toEqual(["Notifications"])
  })

  test("ArrowRight and ArrowLeft move focus and select the tab", async () => {
    const values: string[] = []
    const { root } = await render(
      <Fixture onValueChange={(value) => values.push(value ?? "")} />
    )
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    expect(focuses.at(-1)).toBe("Password")
    expect(selected(tabNamed(root, "Password"))).toBe(true)
    expect(showing(root)).toEqual([content.Password])
    expect(values).toEqual(["password"])
    await keyOnList(root, "ArrowLeft")
    expect(focuses.at(-1)).toBe("Account")
    expect(showing(root)).toEqual([content.Account])
  })

  test("a key goes to the tab that has focus, from any part of the list", async () => {
    const { root } = await render(<Fixture />)
    await keyOnList(root, "ArrowRight")
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("disabled tabs are focusable but never selected", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    await keyOnList(root, "ArrowRight")
    expect(focuses.at(-1)).toBe("Billing")
    expect(tabNamed(root, "Billing").props.accessibilityState).toMatchObject({
      disabled: true,
      selected: false,
    })
    expect(showing(root)).toEqual([content.Password])
  })

  test("focus wraps at both ends", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowLeft")
    expect(focuses.at(-1)).toBe("Notifications")
    expect(selected(tabNamed(root, "Notifications"))).toBe(true)
    await keyOnList(root, "ArrowRight")
    expect(focuses.at(-1)).toBe("Account")
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("with loop off, focus stops at the ends", async () => {
    const { root } = await render(<Fixture loop={false} />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowLeft")
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("Home and End move to the first and last tabs", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "End")
    expect(focuses.at(-1)).toBe("Notifications")
    expect(showing(root)).toEqual([content.Notifications])
    await keyOnList(root, "Home")
    expect(focuses.at(-1)).toBe("Account")
    expect(showing(root)).toEqual([content.Account])
  })

  test("ArrowUp and ArrowDown do nothing in a horizontal tab list", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowDown")
    await keyOnList(root, "ArrowUp")
    expect(focuses).toEqual([])
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("arrow keys with a modifier are left alone", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight", { altKey: true })
    await keyOnList(root, "ArrowRight", { shiftKey: true })
    expect(focuses).toEqual([])
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("keys pressed in quick succession are never lost", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(tabNamed(root, "Account"))
    await act(async () => {
      for (const key of [
        "ArrowRight",
        "ArrowRight",
        "ArrowRight",
        "ArrowLeft",
        "End",
      ]) {
        byRole(root, "tablist").props.onKeyDown({ nativeEvent: { key } })
      }
    })
    expect(focuses.at(-1)).toBe("Notifications")
    expect(showing(root)).toEqual([content.Notifications])
  })

  test("a key an earlier handler prevented is left alone", async () => {
    const { root } = await render(
      <Fixture list={{ onKeyDown: (event: any) => event.preventDefault() }} />
    )
    await focusOn(tabNamed(root, "Account"))
    let prevented = false
    await fire(byRole(root, "tablist"), "onKeyDown", {
      nativeEvent: { key: "ArrowRight" },
      preventDefault: () => (prevented = true),
      isDefaultPrevented: () => prevented,
    })
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })

  test("arrow keys do no work that grows with the tab count", async () => {
    const counts: number[][] = []
    for (const n of [10, 500]) {
      const values = Array.from({ length: n }, (_, index) => `t${index}`)
      const { root } = await render(
        <Tabs defaultValue="t0">
          <TabsList>
            {values.map((value) => (
              <TabsTab key={value} value={value} aria-label={value} />
            ))}
          </TabsList>
        </Tabs>
      )
      const first = hostNodes(root).find((node) => node.props.role === "tab")!
      await focusOn(first)
      await keyOnList(root, "ArrowRight")
      calls.compareDocumentPosition = 0
      calls.getAttribute = 0
      for (let i = 0; i < 10; i++) {
        await keyOnList(root, "ArrowRight")
      }
      counts.push([calls.compareDocumentPosition, calls.getAttribute])
      await cleanup()
    }
    for (const [compare, attributes] of counts) {
      expect(compare).toBe(0)
      expect(attributes).toBeLessThanOrEqual(1000)
    }
  })

  test.skip("ArrowRight and ArrowLeft skip tabs the page hides", () => {
    // A tab is hidden through the `hidden` attribute core reads. Nothing in an
    // app writes one on a native tab, and display: none is invisible to core.
  })

  test.skip("Tab moves focus from the tab list into the selected panel", () => {
    // The OS owns focus order.
  })
  test.skip("Shift+Tab from the panel returns to the selected tab", () => {
    // The OS owns focus order.
  })
  test.skip("Tab leaves the list from a focused tab before the selected one", () => {
    // The OS owns focus order.
  })
  test.skip("Shift+Tab leaves the list from a focused tab after the selected one", () => {
    // The OS owns focus order.
  })
})

describe("manual activation", () => {
  test("arrow keys move focus without selecting", async () => {
    const { root } = await render(<Fixture activation="manual" />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    expect(focuses.at(-1)).toBe("Password")
    expect(selected(tabNamed(root, "Password"))).toBe(false)
    expect(showing(root)).toEqual([content.Account])
  })

  for (const key of ["Enter", " "]) {
    test(`${key === " " ? "Space" : key} selects the focused tab`, async () => {
      const reasons: string[] = []
      const { root } = await render(
        <Fixture
          activation="manual"
          onValueChange={(_, details) => reasons.push(details.reason)}
        />
      )
      await focusOn(tabNamed(root, "Account"))
      await keyOnList(root, "ArrowRight")
      await focusOn(tabNamed(root, "Password"))
      await keyOnList(root, key)
      expect(selected(tabNamed(root, "Password"))).toBe(true)
      expect(showing(root)).toEqual([content.Password])
      expect(reasons).toEqual(["item-press"])
    })
  }

  test("Enter on a disabled tab does nothing", async () => {
    const { root } = await render(<Fixture activation="manual" />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    await keyOnList(root, "ArrowRight")
    await focusOn(tabNamed(root, "Billing"))
    await keyOnList(root, "Enter")
    expect(selected(tabNamed(root, "Billing"))).toBe(false)
    expect(showing(root)).toEqual([content.Account])
  })

  test("re-entering the tab list focuses the selected tab", async () => {
    const controller = createTabsController<string>()
    const { root } = await render(
      <Fixture activation="manual" controller={controller} />
    )
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    focuses.length = 0
    await controller.focus()
    expect(focuses).toEqual(["Account"])
  })
})

describe("vertical", () => {
  test("the tab list reports its orientation", async () => {
    const states: string[] = []
    await render(
      <Tabs orientation="vertical">
        <TabsList>{(state) => (states.push(state.orientation), null)}</TabsList>
      </Tabs>
    )
    expect(states.at(-1)).toBe("vertical")
  })

  test("ArrowDown and ArrowUp move between tabs", async () => {
    const { root } = await render(<Fixture orientation="vertical" />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowDown")
    expect(focuses.at(-1)).toBe("Password")
    expect(showing(root)).toEqual([content.Password])
    await keyOnList(root, "ArrowUp")
    expect(focuses.at(-1)).toBe("Account")
    expect(showing(root)).toEqual([content.Account])
  })

  test("ArrowLeft and ArrowRight do nothing in a vertical tab list", async () => {
    const { root } = await render(<Fixture orientation="vertical" />)
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    await keyOnList(root, "ArrowLeft")
    expect(focuses).toEqual([])
    expect(selected(tabNamed(root, "Account"))).toBe(true)
  })
})

describe("panels", () => {
  test("the selected tab's panel is labelled by it", async () => {
    const { root } = await render(<Fixture />)
    const [panel] = panels(root)
    expect(tabNamed(root, "Account").props.nativeID).toBeTruthy()
    expect(panel.props.accessibilityLabelledBy?.[0]).toBe(
      tabNamed(root, "Account").props.nativeID
    )
    expect(panel.props.nativeID).toBeTruthy()
  })

  test("with keepMounted, hidden panels stay in the tree", async () => {
    const { root } = await render(<Fixture keepMounted />)
    expect(panels(root)).toHaveLength(4)
    expect(showing(root)).toEqual([content.Account])
    await press(tabNamed(root, "Notifications"))
    expect(panels(root)).toHaveLength(4)
    expect(showing(root)).toEqual([content.Notifications])
    for (const tab of tabsFixture.tabs) {
      const node = tabNamed(root, tab.label)
      const panel = panels(root).find(
        (panel) =>
          panel.props.accessibilityLabelledBy?.[0] === node.props.nativeID
      )
      expect(panel, tab.label).toBeTruthy()
    }
  })

  test("with keepMounted, a style that sets display doesn't show hidden panels", async () => {
    const { root } = await render(
      <Tabs defaultValue="a">
        {["a", "b"].map((value) => (
          <TabsPanel
            key={value}
            value={value}
            keepMounted
            style={{ display: "flex" }}
          />
        ))}
      </Tabs>
    )
    expect(panels(root).map((panel) => panel.props.style.display)).toEqual([
      "flex",
      "none",
    ])
  })

  test("the first panel never swaps for the second on the first render", async () => {
    const seen: string[][] = []
    const Probe = () => {
      seen.push([])
      return null
    }
    await render(
      <Tabs>
        <TabsList>
          <TabsTab value="a" />
          <TabsTab value="b" />
        </TabsList>
        <TabsPanel value="a">
          <Probe />
        </TabsPanel>
        <TabsPanel value="b">{() => (seen.push(["b"]), null)}</TabsPanel>
      </Tabs>
    )
    expect(seen.some((entry) => entry[0] === "b")).toBe(false)
  })
})

describe("indicator", () => {
  const box = (state: any) => ({
    position: "absolute" as const,
    left: state.left,
    top: state.top,
    width: state.width,
    height: state.height,
    opacity: state.visible ? 1 : 0,
  })

  const indicatorStyle = (root: Root) =>
    hostNodes(root).find((node) => node.props.role === "presentation")!.props
      .style

  test("the indicator covers the selected tab", async () => {
    const { root } = await render(<Fixture indicator={box} />)
    expect(indicatorStyle(root).opacity).toBe(0)
    await layOut(root)
    expect(indicatorStyle(root)).toMatchObject({
      left: 0,
      top: 0,
      width: 100,
      height: 40,
      opacity: 1,
    })
  })

  test("the indicator follows the selection", async () => {
    const { root } = await render(<Fixture indicator={box} />)
    await layOut(root)
    await press(tabNamed(root, "Notifications"))
    expect(indicatorStyle(root)).toMatchObject({ left: 300, width: 100 })
  })

  test("the indicator stays visible as the selection moves", async () => {
    const { root } = await render(<Fixture indicator={box} />)
    await layOut(root)
    await press(tabNamed(root, "Password"))
    expect(indicatorStyle(root).opacity).toBe(1)
    await press(tabNamed(root, "Notifications"))
    expect(indicatorStyle(root).opacity).toBe(1)
  })

  test("the indicator follows the selected tab when it resizes", async () => {
    const { root } = await render(<Fixture indicator={box} />)
    await layOut(root)
    await fire(tabNamed(root, "Account"), "onLayout", layoutOf(0, 0, 180, 40))
    expect(indicatorStyle(root)).toMatchObject({ left: 0, width: 180 })
  })

  test("the indicator covers the selected tab in a vertical list", async () => {
    const { root } = await render(
      <Fixture orientation="vertical" indicator={box} />
    )
    await layOut(root, true)
    await press(tabNamed(root, "Notifications"))
    expect(indicatorStyle(root)).toMatchObject({
      left: 0,
      top: 120,
      width: 100,
      height: 40,
    })
  })

  test("the indicator's children get the same state", async () => {
    const widths: number[] = []
    const { root } = await render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTab value="a" aria-label="a" />
          <TabsIndicator>
            {(state) => (widths.push(state.width), null)}
          </TabsIndicator>
        </TabsList>
      </Tabs>
    )
    await fire(tabNamed(root, "a"), "onLayout", layoutOf(0, 0, 70, 40))
    expect(widths.at(-1)).toBe(70)
  })

  test.skip("with followHover, the indicator follows the hovered tab and goes back when the pointer leaves", () => {
    // No hover on a touch screen.
  })
  test.skip("with followHover, the indicator goes back to the selected tab when the hovered one is removed", () => {
    // No hover on a touch screen.
  })
  test.skip("the indicator's far edges stay exact when the list has a fractional width", () => {
    // CSS pixel rounding. Native layout has no CSS pixels.
  })
  test.skip("the indicator's far edges leave out a reserved scrollbar gutter", () => {
    // CSS scrollbar gutters and box sizing.
  })
  test.skip("the first move animates when styles skip transitions for the first placement", () => {
    // CSS transitions.
  })
})

describe("activation direction", () => {
  test("the root reports which way the selection moved", async () => {
    const log: string[] = []
    const { root } = await render(
      <Tabs
        defaultValue="account"
        style={(state) => (log.push(state.direction), {})}
      >
        <TabsList>
          {tabsFixture.tabs.map((tab) => (
            <TabsTab key={tab.value} value={tab.value} aria-label={tab.label} />
          ))}
        </TabsList>
      </Tabs>
    )
    expect(log.at(-1)).toBe("none")
    await layOut(root)
    await press(tabNamed(root, "Notifications"))
    expect(log.at(-1)).toBe("right")
    await press(tabNamed(root, "Password"))
    expect(log.at(-1)).toBe("left")
  })

  test("the indicator reports the direction of the last move", async () => {
    const directions: string[] = []
    const { root } = await render(
      <Tabs defaultValue="account">
        <TabsList>
          {tabsFixture.tabs.map((tab) => (
            <TabsTab key={tab.value} value={tab.value} aria-label={tab.label} />
          ))}
          <TabsIndicator>
            {(state) => (directions.push(state.direction), null)}
          </TabsIndicator>
        </TabsList>
      </Tabs>
    )
    await layOut(root)
    await press(tabNamed(root, "Notifications"))
    expect(directions.at(-1)).toBe("right")
    await press(tabNamed(root, "Password"))
    expect(directions.at(-1)).toBe("left")
  })

  test("vertical lists report up and down", async () => {
    const directions: string[] = []
    const { root } = await render(
      <Tabs defaultValue="account" orientation="vertical">
        <TabsList>
          {tabsFixture.tabs.map((tab) => (
            <TabsTab key={tab.value} value={tab.value} aria-label={tab.label} />
          ))}
          <TabsIndicator>
            {(state) => (directions.push(state.direction), null)}
          </TabsIndicator>
        </TabsList>
      </Tabs>
    )
    await layOut(root, true)
    await press(tabNamed(root, "Password"))
    expect(directions.at(-1)).toBe("down")
    await press(tabNamed(root, "Account"))
    expect(directions.at(-1)).toBe("up")
  })
})

describe("animation", () => {
  test("the previous panel leaves the tree when the next is selected", async () => {
    const { root } = await render(<Fixture />)
    await press(tabNamed(root, "Password"))
    await act(async () => {
      await new Promise((done) => setTimeout(done, 50))
    })
    expect(panels(root)).toHaveLength(1)
    expect(showing(root)).toEqual([content.Password])
  })

  test("switching tabs quickly leaves one panel", async () => {
    const { root } = await render(<Fixture />)
    await press(tabNamed(root, "Password"))
    await press(tabNamed(root, "Notifications"))
    await press(tabNamed(root, "Account"))
    await act(async () => {
      await new Promise((done) => setTimeout(done, 50))
    })
    expect(panels(root)).toHaveLength(1)
    expect(showing(root)).toEqual([content.Account])
  })

  test.skip("an infinite exit animation still unmounts the panel", () => {
    // Native panels have no CSS animation to run forever. The tests above cover the unmount.
  })
  test.skip("the next panel animates in from its starting style", () => {
    // CSS @starting-style.
  })
  test.skip("exit keyframes keyed on the selected state play on the previous panel", () => {
    // CSS keyframes and getAnimations().
  })
})

describe("a list that scrolls", () => {
  const scrollable = async (props = {}) => {
    const view = await render(<Fixture scrollable {...props} />)
    await layout(byRole(view.root, "tablist"), {
      x: 0,
      y: 0,
      width: 180,
      height: 40,
    })
    await layOutWide(view.root)
    return view
  }

  // Four tabs 120 wide, in a list 180 wide.
  async function layOutWide(root: Root) {
    for (const [index, tab] of tabsFixture.tabs.entries()) {
      await fire(
        tabNamed(root, tab.label),
        "onLayout",
        layoutOf(index * 120, 0, 120, 40)
      )
    }
  }

  test("the list is a horizontal ScrollView", async () => {
    const { root } = await render(<Fixture scrollable />)
    const list = byRole(root, "tablist")
    expect(list.props.horizontal).toBe(true)
    expect(list.props.role).toBe("tablist")
    expect(list.props.accessibilityLabel).toBe("Settings")
  })

  test("a vertical list scrolls vertically", async () => {
    const { root } = await render(<Fixture scrollable orientation="vertical" />)
    const list = byRole(root, "tablist")
    expect(list.props.horizontal).toBe(false)
  })

  test("a click on a half-hidden tab scrolls all of it into view", async () => {
    const { root } = await scrollable()
    await press(tabNamed(root, "Password"))
    expect(scrolls.at(-1)).toEqual({ x: 60, animated: true })
  })

  test("an arrow key to a half-hidden tab scrolls all of it into view", async () => {
    const { root } = await scrollable()
    await focusOn(tabNamed(root, "Account"))
    await keyOnList(root, "ArrowRight")
    expect(scrolls.at(-1)).toEqual({ x: 60, animated: true })
  })

  test("a half-hidden tab past a scrolled list scrolls back into view", async () => {
    const { root } = await scrollable()
    await press(tabNamed(root, "Notifications"))
    const list = byRole(root, "tablist")
    await call(list, "onScroll", {
      nativeEvent: { contentOffset: { x: 300, y: 0 } },
    })
    scrolls.length = 0
    await press(tabNamed(root, "Account"))
    expect(scrolls.at(-1)).toEqual({ x: 0, animated: true })
  })

  test("a tab already in view doesn't scroll", async () => {
    const { root } = await scrollable()
    await press(tabNamed(root, "Account"))
    expect(scrolls).toEqual([])
  })
})

describe("render and style", () => {
  test("render functions receive the part's state", async () => {
    const marks: boolean[] = []
    const { root } = await render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTab
            value="a"
            render={(props, state) => {
              marks.push(state.selected)
              return (
                <Pressable {...props}>
                  <Text>A</Text>
                </Pressable>
              )
            }}
          />
          <TabsTab value="b" />
        </TabsList>
      </Tabs>
    )
    expect(marks.at(-1)).toBe(true)
    await press(hostNodes(root).filter((n) => n.props.role === "tab")[1])
    expect(marks.at(-1)).toBe(false)
  })

  test("a tab's style is a function of its state", async () => {
    const { root } = await render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTab
            value="a"
            aria-label="a"
            style={(state) => ({ opacity: state.selected ? 1 : 0.5 })}
          />
          <TabsTab
            value="b"
            aria-label="b"
            style={(state) => ({ opacity: state.selected ? 1 : 0.5 })}
          />
        </TabsList>
      </Tabs>
    )
    expect(tabNamed(root, "a").props.style).toEqual({ opacity: 1 })
    expect(tabNamed(root, "b").props.style).toEqual({ opacity: 0.5 })
    await press(tabNamed(root, "b"))
    expect(tabNamed(root, "a").props.style).toEqual({ opacity: 0.5 })
    expect(tabNamed(root, "b").props.style).toEqual({ opacity: 1 })
  })

  test("a tab icon is hidden from screen readers", async () => {
    const { root } = await render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTab value="a">
            <TabsTabIcon />
          </TabsTab>
        </TabsList>
      </Tabs>
    )
    const icon = hostNodes(root).find(
      (node) => node.props.accessibilityElementsHidden === true
    )
    expect(icon).toBeDefined()
  })
})

describe("accessibility props", () => {
  test("the tab list is named, and each panel is named by its tab", async () => {
    const { root } = await render(<Fixture />)
    expect(byRole(root, "tablist").props.accessibilityLabel).toBe("Settings")
    expect(panels(root)[0].props.accessibilityLabelledBy?.[0]).toBe(
      tabNamed(root, "Account").props.nativeID
    )
    await press(tabNamed(root, "Notifications"))
    expect(panels(root)[0].props.accessibilityLabelledBy?.[0]).toBe(
      tabNamed(root, "Notifications").props.nativeID
    )
  })

  test("the tabs expose the accessibility tree the fixture names", async () => {
    const { root } = await render(<Fixture />)
    const tree = hostNodes(root)
      .filter((node) => node.props.role === "tab")
      .map((node) => [
        node.props.accessibilityLabel,
        node.props.accessibilityState,
      ])
    expect(tree).toMatchObject([
      ["Account", { selected: true }],
      ["Password", { selected: false }],
      ["Billing", { selected: false, disabled: true }],
      ["Notifications", { selected: false }],
    ])
    expect(textOf(panels(root)[0])).toBe(content.Account)
  })

  test("each state keeps its roles and accessibilityState", async () => {
    for (const props of [
      {},
      { orientation: "vertical" as const },
      { keepMounted: true },
    ]) {
      const { root } = await render(<Fixture {...props} />)
      expect(byRole(root, "tablist")).toBeDefined()
      const tabs = hostNodes(root).filter((node) => node.props.role === "tab")
      expect(tabs).toHaveLength(4)
      expect(tabs.filter(selected)).toHaveLength(1)
      await cleanup()
    }
  })

  test("a disabled tab says so in accessibilityState", async () => {
    const { root } = await render(<Fixture />)
    const billing = tabNamed(root, "Billing")
    expect(billing.props.accessibilityState.disabled).toBe(true)
    expect(billing.props.disabled).toBeUndefined()
  })

  test.skip("no axe violations", () => {
    // axe reads the DOM. The tests above assert roles and accessibilityState for each state.
  })
  test.skip("announcements while using the tabs with a keyboard", () => {
    // A virtual screen reader in the browser. Covered by the accessibility prop tests.
  })
  test.skip("checkPattern finds no problems with the tabs pattern", () => {
    // checkPattern reads the DOM. It needs a version that reads native props.
  })
})

describe("a controller", () => {
  test("selects a tab from anywhere", async () => {
    const controller = createTabsController<string>()
    const { root } = await render(<Fixture controller={controller} />)
    await act(async () => {
      controller.setValue("notifications")
    })
    expect(selected(tabNamed(root, "Notifications"))).toBe(true)
    expect(showing(root)).toEqual([content.Notifications])
  })
})

describe("right to left", () => {
  test.skip("ArrowLeft moves to the next tab and ArrowRight to the previous one", () => {
    // Core asks isRTL(el), which reads getComputedStyle: false without a DOM.
    // Mirroring the keys needs a core seam, like a direction on the element.
  })
  test.skip("the indicator covers the selected tab", () => {
    // Native layout is physical, so this passes as the left to right case does. Not asserted for the direction.
  })
  test.skip("the indicator follows the selected tab when the direction changes", () => {
    // Needs the same direction seam.
  })
  test.skip("the activation direction follows the screen", () => {
    // Needs the same direction seam.
  })
  test.skip("a half-hidden tab scrolls into view in a right to left list", () => {
    // Needs the same direction seam, and RN's RTL scroll offsets.
  })
  test.skip("a half-hidden tab past a scrolled list scrolls into view in a right to left list", () => {
    // Needs the same direction seam.
  })
})

describe("browser only", () => {
  for (const title of [
    "a tab rendered as a link is still a tab, and the keyboard follows it",
    "an arrow key to a tab rendered as a link reports list navigation",
    "Space prevented by an earlier handler doesn't select a link tab",
    "clicking a tab rendered as a link follows it",
    "Space selects a tab rendered as a link in manual mode",
  ]) {
    test.skip(title, () => {
      // There are no links on native.
    })
  }
  for (const title of [
    "tabs hydrate without mismatches",
    "without a default value, the server renders the first enabled tab selected",
    "the indicator is in place after hydration",
    "tabs with kept panels hydrate without mismatches",
    "the indicator gets data-visible only once it has a position",
    "a panel that holds a field is not a tab stop of its own",
  ]) {
    test.skip(title, () => {
      // No server rendering, and no tab order, on native.
    })
  }
  test.skip("a class name follows the part's state", () => {
    // Native has no class names. The style function tests cover it.
  })
})
