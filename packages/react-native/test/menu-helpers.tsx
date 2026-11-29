import type { TestInstance } from "test-renderer"
import { act, call, fire, hostNodes } from "./helpers"
import { focusLog } from "./recorders"

const find = (root: TestInstance, label: string) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)

const need = (root: TestInstance, label: string) => {
  const node = find(root, label)
  if (!node) {
    throw new Error(`No "${label}" is rendered.`)
  }
  return node
}

const isOpen = (root: TestInstance, label = "File menu") => !!find(root, label)

// The names of the items that are highlighted.
const highlighted = (root: TestInstance) =>
  hostNodes(root)
    .filter((node) => node.props["data-highlighted"] !== undefined)
    .map((node) => node.props.accessibilityLabel as string)

// Lets timers, microtasks and the frame core waits for run.
const settle = (ms = 30) =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms))
  })

async function press(root: TestInstance, label: string) {
  await fire(need(root, label), "onPress")
  await settle()
}

async function key(root: TestInstance, label: string, name: string) {
  const node = need(root, label)
  const nativeEvent = { key: name }
  const { onKeyDown, onKeyUp } = node.props
  if (onKeyDown) {
    await call(node, "onKeyDown", { nativeEvent })
  }
  if (onKeyUp && find(root, label)) {
    await call(node, "onKeyUp", { nativeEvent })
  }
  await settle()
}

// A touch that starts and ends at a point of the window, as the host hears it.
async function touch(root: TestInstance, x: number, y: number) {
  const host = hostNodes(root).find((node) => node.props.onTouchEndCapture)!
  const nativeEvent = { pageX: x, pageY: y }
  await fire(host, "onTouchStartCapture", { nativeEvent })
  await fire(host, "onTouchEndCapture", { nativeEvent })
  await settle()
}

const checked = (root: TestInstance, label: string) =>
  need(root, label).props.accessibilityState?.checked

// Who has focus: the last host `focus()` was called on.
const focused = () => focusLog.at(-1)

// Tells a part how big it laid out, as `onLayout` does once it renders.
const size = (
  root: TestInstance,
  label: string,
  width: number,
  height: number
) =>
  fire(need(root, label), "onLayout", {
    nativeEvent: { layout: { x: 0, y: 0, width, height } },
  }).then(() => settle())

// The style of the view the host puts around a popup's content.
function popupBox(root: TestInstance, label: string) {
  for (let node = need(root, label).parent; node; node = node.parent) {
    const style = node.props.style
    if (typeof node.type === "string" && style?.position === "absolute") {
      return style as {
        left: number
        top: number
        opacity: number
        transform: [{ translateX: number }, { translateY: number }]
      }
    }
  }
}

// Where the host put a popup in the window.
function placedAt(root: TestInstance, label: string) {
  const box = popupBox(root, label)
  return (
    box && {
      left: box.transform[0].translateX,
      top: box.transform[1].translateY,
      opacity: box.opacity,
    }
  )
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
  popupBox,
  press,
  settle,
  size,
  touch,
}
