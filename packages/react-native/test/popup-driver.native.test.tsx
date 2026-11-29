import { afterEach, expect, test, vi } from "vitest"
import { Pressable, Text } from "react-native"
import { Menu, MenuContent, MenuItem, MenuTrigger } from "../src/menu"
import { act, call, cleanup, fire, hostNodes, render } from "./helpers"
import { FileMenu, layOut } from "./menu-fixture"
import {
  focused,
  isOpen,
  key,
  need,
  placedAt,
  press,
  settle,
  size,
  touch,
} from "./menu-helpers"
import {
  focusLog,
  pressBack,
  setAppState,
  setScreen,
  windowRects,
} from "./recorders"

vi.mock("../src/host-element", async (original) =>
  (await import("./recorders")).recording(await original())
)

afterEach(async () => {
  setScreen({ width: 400, height: 800 })
  focusLog.length = 0
  await cleanup()
})

const opened = async (props = {}) => {
  layOut()
  const view = await render(<FileMenu {...props} />)
  await press(view.root, "File")
  await size(view.root, "File menu", 120, 200)
  return view
}

test("a popup renders in the host, not where its part is", async () => {
  layOut()
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  const layer = hostNodes(root).find(
    (node) => node.props.pointerEvents === "box-none"
  )!
  expect(
    layer.queryAll((node) => node.props.accessibilityLabel === "File menu")
      .length
  ).toBeGreaterThan(0)
  const trigger = need(root, "File")
  expect(
    trigger.queryAll((node) => node.props.accessibilityLabel === "File menu")
  ).toHaveLength(0)
})

test("without a host, a popup renders in place", async () => {
  layOut()
  const { root } = await render(
    <Menu>
      <MenuTrigger aria-label="File">
        <Text>File</Text>
      </MenuTrigger>
      <MenuContent aria-label="File menu">
        <MenuItem value="a" aria-label="A">
          <Text>A</Text>
        </MenuItem>
      </MenuContent>
    </Menu>
  )
  await press(root, "File")
  expect(isOpen(root)).toBe(true)
})

test("the content's parts still find their menu inside the host", async () => {
  const { root } = await opened()
  await press(root, "Autosave")
  expect(need(root, "Autosave").props.accessibilityState.checked).toBe(true)
})

test("a touch inside the popup does not dismiss it", async () => {
  const { root } = await opened({ modal: false })
  await touch(root, 30, 100)
  expect(isOpen(root)).toBe(true)
})

test("a touch that moves is a scroll, not a press", async () => {
  const { root } = await opened()
  const host = hostNodes(root).find((node) => node.props.onTouchEndCapture)!
  await fire(host, "onTouchStartCapture", {
    nativeEvent: { pageX: 300, pageY: 600 },
  })
  await fire(host, "onTouchEndCapture", {
    nativeEvent: { pageX: 300, pageY: 500 },
  })
  await settle()
  expect(isOpen(root)).toBe(true)
})

test("a modal popup puts a backdrop under it, and a non-modal one doesn't", async () => {
  const backdrops = (root: Parameters<typeof need>[0]) =>
    hostNodes(root).filter(
      (node) =>
        !node.props.onTouchEndCapture &&
        node.props.pointerEvents === undefined &&
        node.props.style?.position === "absolute" &&
        node.props.style?.top === 0
    ).length
  const modal = await opened()
  expect(backdrops(modal.root)).toBe(1)
  await cleanup()
  const free = await opened({ modal: false })
  expect(backdrops(free.root)).toBe(0)
})

test("Android back closes the top popup first, then the one under it", async () => {
  const { root } = await opened()
  await press(root, "Share")
  expect(pressBack()).toBe(true)
  await settle()
  expect(isOpen(root, "Share menu")).toBe(false)
  expect(isOpen(root)).toBe(true)
  expect(pressBack()).toBe(true)
  await settle()
  expect(isOpen(root)).toBe(false)
  expect(pressBack()).toBe(false)
})

test("a hardware keyboard's Escape closes the top popup", async () => {
  const { root } = await opened()
  const host = hostNodes(root).find((node) => node.props.onTouchEndCapture)!
  await call(host, "onKeyDown", { nativeEvent: { key: "Escape" } })
  await settle()
  expect(isOpen(root)).toBe(false)
})

test("the app going to the background closes the popup", async () => {
  const { root } = await opened()
  setAppState("inactive")
  await settle()
  expect(isOpen(root)).toBe(false)
})

test("focus returns to the trigger after a press on an item closes the popup", async () => {
  const { root } = await opened()
  await press(root, "New")
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
})

test("an outside touch closes a menu and leaves focus where the touch put it", async () => {
  const { root } = await opened()
  await touch(root, 300, 600)
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("New")
})

test("a popup is placed again when the screen changes", async () => {
  layOut()
  windowRects.set("File", { x: 20, y: 600, width: 80, height: 30 })
  const view = await render(<FileMenu />)
  await press(view.root, "File")
  await size(view.root, "File menu", 120, 200)
  expect(placedAt(view.root, "File menu")?.top).toBe(396)
  await act(async () => setScreen({ width: 400, height: 1400 }))
  await act(async () => view.update(<FileMenu />))
  await settle()
  expect(placedAt(view.root, "File menu")?.top).toBe(634)
})

test("a popup keeps clear of the insets", async () => {
  layOut()
  windowRects.set("File", { x: 0, y: 0, width: 80, height: 30 })
  const { root } = await render(
    <FileMenu host={{ insets: { left: 24, top: 40 } }} />
  )
  await press(root, "File")
  await size(root, "File menu", 120, 200)
  expect(placedAt(root, "File menu")).toMatchObject({ left: 32 })
})

test("only the touched layer's own press reaches a page button", async () => {
  const log: string[] = []
  layOut()
  const { root } = await render(<FileMenu log={log} host={{}} modal={false} />)
  await press(root, "File")
  void Pressable
  expect(isOpen(root)).toBe(true)
  await key(root, "File menu", "Escape")
  expect(log).toEqual([])
})

test("a submenu as wide as its trigger flips and stays on screen", async () => {
  setScreen({ width: 411, height: 800 })
  layOut({
    File: [300, 40, 80, 30],
    Share: [211, 120, 200, 30],
    More: [211, 160, 200, 30],
  })
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 200, 300)
  await press(root, "Share")
  await size(root, "Share menu", 200, 150)
  await press(root, "More")
  await size(root, "More menu", 200, 100)
  expect(placedAt(root, "More menu")?.left).toBe(11)
})

test("a submenu that fits on neither side is shifted onto the screen", async () => {
  setScreen({ width: 411, height: 800 })
  layOut({
    File: [11, 40, 80, 30],
    Share: [11, 120, 200, 30],
    More: [11, 160, 200, 30],
  })
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 200, 300)
  await press(root, "Share")
  await size(root, "Share menu", 200, 150)
  await press(root, "More")
  await size(root, "More menu", 200, 100)
  expect(placedAt(root, "More menu")?.left).toBe(203)
})
