import * as React from "react"
import { Pressable, Text } from "react-native"
import { afterEach, expect, test } from "vitest"
import {
  Meter,
  MeterIndicator,
  MeterLabel,
  MeterTrack,
  MeterValue,
} from "../src/meter"
import { cleanup, hostNodes, press, render, textOf } from "./helpers"

afterEach(cleanup)

function Fixture({ seen }: { seen: Record<string, number | null> }) {
  const [storage, setStorage] = React.useState(60)
  return (
    <>
      <Meter value={storage}>
        <MeterLabel>Storage</MeterLabel>
        <MeterTrack>
          <MeterIndicator
            style={(state) => ((seen.storage = state.percent), undefined)}
          />
        </MeterTrack>
        <MeterValue />
      </Meter>
      <Meter
        value={750}
        max={1000}
        getValueLabel={(value) => `${value} of 1000 requests`}
      >
        <MeterLabel>Requests</MeterLabel>
        <MeterValue />
      </Meter>
      <Meter value={128} max={512} format={{ style: "unit", unit: "gigabyte" }}>
        <MeterLabel>Disk</MeterLabel>
        <MeterValue />
      </Meter>
      <Meter value={3} min={1} max={5}>
        <MeterLabel>Score</MeterLabel>
        <MeterTrack>
          <MeterIndicator
            style={(state) => ((seen.score = state.percent), undefined)}
          />
        </MeterTrack>
        <MeterValue />
      </Meter>
      <Pressable
        role="button"
        accessibilityLabel="Fill"
        onPress={() => setStorage((value) => value + 20)}
      >
        <Text>Fill</Text>
      </Pressable>
      <Pressable
        role="button"
        accessibilityLabel="Reset"
        onPress={() => setStorage(60)}
      >
        <Text>Reset</Text>
      </Pressable>
    </>
  )
}

type Root = Parameters<typeof hostNodes>[0]

const meters = (root: Root) =>
  hostNodes(root).filter((node) => node.props.role === "meter")

const button = (root: Root, name: string) =>
  press(hostNodes(root).find((node) => node.props.accessibilityLabel === name)!)

test("a meter is named by its label and reads its value", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  const storage = meters(root)[0].props
  expect(storage.accessibilityValue).toEqual({
    now: "60",
    min: "0",
    max: "100",
    text: "60%",
  })
  const label = hostNodes(root).find(
    (node) => node.props.nativeID === storage.accessibilityLabelledBy[0]
  )!
  expect(label.props.children).toBe("Storage")
})

test("the value part shows the formatted value", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(textOf(meters(root)[0])).toContain("60%")
})

test("the indicator is as wide as the value", async () => {
  const seen: Record<string, number | null> = {}
  await render(<Fixture seen={seen} />)
  expect(seen.storage).toBe(60)
})

test("a new value updates the meter", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  await button(root, "Fill")
  expect(meters(root)[0].props.accessibilityValue.now).toBe("80")
  expect(textOf(meters(root)[0])).toContain("80%")
  await button(root, "Reset")
  expect(meters(root)[0].props.accessibilityValue.now).toBe("60")
})

test("min and max set where the value sits", async () => {
  const seen: Record<string, number | null> = {}
  const { root } = await render(<Fixture seen={seen} />)
  const score = meters(root)[3]
  expect(score.props.accessibilityValue).toMatchObject({
    min: "1",
    max: "5",
    now: "3",
  })
  expect(textOf(score)).toContain("50%")
  expect(seen.score).toBe(50)
})

test("a unit format reads the value itself", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(meters(root)[2].props.accessibilityValue.text).toMatch(/^128\sGB$/)
  expect(textOf(meters(root)[2])).toMatch(/128\sGB$/)
})

test("a value label replaces the formatted value for screen readers", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(meters(root)[1].props.accessibilityValue.text).toBe(
    "750 of 1000 requests"
  )
  expect(textOf(meters(root)[1])).toContain("75%")
})

test("a value above the maximum reads as the maximum and fills the track", async () => {
  const seen: Record<string, number | null> = {}
  const { root } = await render(<Fixture seen={seen} />)
  for (let step = 0; step < 3; step++) {
    await button(root, "Fill")
  }
  expect(meters(root)[0].props.accessibilityValue.now).toBe("100")
  expect(textOf(meters(root)[0])).toContain("100%")
  expect(seen.storage).toBe(100)
})

test("render functions receive the meter's state", async () => {
  const { root } = await render(
    <Meter value={40}>
      {(state) => <Text>{`${state.percent}% used`}</Text>}
    </Meter>
  )
  expect(textOf(meters(root)[0])).toBe("40% used")
})

test.skip("a meter rendered as a section keeps its role and value", () => {
  // There are no elements to swap, and `render` is covered by the state test.
})

test.skip("the indicator starts at the right edge of the track", () => {
  // Right to left layout is the platform's, so there is no `dir` to set.
})

test.skip("the meter exposes where its value sits as a CSS variable", () => {
  // No CSS variables on native. `percent` in the state is the way to read it.
})

test.skip("no axe violations at rest", () => {
  // axe reads the DOM.
})

test.skip("no axe violations with a value past the maximum", () => {
  // axe reads the DOM.
})

test.skip("meters hydrate without mismatches, and stay named", () => {
  // There is no server render.
})
