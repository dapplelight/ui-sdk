import type { ReactTestInstance } from "react-test-renderer"
import { act } from "react-test-renderer"
import { fire, hostNodes } from "./helpers"
import { focusLog } from "./react-native-stub"

const find = (root: ReactTestInstance, label: string) =>
  hostNodes(root).find((node) => node.props["aria-label"] === label)

const need = (root: ReactTestInstance, label: string) => {
  const node = find(root, label)
  if (!node) {
    throw new Error(`No "${label}" is rendered.`)
  }
  return node
}

const isOpen = (root: ReactTestInstance, label = "File menu") =>
  !!find(root, label)

// The names of the items that are highlighted.
const highlighted = (root: ReactTestInstance) =>
  hostNodes(root)
    .filter((node) => node.props["data-highlighted"] !== undefined)
    .map((node) => node.props["aria-label"] as string)

// Lets timers, microtasks and the frame core waits for run.
const settle = (ms = 30) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })

async function press(root: ReactTestInstance, label: string) {
  await fire(need(root, label), "onPress")
  await settle()
}

async function key(root: ReactTestInstance, label: string, name: string) {
  const node = need(root, label)
  const nativeEvent = { key: name }
  const { onKeyDown, onKeyUp } = node.props
  if (onKeyDown) {
    await fire(node, "onKeyDown", { nativeEvent })
  }
  if (onKeyUp && find(root, label)) {
    await fire(node, "onKeyUp", { nativeEvent })
  }
  await settle()
}

// A touch that starts and ends at a point of the window, as the host hears it.
async function touch(root: ReactTestInstance, x: number, y: number) {
  const host = hostNodes(root).find((node) => node.props.onTouchEndCapture)!
  const nativeEvent = { pageX: x, pageY: y }
  await fire(host, "onTouchStartCapture", { nativeEvent })
  await fire(host, "onTouchEndCapture", { nativeEvent })
  await settle()
}

const checked = (root: ReactTestInstance, label: string) =>
  need(root, label).props.accessibilityState?.checked

// Who has focus: the last host `focus()` was called on.
const focused = () => focusLog.at(-1)

// Tells a part how big it laid out, as `onLayout` does once it renders.
const size = (
  root: ReactTestInstance,
  label: string,
  width: number,
  height: number
) =>
  fire(need(root, label), "onLayout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  }).then(() => settle())

// Where the host put a popup: the style of the view around its content.
function placedAt(root: ReactTestInstance, label: string) {
  for (let node = need(root, label).parent; node; node = node.parent) {
    const style = node.props.style
    if (typeof node.type === "string" && style?.position === "absolute") {
      return style as { left: number; top: number; opacity: number }
    }
  }
}

export {
  checked,
  find,
  focused,
  highlighted,
  isOpen,
  key,
  need,
  placedAt,
  press,
  settle,
  size,
  touch,
}
