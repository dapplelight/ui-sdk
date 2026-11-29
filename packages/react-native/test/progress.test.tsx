import * as React from "react"
import { Pressable, Text } from "react-native"
import { afterEach, expect, test } from "vitest"
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from "../src/progress"
import { cleanup, hostNodes, press, render, textOf } from "./helpers"

afterEach(cleanup)

type Seen = { percent: number | null; status: string }

function Fixture({ seen }: { seen: Record<string, Seen> }) {
  const [upload, setUpload] = React.useState(40)
  const record = (name: string) => (state: Seen) => (
    (seen[name] = { percent: state.percent, status: state.status }),
    undefined
  )
  return (
    <>
      <Progress value={upload} style={record("upload")}>
        <ProgressLabel>Uploading</ProgressLabel>
        <ProgressTrack style={record("track")}>
          <ProgressIndicator style={record("indicator")} />
        </ProgressTrack>
        <ProgressValue />
      </Progress>
      <Progress value={null}>
        <ProgressLabel>Loading</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress
        value={3}
        max={12}
        format={{ style: "percent" }}
        getValueLabel={(value) => `${value} of 12 files`}
      >
        <ProgressLabel>Files</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Progress
        value={128}
        max={512}
        format={{ style: "unit", unit: "gigabyte" }}
      >
        <ProgressLabel>Disk</ProgressLabel>
        <ProgressValue />
      </Progress>
      <Pressable
        role="button"
        accessibilityLabel="Advance"
        onPress={() => setUpload((value) => value + 20)}
      >
        <Text>Advance</Text>
      </Pressable>
    </>
  )
}

const bars = (root: Parameters<typeof hostNodes>[0]) =>
  hostNodes(root).filter((node) => node.props.role === "progressbar")

const bar = (root: Parameters<typeof hostNodes>[0], index: number) =>
  bars(root)[index]

const advance = (root: Parameters<typeof hostNodes>[0]) =>
  press(
    hostNodes(root).find((node) => node.props.accessibilityLabel === "Advance")!
  )

const texts = textOf

test("a progress bar is named by its label and reads its value", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  const upload = bar(root, 0).props
  expect(upload.accessibilityValue?.now).toBe("40")
  expect(upload.accessibilityValue.min).toBe("0")
  expect(upload.accessibilityValue.max).toBe("100")
  expect(upload.accessibilityValue.text).toBe("40%")
  expect(upload.accessibilityLabelledBy[0]).toBeTruthy()
  const label = hostNodes(root).find(
    (node) => node.props.nativeID === upload.accessibilityLabelledBy[0]
  )!
  expect(label.props.children).toBe("Uploading")
})

test("the value part shows the formatted value", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(texts(bar(root, 0))).toContain("40%")
})

test("the indicator is as wide as the value", async () => {
  const seen: Record<string, Seen> = {}
  await render(<Fixture seen={seen} />)
  expect(seen.indicator.percent).toBe(40)
})

test("a new value updates the bar", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  await advance(root)
  expect(bar(root, 0).props.accessibilityValue?.now).toBe("60")
  expect(texts(bar(root, 0))).toContain("60%")
})

test("every part says whether the task is under way, done, or unknown", async () => {
  const seen: Record<string, Seen> = {}
  const { root } = await render(<Fixture seen={seen} />)
  expect(seen.upload.status).toBe("progressing")
  expect(seen.indicator.status).toBe("progressing")
  for (let step = 0; step < 3; step++) {
    await advance(root)
  }
  expect(seen.upload.status).toBe("complete")
  expect(seen.track.status).toBe("complete")
  expect(bar(root, 1).props.accessibilityValue?.now).toBeUndefined()
})

test("an indeterminate bar has no value", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(bar(root, 1).props.accessibilityValue?.now).toBeUndefined()
  expect(texts(bar(root, 1))).not.toContain("%")
})

test("a unit format reads the value itself", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(bar(root, 3).props.accessibilityValue?.text).toMatch(/^128\sGB$/)
  expect(texts(bar(root, 3))).toMatch(/128\sGB/)
})

test("a value label replaces the formatted value for screen readers", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(bar(root, 2).props.accessibilityValue?.text).toBe("3 of 12 files")
  expect(texts(bar(root, 2))).toContain("25%")
})

test("a value above the maximum reads as the maximum", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  for (let step = 0; step < 5; step++) {
    await advance(root)
  }
  expect(bar(root, 0).props.accessibilityValue?.now).toBe("100")
})

test("an indeterminate bar announces no text of its own", async () => {
  const { root } = await render(<Fixture seen={{}} />)
  expect(bar(root, 1).props.accessibilityValue?.text).toBeUndefined()
})

test("render functions receive the progress bar's state", async () => {
  const { root } = await render(
    <Progress value={40}>
      {(state) => <Text>{`${state.percent}% done`}</Text>}
    </Progress>
  )
  expect(bar(root, 0).props.accessibilityValue.now).toBe("40")
  expect(textOf(bar(root, 0))).toBe("40% done")
})

test("the bar keeps the app's own props", async () => {
  const { root } = await render(<Progress value={10} testID="bar" />)
  expect(bar(root, 0).props.testID).toBe("bar")
})

test.skip("the bar exposes how full it is as a CSS variable", () => {
  // No CSS variables on native. `percent` in the state is the way to read it.
})

test.skip("the indicator starts at the right edge of the track", () => {
  // Right to left layout is the platform's, so there is no `dir` to set.
})

test.skip("no axe violations at rest", () => {
  // axe reads the DOM.
})

test.skip("progress bars hydrate without mismatches, and stay named", () => {
  // There is no server render.
})
