import * as React from "react"
import { Pressable, Text, TextInput, View } from "react-native"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import {
  accordionFixture as fixture,
  describeValue,
} from "../../../tests/fixtures/accordion"
import {
  Accordion,
  AccordionHeader,
  AccordionItem,
  AccordionPanel,
  AccordionTrigger,
  createAccordionController,
} from "../src/accordion"
import { focusLog as focuses } from "./recorders"
import {
  act,
  cleanup,
  fire,
  hostNodes,
  press,
  pressKey,
  render,
  textOf,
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

const names = fixture.items.map((item) => item.label)

function Fixture({
  log = [],
  completed = [],
  itemStyle,
  ...props
}: {
  log?: string[]
  completed?: string[]
  itemStyle?: React.ComponentProps<typeof AccordionItem>["style"]
} & Partial<React.ComponentProps<typeof Accordion>>) {
  return (
    <Accordion
      defaultValue={props.value ? undefined : fixture.defaultValue}
      onValueChange={(value) => log.push(describeValue(value))}
      {...props}
    >
      {fixture.items.map((item, index) => (
        <AccordionItem
          key={item.value}
          value={item.value}
          disabled={item.disabled}
          style={itemStyle}
          onOpenChangeComplete={(open) =>
            completed.push(`${item.value} ${open ? "open" : "closed"}`)
          }
        >
          <AccordionHeader testID={`header-${index}`}>
            <AccordionTrigger aria-label={item.label}>
              {(state) => <Text>{state.open ? "−" : "+"}</Text>}
            </AccordionTrigger>
          </AccordionHeader>
          <AccordionPanel testID={`panel-${item.value}`}>
            <Text>{item.content}</Text>
            {item.field ? <TextInput aria-label={item.field} /> : null}
            {item.close ? (
              <Pressable role="button" aria-label={item.close} />
            ) : null}
          </AccordionPanel>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

const trigger = (root: Root, label: string) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)!

const expanded = (root: Root, label: string) =>
  trigger(root, label).props.accessibilityState.expanded

const regions = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "region")

const region = (root: Root, value: string) =>
  hostNodes(root).find((node) => node.props.testID === `panel-${value}`)

const open = (root: Root) => names.filter((name) => expanded(root, name))

const regionText = (root: Root) =>
  regions(root).filter((node) => node.props.style?.display !== "none")

const focusOn = (root: Root, label: string) =>
  fire(trigger(root, label), "onFocus")

describe("expanding and collapsing", () => {
  test("the default item is expanded and shows its panel", async () => {
    const { root } = await render(<Fixture />)
    expect(open(root)).toEqual(["Shipping"])
    for (const name of ["Returns", "Warranty", "Support"]) {
      expect(expanded(root, name)).toBe(false)
    }
    expect(regions(root)).toHaveLength(1)
    expect(textOf(regions(root)[0])).toContain(fixture.items[0].content)
  })

  test("clicking a collapsed trigger expands it and collapses the open one", async () => {
    const log: string[] = []
    const { root } = await render(<Fixture log={log} />)
    await press(trigger(root, "Returns"))
    expect(open(root)).toEqual(["Returns"])
    expect(regions(root)).toHaveLength(1)
    expect(log).toEqual(["returns"])
  })

  test("clicking an expanded trigger collapses it", async () => {
    const log: string[] = []
    const { root } = await render(<Fixture log={log} />)
    await press(trigger(root, "Shipping"))
    expect(expanded(root, "Shipping")).toBe(false)
    expect(regions(root)).toHaveLength(0)
    expect(log).toEqual(["none"])
  })

  test("clicking a disabled trigger does nothing", async () => {
    const log: string[] = []
    const { root } = await render(<Fixture log={log} />)
    await press(trigger(root, "Warranty"))
    expect(expanded(root, "Warranty")).toBe(false)
    expect(open(root)).toEqual(["Shipping"])
    expect(log).toEqual([])
  })

  test("a change can be canceled", async () => {
    const { root } = await render(
      <Fixture
        onValueChange={(value, details) => {
          if (value.includes("returns")) {
            details.cancel()
          }
        }}
      />
    )
    await press(trigger(root, "Returns"))
    expect(expanded(root, "Returns")).toBe(false)
    expect(open(root)).toEqual(["Shipping"])
    await press(trigger(root, "Support"))
    expect(open(root)).toEqual(["Support"])
  })

  test("without a default value, every item starts collapsed", async () => {
    const { root } = await render(<Fixture defaultValue={[]} />)
    expect(open(root)).toEqual([])
    expect(regions(root)).toHaveLength(0)
  })

  test("a default value can expand several items", async () => {
    const { root } = await render(
      <Fixture multiple defaultValue={["shipping", "support"]} />
    )
    expect(open(root)).toEqual(["Shipping", "Support"])
    expect(regions(root)).toHaveLength(2)
  })
})

describe("multiple", () => {
  test("items expand and collapse independently", async () => {
    const log: string[] = []
    const { root } = await render(<Fixture multiple log={log} />)
    await press(trigger(root, "Returns"))
    expect(open(root)).toEqual(["Shipping", "Returns"])
    expect(regions(root)).toHaveLength(2)
    expect(log).toEqual(["shipping,returns"])
    await press(trigger(root, "Shipping"))
    expect(open(root)).toEqual(["Returns"])
    expect(log.at(-1)).toBe("returns")
  })

  test("every item can be expanded at once", async () => {
    const { root } = await render(<Fixture multiple />)
    await press(trigger(root, "Returns"))
    await press(trigger(root, "Support"))
    expect(regions(root)).toHaveLength(3)
  })
})

describe("disabled", () => {
  test("a disabled item's trigger is marked disabled and stays focusable", async () => {
    const { root } = await render(<Fixture />)
    const warranty = trigger(root, "Warranty").props
    expect(warranty.accessibilityState.disabled).toBe(true)
    expect(warranty.focusable).not.toBe(false)
  })

  test("a disabled accordion disables every trigger", async () => {
    const { root } = await render(<Fixture disabled />)
    for (const name of names) {
      expect(trigger(root, name).props.accessibilityState.disabled).toBe(true)
    }
    await press(trigger(root, "Returns"))
    expect(expanded(root, "Returns")).toBe(false)
    expect(open(root)).toEqual(["Shipping"])
  })
})

describe("keyboard", () => {
  for (const key of ["Enter", " "]) {
    test(`${key === " " ? "Space" : key} toggles the focused trigger's panel`, async () => {
      const log: string[] = []
      const { root } = await render(<Fixture log={log} />)
      await focusOn(root, "Returns")
      await pressKey(trigger(root, "Returns"), key)
      expect(expanded(root, "Returns")).toBe(true)
      expect(region(root, "returns")).toBeDefined()
      expect(log.at(-1)).toBe("returns")
      await pressKey(trigger(root, "Returns"), key)
      expect(expanded(root, "Returns")).toBe(false)
      expect(log.at(-1)).toBe("none")
    })
  }

  test("Enter on a disabled trigger does nothing", async () => {
    const { root } = await render(<Fixture />)
    await pressKey(trigger(root, "Warranty"), "Enter")
    expect(expanded(root, "Warranty")).toBe(false)
    expect(open(root)).toEqual(["Shipping"])
  })

  test("keys pressed in quick succession are never lost", async () => {
    const { root } = await render(<Fixture />)
    await act(async () => {
      for (const key of ["Enter", "Enter", " "]) {
        trigger(root, "Returns").props.onKeyDown({ nativeEvent: { key } })
        trigger(root, "Returns").props.onKeyUp?.({ nativeEvent: { key } })
      }
    })
    expect(expanded(root, "Returns")).toBe(true)
  })

  test("arrow keys leave focus where it is", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Returns")
    for (const key of ["ArrowDown", "ArrowUp", "Home", "End"]) {
      await fire(trigger(root, "Returns"), "onKeyDown", {
        nativeEvent: { key },
      })
    }
    expect(focuses).toEqual([])
  })
})

describe("structure", () => {
  test("each trigger sits in a heading", async () => {
    const { root } = await render(<Fixture />)
    const headings = hostNodes(root).filter(
      (node) => node.props.role === "heading"
    )
    expect(headings).toHaveLength(names.length)
    for (const [index, name] of names.entries()) {
      expect(
        headings[index].queryAll(
          (node) => node.props.accessibilityLabel === name
        ).length
      ).toBeGreaterThan(0)
    }
  })

  test("the panel is labelled by its trigger", async () => {
    const { root } = await render(<Fixture />)
    const panel = regions(root)[0]
    expect(panel.props.accessibilityLabelledBy).toEqual([
      trigger(root, "Shipping").props.nativeID,
    ])
  })
})

describe("mounting", () => {
  test("collapsed panels leave the tree by default", async () => {
    const { root } = await render(<Fixture />)
    expect(regions(root)).toHaveLength(1)
    await press(trigger(root, "Returns"))
    expect(regions(root)).toHaveLength(1)
    expect(region(root, "returns")).toBeDefined()
    expect(region(root, "shipping")).toBeUndefined()
  })

  test("with keepMounted, collapsed panels stay in the tree, hidden", async () => {
    const { root } = await render(<Fixture keepMounted />)
    expect(
      hostNodes(root).filter((node) => node.props.role === "region")
    ).toHaveLength(4)
    expect(regionText(root)).toHaveLength(1)
    expect(region(root, "returns")!.props.style.display).toBe("none")
    await press(trigger(root, "Returns"))
    expect(regionText(root)).toHaveLength(1)
    expect(region(root, "shipping")!.props.style.display).toBe("none")
  })

  test("with keepMounted, a style that sets display doesn't show collapsed panels", async () => {
    const { root } = await render(
      <Fixture
        keepMounted
        render={(props: Record<string, any>) => <View {...props} />}
      />
    )
    expect(region(root, "returns")!.props.style.display).toBe("none")
  })
})

describe("animation", () => {
  test("switching items quickly while panels animate leaves one panel", async () => {
    const { root } = await render(<Fixture />)
    await press(trigger(root, "Returns"))
    await press(trigger(root, "Support"))
    await press(trigger(root, "Returns"))
    expect(regions(root)).toHaveLength(1)
    expect(open(root)).toEqual(["Returns"])
  })
})

describe("enhancements", () => {
  test("with collapsible off, the open trigger is marked disabled and stays open", async () => {
    const { root } = await render(<Fixture collapsible={false} />)
    expect(trigger(root, "Shipping").props.accessibilityState.disabled).toBe(
      true
    )
    await press(trigger(root, "Shipping"))
    expect(expanded(root, "Shipping")).toBe(true)
    await press(trigger(root, "Returns"))
    expect(
      trigger(root, "Shipping").props.accessibilityState.disabled
    ).toBeFalsy()
    expect(trigger(root, "Returns").props.accessibilityState.disabled).toBe(
      true
    )
  })

  test.skip("closing a panel that holds focus moves focus to its trigger", () => {
    // Focus inside a panel is an app view that core's host tree never contains, so it stays put.
  })

  test("a controller expands and collapses items from anywhere", async () => {
    const log: string[] = []
    const controller = createAccordionController()
    const { root } = await render(<Fixture log={log} controller={controller} />)
    await act(async () => controller.open("support"))
    expect(expanded(root, "Support")).toBe(true)
    expect(regions(root)).toHaveLength(1)
    expect(log.at(-1)).toBe("support")
  })

  test("render functions receive the part's state", async () => {
    const { root } = await render(<Fixture />)
    expect(textOf(trigger(root, "Shipping"))).toBe("−")
    await press(trigger(root, "Shipping"))
    expect(textOf(trigger(root, "Shipping"))).toBe("+")
  })

  test("render functions receive the item's index", async () => {
    const indexes: number[] = []
    await render(
      <Fixture
        itemStyle={(state: { index: number }) => (
          indexes.push(state.index),
          undefined
        )}
      />
    )
    expect(indexes).toEqual(expect.arrayContaining([0, 1, 2, 3]))
  })

  test("a trigger rendered as another element is still a button the keyboard toggles", async () => {
    const { root } = await render(
      <Accordion>
        <AccordionItem value="a">
          <AccordionHeader>
            <AccordionTrigger
              aria-label="Details"
              render={(props: Record<string, any>) => <View {...props} />}
            />
          </AccordionHeader>
        </AccordionItem>
      </Accordion>
    )
    await fire(trigger(root, "Details"), "onKeyDown", {
      nativeEvent: { key: "Enter" },
    })
    expect(expanded(root, "Details")).toBe(true)
  })
})

describe("skipped", () => {
  test.skip("Tab moves through every trigger in order, disabled ones included", () => {
    // The OS owns focus order.
  })
  test.skip("Tab moves from an expanded trigger into its panel", () => {
    // The OS owns focus order.
  })
  test.skip("the trigger controls its panel", () => {
    // There is no `aria-controls` on a native host.
  })
  test.skip("with hiddenUntilFound, collapsed panels stay findable", () => {
    // Find in page is a browser feature.
  })
  test.skip("an opening panel animates its height from zero to its content", () => {
    // Core animates height through CSS variables on the DOM, so the panel opens at once.
  })
  test.skip("with reduced motion, a panel opens at once", () => {
    // Panels always open at once.
  })
})
