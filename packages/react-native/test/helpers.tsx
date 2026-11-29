import type * as React from "react"
import {
  cleanup,
  fireEvent,
  render as renderNative,
} from "@testing-library/react-native/pure"
import type { TestInstance } from "test-renderer"

async function render(element: React.ReactElement) {
  const { container, rerender } = await renderNative(element)
  return { root: container, update: rerender }
}

const hostNodes = (root: TestInstance) => root.queryAll(() => true)

const byRole = (root: TestInstance, role: string) =>
  hostNodes(root).find((node) => node.props.role === role)!

async function fire(
  node: TestInstance,
  handler: string,
  event: object = { nativeEvent: {} }
) {
  await fireEvent(node, handler.replace(/^on/, ""), event)
}

const press = (node: TestInstance) => fire(node, "onPress")

async function pressKey(node: TestInstance, key: string) {
  await fire(node, "onKeyDown", { nativeEvent: { key } })
  await fire(node, "onKeyUp", { nativeEvent: { key } })
}

export { byRole, cleanup, fire, hostNodes, press, pressKey, render }
