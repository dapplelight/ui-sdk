import { afterEach, expect, test } from "vitest"
import { Checkbox } from "../src/checkbox"
import { Label } from "../src/label"
import { RadioGroup, Radio } from "../src/radio"
import { cleanup, fire, hostNodes, press, render } from "./helpers"

afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const checked = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "checkbox")!.props
    .accessibilityState.checked

const group = (root: Root) =>
  hostNodes(root).find((node) => node.props.role === "radiogroup")!

test("a label around a checkbox names it, and a press toggles it", async () => {
  const { root } = await render(
    <Checkbox>
      <Label testID="terms">I accept the terms</Label>
    </Checkbox>
  )
  expect(checked(root)).toBe(false)
  await fire(
    hostNodes(root).find((node) => node.props.testID === "terms")!,
    "onPress"
  )
  expect(checked(root)).toBe(true)
  await press(hostNodes(root).find((node) => node.props.role === "checkbox")!)
  expect(checked(root)).toBe(false)
})

test("a press on the label of a disabled group moves no focus", async () => {
  const { root } = await render(
    <Checkbox disabled>
      <Label testID="terms">I accept the terms</Label>
    </Checkbox>
  )
  await fire(
    hostNodes(root).find((node) => node.props.testID === "terms")!,
    "onPress"
  )
  expect(checked(root)).toBe(false)
})

test("a label names a radio group through its id", async () => {
  const { root } = await render(
    <>
      <Label id="plan">Plan</Label>
      <RadioGroup aria-labelledby="plan">
        <Radio value="free" />
      </RadioGroup>
    </>
  )
  expect(group(root).props.accessibilityLabelledBy).toEqual(["plan"])
  expect(hostNodes(root).some((node) => node.props.nativeID === "plan")).toBe(
    true
  )
})

test("a label names a control that renders after it", async () => {
  const { root, update } = await render(<Label id="quantity">Quantity</Label>)
  await update(
    <>
      <Label id="quantity">Quantity</Label>
      <RadioGroup aria-labelledby="quantity" />
    </>
  )
  expect(group(root).props.accessibilityLabelledBy).toEqual(["quantity"])
})

test("a control its author names keeps that name", async () => {
  const { root } = await render(
    <>
      <Label id="delivery">Delivery</Label>
      <RadioGroup aria-label="Shipping" />
    </>
  )
  expect(group(root).props.accessibilityLabel).toBe("Shipping")
})

test("a View prop like testID reaches the host", async () => {
  const { root } = await render(<Label testID="name">Name</Label>)
  expect(hostNodes(root).some((node) => node.props.testID === "name")).toBe(
    true
  )
})

for (const name of [
  "a label names a native input, and a press focuses it",
  "a label for a slider names its thumb, and a press focuses it",
  "a double click on a label doesn't select its text",
  "labels hydrate without mismatches, and name their controls",
]) {
  test.skip(name, () => {
    // Native has no `for` and no focus-on-press: a label wraps its control, or the app lists its id in `aria-labelledby`. A double click and server rendering don't exist.
  })
}
