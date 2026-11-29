import * as React from "react"
import {
  act,
  create,
  type ReactTestInstance,
  type ReactTestRenderer,
} from "react-test-renderer"

// React Native has frames; Node doesn't.
Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  requestAnimationFrame: (run: (time: number) => void) =>
    setTimeout(() => run(performance.now()), 5),
  cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
})

let renderer: ReactTestRenderer | undefined

async function render(element: React.ReactElement) {
  await act(async () => {
    renderer = create(element)
  })
  return renderer!
}

async function cleanup() {
  await act(async () => renderer?.unmount())
  renderer = undefined
}

const hostNodes = (root: ReactTestInstance) =>
  root.findAll((node) => typeof node.type === "string")

const byRole = (root: ReactTestInstance, role: string) =>
  hostNodes(root).find((node) => node.props.role === role)!

async function fire(
  node: ReactTestInstance,
  handler: string,
  event: object = { nativeEvent: {} }
) {
  await act(async () => node.props[handler](event))
}

const press = (node: ReactTestInstance) => fire(node, "onPress")

async function pressKey(node: ReactTestInstance, key: string) {
  await fire(node, "onKeyDown", { nativeEvent: { key } })
  await fire(node, "onKeyUp", { nativeEvent: { key } })
}

export { byRole, cleanup, fire, hostNodes, press, pressKey, render }
