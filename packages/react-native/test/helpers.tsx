import type * as React from "react"
import {
  act,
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

const textOf = (node: TestInstance) =>
  node
    .queryAll(() => true)
    .flatMap((child) =>
      typeof child.props.children === "string" ? [child.props.children] : []
    )
    .join("")

const byRole = (root: TestInstance, role: string) =>
  hostNodes(root).find((node) => node.props.role === role)!

async function fire(
  node: TestInstance,
  handler: string,
  event: object = { nativeEvent: {} }
) {
  await fireEvent(node, handler.replace(/^on/, ""), event)
}

// Layout events go to the measured element only, which a scroll view needs:
// `fire` bubbles past it to a parent.
const layout = (node: TestInstance, box: object) =>
  fireEvent.layout(node, box as never)

// Calls a handler as the platform would. RNTL's `fire` skips a handler on a
// touch responder that declines the touch, as a scroll view does for keys.
const call = (node: TestInstance, handler: string, event: object) =>
  act(async () => {
    node.props[handler](event)
  })

const press = (node: TestInstance) => fire(node, "onPress")

async function pressKey(node: TestInstance, key: string) {
  await fire(node, "onKeyDown", { nativeEvent: { key } })
  await fire(node, "onKeyUp", { nativeEvent: { key } })
}

export {
  act,
  byRole,
  call,
  cleanup,
  fire,
  hostNodes,
  layout,
  press,
  pressKey,
  render,
  textOf,
}
