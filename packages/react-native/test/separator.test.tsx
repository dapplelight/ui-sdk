import { afterEach, expect, test } from "vitest"
import { Separator } from "../src/separator"
import { cleanup, hostNodes, render } from "./helpers"

afterEach(cleanup)

const separators = (root: Parameters<typeof hostNodes>[0]) =>
  hostNodes(root).filter((node) => node.props.role === "separator")

function Row({ seen }: { seen: string[] }) {
  return (
    <>
      <Separator
        orientation="vertical"
        style={(state) => (seen.push(state.orientation), undefined)}
      />
      <Separator style={(state) => (seen.push(state.orientation), undefined)} />
    </>
  )
}

test("a separator is announced with its orientation", async () => {
  const seen: string[] = []
  const { root } = await render(<Row seen={seen} />)
  expect(separators(root)).toHaveLength(2)
  expect(seen).toContain("vertical")
  expect(seen).toContain("horizontal")
})

test("a separator can't be focused", async () => {
  const { root } = await render(<Row seen={[]} />)
  for (const node of separators(root)) {
    expect(node.props.focusable).toBeUndefined()
  }
})

test("a separator carries its orientation for styling", async () => {
  const seen: string[] = []
  await render(<Row seen={seen} />)
  expect(new Set(seen)).toEqual(new Set(["vertical", "horizontal"]))
})

test("a decorative separator leaves the accessibility tree", async () => {
  const { root } = await render(<Separator decorative />)
  expect(separators(root)).toHaveLength(0)
  expect(hostNodes(root).some((node) => node.props.role === "none")).toBe(true)
})

test("a View prop like testID reaches the host", async () => {
  const { root } = await render(<Separator testID="line" />)
  expect(separators(root)[0].props.testID).toBe("line")
})
