import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { Rating, RatingItem, createRatingController } from "../src/rating"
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

// The icon says how full its star is, the way an app would draw it.
function Stars(
  props: Partial<React.ComponentProps<typeof Rating>> & { log?: string[] }
) {
  const { log = [], ...rest } = props
  return (
    <Rating
      aria-label="Quality"
      defaultValue={3}
      onValueChange={(value, { reason }) => log.push(`${value}:${reason}`)}
      {...rest}
    >
      <RatingItem>
        {(state) => <Text testID="fill">{String(state.fill)}</Text>}
      </RatingItem>
    </Rating>
  )
}

const star = (root: Root, label: string) =>
  hostNodes(root).find(
    (node) =>
      node.props.role === "radio" && node.props.accessibilityLabel === label
  )!

const checked = (root: Root, label: string) =>
  star(root, label).props.accessibilityState.checked

const checkedLabels = (root: Root) =>
  hostNodes(root)
    .filter(
      (node) =>
        node.props.role === "radio" &&
        node.props.accessibilityState.checked === true
    )
    .map((node) => node.props.accessibilityLabel)

const fills = (root: Root) =>
  hostNodes(root)
    .filter((node) => node.props.testID === "fill")
    .map((node) => Number(node.props.children))

const key = (root: Root, label: string, name: string) =>
  fire(star(root, label), "onKeyDown", { nativeEvent: { key: name } })

test("the default score is checked, and the stars up to it are full", async () => {
  const { root } = await render(<Stars />)
  expect(checked(root, "3 stars")).toBe(true)
  expect(fills(root)).toEqual([1, 1, 1, 0, 0])
})

test("pressing a star checks it and says why", async () => {
  const log: string[] = []
  const { root } = await render(<Stars log={log} />)
  await press(star(root, "4 stars"))
  expect(checked(root, "4 stars")).toBe(true)
  expect(log).toEqual(["4:item-press"])
  expect(fills(root)).toEqual([1, 1, 1, 1, 0])
})

test("a half star fills half of its star", async () => {
  const { root } = await render(<Stars step={0.5} defaultValue={null} />)
  await press(star(root, "2.5 stars"))
  expect(checked(root, "2.5 stars")).toBe(true)
  expect(fills(root)).toEqual([1, 1, 0.5, 0, 0])
})

test("each star has a radio per step, named by its score", async () => {
  const { root } = await render(<Stars step={0.5} max={2} />)
  expect(
    hostNodes(root)
      .filter((node) => node.props.role === "radio")
      .map((node) => node.props.accessibilityLabel)
  ).toEqual(["0.5 stars", "1 star", "1.5 stars", "2 stars"])
})

test("pressing the checked star clears a deselectable rating, and only that one", async () => {
  const deselectable = await render(
    <Stars deselectable step={0.5} defaultValue={null} />
  )
  await press(star(deselectable.root, "2 stars"))
  await press(star(deselectable.root, "2 stars"))
  expect(checkedLabels(deselectable.root)).toEqual([])
  const plain = await render(<Stars />)
  await press(star(plain.root, "3 stars"))
  expect(checked(plain.root, "3 stars")).toBe(true)
})

test("a change can be cancelled", async () => {
  const { root } = await render(
    <Stars onValueChange={(_, details) => details.cancel()} />
  )
  await press(star(root, "4 stars"))
  expect(checked(root, "3 stars")).toBe(true)
})

test("a controller sets the score", async () => {
  const controller = createRatingController()
  const { root } = await render(<Stars controller={controller} />)
  await act(async () => {
    controller.setValue(5)
  })
  expect(checked(root, "5 stars")).toBe(true)
})

test("the checked star is the only tab stop", async () => {
  const { root } = await render(<Stars />)
  expect(
    hostNodes(root)
      .filter(
        (node) => node.props.role === "radio" && node.props.focusable !== false
      )
      .map((node) => node.props.accessibilityLabel)
  ).toEqual(["3 stars"])
})

test("arrow keys change the score by a step, and stop at the ends", async () => {
  const log: string[] = []
  const { root } = await render(<Stars log={log} />)
  await key(root, "3 stars", "ArrowRight")
  expect(checked(root, "4 stars")).toBe(true)
  expect(log).toEqual(["4:list-navigation"])
  await key(root, "4 stars", "ArrowRight")
  await key(root, "5 stars", "ArrowRight")
  expect(checked(root, "5 stars")).toBe(true)
  expect(focuses.at(-1)).toBe("5 stars")
  await key(root, "5 stars", "ArrowLeft")
  expect(checked(root, "4 stars")).toBe(true)
})

test("Space on the checked star clears a deselectable rating", async () => {
  const { root } = await render(
    <Stars deselectable step={0.5} defaultValue={null} />
  )
  await press(star(root, "1.5 stars"))
  await key(root, "1.5 stars", "ArrowRight")
  expect(checked(root, "2 stars")).toBe(true)
  await pressKey(star(root, "2 stars"), " ")
  expect(checkedLabels(root)).toEqual([])
})

test("a read-only rating is one image, named by its label, that shows any score", async () => {
  const { root } = await render(
    <Stars
      readOnly
      defaultValue={4.2}
      aria-label={undefined}
      getValueLabel={(value, max) => `Average rating: ${value} out of ${max}`}
    />
  )
  const image = hostNodes(root).find((node) => node.props.role === "img")!
  expect(image.props.accessibilityLabel).toBe("Average rating: 4.2 out of 5")
  expect(hostNodes(root).some((node) => node.props.role === "radiogroup")).toBe(
    false
  )
  expect(fills(root)).toEqual([1, 1, 1, 1, 0.2])
})

test("a read-only rating holds nothing focusable, and ignores presses", async () => {
  const log: string[] = []
  const { root } = await render(<Stars readOnly log={log} />)
  for (const node of hostNodes(root).filter((n) => n.props.role === "radio")) {
    expect(node.props.focusable).toBe(false)
    expect(node.props.accessibilityElementsHidden).toBe(true)
  }
  await press(star(root, "5 stars"))
  expect(log).toEqual([])
  expect(checked(root, "3 stars")).toBe(true)
})

test("a disabled rating says so, and its stars can't be focused or checked", async () => {
  const log: string[] = []
  const { root } = await render(<Stars disabled log={log} />)
  expect(
    hostNodes(root).find((node) => node.props.role === "radiogroup")!.props
      .accessibilityState.disabled
  ).toBe(true)
  await press(star(root, "5 stars"))
  expect(checked(root, "3 stars")).toBe(true)
  expect(log).toEqual([])
  expect(
    hostNodes(root).filter(
      (node) => node.props.role === "radio" && node.props.focusable !== false
    )
  ).toEqual([])
})

test("stars lay their radios over their icon, side by side", async () => {
  const { root } = await render(<Stars step={0.5} max={1} />)
  expect(
    hostNodes(root)
      .filter((node) => node.props.role === "radio")
      .map((node) => [node.props.style.left, node.props.style.width])
  ).toEqual([
    ["0%", "50%"],
    ["50%", "50%"],
  ])
})

test("a RatingItem outside a Rating throws", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {})
  await expect(render(<RatingItem />)).rejects.toThrow(
    "RatingItem must be used inside <Rating>."
  )
  error.mockRestore()
})

// Each of these needs a hover, a form or a server. See PARITY.md.
for (const name of [
  "a pointer over a star previews its score, and leaving shows the score again",
  "each score submits under its rating's name",
  "a form reset returns to the default score",
  "a rating hydrates without mismatches",
  "the server renders each score and how full each star is",
]) {
  test.skip(name, () => {})
}
