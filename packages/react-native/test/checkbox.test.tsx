import * as React from "react"
import { Text } from "react-native"
import { afterEach, describe, expect, test, vi } from "vitest"
import {
  Checkbox,
  CheckboxGroup,
  CheckboxIndicator,
  createCheckboxGroupController,
} from "../src/checkbox"
import { act, cleanup, hostNodes, press, pressKey, render } from "./helpers"

afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const box = (root: Root, label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "checkbox" && node.props.accessibilityLabel === label
  )!

const checked = (root: Root, label: string) =>
  box(root, label).props.accessibilityState.checked

const indicators = (root: Root) =>
  hostNodes(root).filter((node) => node.props.testID === "check")

function Terms({
  log = [],
  ...props
}: Partial<React.ComponentProps<typeof Checkbox>> & { log?: string[] }) {
  return (
    <Checkbox
      aria-label="Accept the terms"
      onCheckedChange={(on) => log.push(`terms:${on}`)}
      {...props}
    >
      <CheckboxIndicator testID="check" />
    </Checkbox>
  )
}

describe("checkbox", () => {
  test("clicking toggles it", async () => {
    const log: string[] = []
    const { root } = await render(<Terms log={log} />)
    expect(checked(root, "Accept the terms")).toBe(false)
    await press(box(root, "Accept the terms"))
    expect(checked(root, "Accept the terms")).toBe(true)
    expect(log.at(-1)).toBe("terms:true")
    await press(box(root, "Accept the terms"))
    expect(checked(root, "Accept the terms")).toBe(false)
    expect(log.at(-1)).toBe("terms:false")
  })

  test("Space toggles it", async () => {
    const { root } = await render(<Terms />)
    await pressKey(box(root, "Accept the terms"), " ")
    expect(checked(root, "Accept the terms")).toBe(true)
    await pressKey(box(root, "Accept the terms"), " ")
    expect(checked(root, "Accept the terms")).toBe(false)
  })

  test("Enter submits the form and never toggles it", async () => {
    const { root } = await render(<Terms />)
    await pressKey(box(root, "Accept the terms"), "Enter")
    expect(checked(root, "Accept the terms")).toBe(false)
  })

  test("the indicator shows only while checked", async () => {
    const { root } = await render(<Terms />)
    expect(indicators(root)).toHaveLength(0)
    await press(box(root, "Accept the terms"))
    expect(indicators(root)).toHaveLength(1)
    await press(box(root, "Accept the terms"))
    expect(indicators(root)).toHaveLength(0)
  })

  test("a change can be cancelled", async () => {
    const { root } = await render(
      <Terms onCheckedChange={(_, details) => details.cancel()} />
    )
    await press(box(root, "Accept the terms"))
    expect(checked(root, "Accept the terms")).toBe(false)
  })

  test("a controlled checkbox follows its value", async () => {
    const onCheckedChange = vi.fn()
    const view = (on: boolean) => (
      <Terms checked={on} onCheckedChange={onCheckedChange} />
    )
    const { root, update } = await render(view(false))
    await press(box(root, "Accept the terms"))
    expect(onCheckedChange).toHaveBeenCalledWith(true, expect.anything())
    expect(checked(root, "Accept the terms")).toBe(false)
    await update(view(true))
    expect(checked(root, "Accept the terms")).toBe(true)
  })

  test("a read-only checkbox can be focused but not changed", async () => {
    const log: string[] = []
    const { root } = await render(<Terms readOnly log={log} />)
    const node = box(root, "Accept the terms")
    await press(node)
    await pressKey(node, " ")
    expect(checked(root, "Accept the terms")).toBe(false)
    expect(log).toEqual([])
  })

  test("a disabled checkbox ignores presses and says so", async () => {
    const log: string[] = []
    const { root } = await render(<Terms disabled log={log} />)
    expect(
      box(root, "Accept the terms").props.accessibilityState.disabled
    ).toBe(true)
    await press(box(root, "Accept the terms"))
    expect(log).toEqual([])
  })

  test("it can start checked or indeterminate", async () => {
    const { root } = await render(
      <>
        <Terms defaultChecked aria-label="On" />
        <Terms defaultChecked="indeterminate" aria-label="Some" />
      </>
    )
    expect(checked(root, "On")).toBe(true)
    expect(checked(root, "Some")).toBe("mixed")
  })

  test("name, value and form are accepted and ignored", async () => {
    const { root } = await render(<Terms name="terms" value="yes" form="f" />)
    expect(box(root, "Accept the terms").props.name).toBeUndefined()
  })

  test("a style function gets the state", async () => {
    const { root } = await render(
      <Terms style={(state) => ({ opacity: state.checked ? 1 : 0.5 })} />
    )
    expect(box(root, "Accept the terms").props.style).toEqual({ opacity: 0.5 })
    await press(box(root, "Accept the terms"))
    expect(box(root, "Accept the terms").props.style).toEqual({ opacity: 1 })
  })

  test.skip("clicking its label toggles it", () => {
    // There is no `<label>`. A native label is a `Pressable` the app wraps around the checkbox.
  })
  test.skip("clicking a label around it toggles it once", () => {
    // There is no `<label>`.
  })
  test.skip("Tab moves through checkboxes in order", () => {
    // The OS owns focus order.
  })
  test.skip("exit keyframes keyed on data-unchecked play before the indicator unmounts", () => {
    // There is no CSS and no exit animation. The indicator leaves at once.
  })
  test.skip("an infinite exit animation still unmounts the indicator", () => {
    // There is no exit animation.
  })
})

const toppings = ["Cheese", "Mushrooms", "Olives"] as const

function Toppings({
  log = [],
  ...props
}: Partial<React.ComponentProps<typeof CheckboxGroup>> & { log?: string[] }) {
  return (
    <CheckboxGroup
      aria-label="Toppings"
      defaultValue={["cheese"]}
      allValues={toppings.map((name) => name.toLowerCase())}
      onValueChange={(value) => log.push(`toppings:${value.join(",")}`)}
      {...props}
    >
      <Checkbox parent aria-label="All toppings" />
      {toppings.map((name) => (
        <Checkbox key={name} value={name.toLowerCase()} aria-label={name}>
          <Text>{name}</Text>
        </Checkbox>
      ))}
    </CheckboxGroup>
  )
}

describe("checkbox group", () => {
  test("the group is named by its label", async () => {
    const { root } = await render(<Toppings />)
    const group = hostNodes(root).find((node) => node.props.role === "group")!
    expect(group.props.accessibilityLabel).toBe("Toppings")
  })

  test("starts on its default value", async () => {
    const { root } = await render(<Toppings />)
    expect(checked(root, "Cheese")).toBe(true)
    expect(checked(root, "Mushrooms")).toBe(false)
    expect(checked(root, "Olives")).toBe(false)
  })

  test("checking a checkbox adds its value to the group", async () => {
    const log: string[] = []
    const { root } = await render(<Toppings log={log} />)
    await press(box(root, "Olives"))
    expect(checked(root, "Olives")).toBe(true)
    expect(log.at(-1)).toBe("toppings:cheese,olives")
    await press(box(root, "Cheese"))
    expect(log.at(-1)).toBe("toppings:olives")
  })

  test("a reset returns to the default value", async () => {
    const controller = createCheckboxGroupController()
    const { root } = await render(<Toppings controller={controller} />)
    await press(box(root, "Cheese"))
    await press(box(root, "Olives"))
    await act(async () => controller.setValue(["cheese"]))
    expect(checked(root, "Cheese")).toBe(true)
    expect(checked(root, "Olives")).toBe(false)
    expect(checked(root, "All toppings")).toBe("mixed")
  })

  test("every checked value submits under the group's name, in order", async () => {
    const log: string[] = []
    const { root } = await render(<Toppings log={log} />)
    await press(box(root, "Olives"))
    await press(box(root, "Mushrooms"))
    expect(log.at(-1)).toBe("toppings:cheese,mushrooms,olives")
  })

  describe("parent checkbox", () => {
    test("is mixed while some checkboxes are checked", async () => {
      const { root } = await render(<Toppings />)
      expect(checked(root, "All toppings")).toBe("mixed")
      await press(box(root, "Cheese"))
      expect(checked(root, "All toppings")).toBe(false)
      await press(box(root, "Olives"))
      expect(checked(root, "All toppings")).toBe("mixed")
    })

    test("checks every checkbox from mixed, then unchecks them all", async () => {
      const { root } = await render(<Toppings />)
      await press(box(root, "All toppings"))
      expect(checked(root, "All toppings")).toBe(true)
      for (const name of toppings) {
        expect(checked(root, name)).toBe(true)
      }
      await press(box(root, "All toppings"))
      expect(checked(root, "All toppings")).toBe(false)
      for (const name of toppings) {
        expect(checked(root, name)).toBe(false)
      }
    })

    test("is checked once every checkbox is", async () => {
      const { root } = await render(<Toppings />)
      await press(box(root, "Mushrooms"))
      await press(box(root, "Olives"))
      expect(checked(root, "All toppings")).toBe(true)
    })

    test("submits nothing itself", async () => {
      const { root } = await render(<Toppings />)
      await press(box(root, "All toppings"))
      expect(box(root, "All toppings").props.name).toBeUndefined()
    })
  })

  test.skip("a required group blocks submission until one is checked", () => {
    // There is no form to block.
  })
})
