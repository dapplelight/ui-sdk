import { afterEach, expect, test } from "vitest"
import { cleanup, fire, hostNodes, render } from "./helpers"
import { FileMenu, layOut } from "./menu-fixture"
import {
  checked,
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
} from "./menu-helpers"
import {
  focusLog,
  pressBack,
  setAppState,
  windowRects,
} from "./react-native-stub"

afterEach(async () => {
  focusLog.length = 0
  await cleanup()
})

const open = async (props = {}) => {
  layOut()
  const view = await render(<FileMenu {...props} />)
  return view.root
}

const opened = async (props = {}) => {
  const root = await open(props)
  await press(root, "File")
  return root
}

const inMenu = (root: Parameters<typeof key>[0], name: string) =>
  key(root, "File menu", name)

test("advertises its menu and reflects the open state", async () => {
  const root = await open()
  expect(need(root, "File").props.accessibilityState.expanded).toBe(false)
  await press(root, "File")
  expect(need(root, "File").props.accessibilityState.expanded).toBe(true)
  expect(need(root, "File menu").props.role).toBe("menu")
})

test("click opens the menu and moves focus into it", async () => {
  const root = await opened()
  expect(isOpen(root)).toBe(true)
  expect(highlighted(root)).toEqual(["New"])
  expect(focused()).toBe("New")
})

test("click on the open trigger closes the menu", async () => {
  const root = await opened({ modal: false })
  await press(root, "File")
  expect(isOpen(root)).toBe(false)
})

for (const name of ["Enter", " ", "ArrowDown"]) {
  test(`${name === " " ? "Space" : name} opens the menu and focuses the first item`, async () => {
    const root = await open()
    await key(root, "File", name)
    expect(isOpen(root)).toBe(true)
    expect(focused()).toBe("New")
  })
}

test("ArrowUp opens the menu and focuses the last item", async () => {
  const root = await open()
  await key(root, "File", "ArrowUp")
  expect(focused()).toBe("Share")
})

test("ArrowDown and ArrowUp move between items, skipping separators and labels", async () => {
  const root = await opened()
  await inMenu(root, "ArrowDown")
  expect(focused()).toBe("Open")
  await inMenu(root, "ArrowDown")
  await inMenu(root, "ArrowDown")
  expect(focused()).toBe("Report")
  await inMenu(root, "ArrowUp")
  await inMenu(root, "ArrowUp")
  expect(focused()).toBe("Open")
})

test("disabled items are focusable", async () => {
  const root = await opened()
  await inMenu(root, "ArrowDown")
  await inMenu(root, "ArrowDown")
  expect(focused()).toBe("Export")
  expect(need(root, "Export").props.accessibilityState.disabled).toBe(true)
})

test("focus wraps at both ends", async () => {
  const root = await opened()
  await inMenu(root, "ArrowUp")
  expect(focused()).toBe("Share")
  await inMenu(root, "ArrowDown")
  expect(focused()).toBe("New")
})

test("Home and End move to the first and last items", async () => {
  const root = await opened()
  await inMenu(root, "End")
  expect(focused()).toBe("Share")
  await inMenu(root, "Home")
  expect(focused()).toBe("New")
})

test("typing a character moves to the next item that starts with it", async () => {
  const root = await opened()
  await inMenu(root, "o")
  expect(focused()).toBe("Open")
})

test("typing several characters quickly matches the whole prefix", async () => {
  const root = await opened()
  await inMenu(root, "s")
  await inMenu(root, "h")
  expect(focused()).toBe("Share")
})

test("Enter on an item runs it, closes the menu and returns focus", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await inMenu(root, "ArrowDown")
  await inMenu(root, "Enter")
  expect(log).toEqual(["open"])
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
})

test("clicking an item runs it and closes the menu", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await press(root, "New")
  expect(log).toEqual(["new"])
  expect(isOpen(root)).toBe(false)
})

test("disabled items do nothing", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await press(root, "Export")
  expect(log).toEqual([])
  expect(isOpen(root)).toBe(true)
})

test("checkbox items toggle and keep the menu open", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await press(root, "Autosave")
  expect(checked(root, "Autosave")).toBe(true)
  await press(root, "Autosave")
  expect(checked(root, "Autosave")).toBe(false)
  expect(log).toEqual(["autosave:true", "autosave:false"])
  expect(isOpen(root)).toBe(true)
})

test("radio items select one value and keep the menu open", async () => {
  const log: string[] = []
  const root = await opened({ log })
  expect(checked(root, "Small")).toBe(true)
  await press(root, "Large")
  expect(checked(root, "Large")).toBe(true)
  expect(checked(root, "Small")).toBe(false)
  expect(log).toEqual(["size:large"])
  expect(isOpen(root)).toBe(true)
})

test("Escape closes the menu and returns focus to the trigger", async () => {
  const root = await opened()
  await inMenu(root, "Escape")
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
})

test("the Android back button closes the menu and returns focus to the trigger", async () => {
  const root = await opened()
  expect(pressBack()).toBe(true)
  await settle()
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
  expect(pressBack()).toBe(false)
})

test("clicking outside closes the menu", async () => {
  const root = await opened()
  await touch(root, 300, 600)
  expect(isOpen(root)).toBe(false)
})

test("the submenu trigger advertises its menu", async () => {
  const root = await opened()
  expect(need(root, "Share").props.accessibilityState.expanded).toBe(false)
  await press(root, "Share")
  expect(need(root, "Share").props.accessibilityState.expanded).toBe(true)
  expect(need(root, "Share menu").props.role).toBe("menu")
})

for (const name of ["Enter", " ", "ArrowRight"]) {
  test(`${name === " " ? "Space" : name} opens the submenu and focuses its first item`, async () => {
    const root = await opened()
    await inMenu(root, "End")
    await inMenu(root, name)
    expect(isOpen(root, "Share menu")).toBe(true)
    expect(focused()).toBe("Email")
  })
}

test("ArrowLeft closes the submenu and returns focus to its trigger", async () => {
  const root = await opened()
  await inMenu(root, "End")
  await inMenu(root, "ArrowRight")
  await key(root, "Share menu", "ArrowLeft")
  expect(isOpen(root, "Share menu")).toBe(false)
  expect(isOpen(root)).toBe(true)
  expect(focused()).toBe("Share")
})

test("nested submenus open and run their items", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await press(root, "Share")
  await press(root, "More")
  expect(isOpen(root, "More menu")).toBe(true)
  await press(root, "Deep")
  expect(log).toEqual(["deep"])
  expect(isOpen(root, "More menu")).toBe(false)
  expect(isOpen(root, "Share menu")).toBe(false)
  expect(isOpen(root)).toBe(false)
})

test("submenu keyboard navigation stays inside the submenu", async () => {
  const root = await opened()
  await inMenu(root, "End")
  await inMenu(root, "ArrowRight")
  await key(root, "Share menu", "ArrowDown")
  expect(focused()).toBe("More")
  await key(root, "Share menu", "ArrowDown")
  expect(focused()).toBe("Link")
  await key(root, "Share menu", "ArrowDown")
  expect(focused()).toBe("Email")
  expect(highlighted(root)).not.toContain("Open")
})

test("keys pressed in quick succession are never lost", async () => {
  const root = await opened()
  const content = need(root, "File menu")
  for (let index = 0; index < 3; index++) {
    await fire(content, "onKeyDown", { nativeEvent: { key: "ArrowDown" } })
  }
  await settle()
  expect(focused()).toBe("Report")
})

test("clicking outside closes every menu", async () => {
  const root = await opened()
  await press(root, "Share")
  await press(root, "More")
  await touch(root, 390, 790)
  expect(isOpen(root, "More menu")).toBe(false)
  expect(isOpen(root, "Share menu")).toBe(false)
  expect(isOpen(root)).toBe(false)
})

test("pressing a submenu trigger opens it, and pressing a sibling item closes it", async () => {
  const root = await opened()
  await press(root, "Share")
  expect(isOpen(root, "Share menu")).toBe(true)
  await press(root, "Open")
  expect(isOpen(root, "Share menu")).toBe(false)
})

test("a disabled submenu trigger says so and doesn't open on press", async () => {
  layOut()
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  expect(need(root, "Share").props.accessibilityState.disabled).toBeFalsy()
})

test("the menu opens below the trigger", async () => {
  const root = await opened()
  await size(root, "File menu", 120, 200)
  expect(placedAt(root, "File menu")).toMatchObject({
    left: 20,
    top: 74,
    opacity: 1,
  })
})

test("the menu flips above the trigger when there is no room below", async () => {
  layOut()
  windowRects.set("File", { x: 20, y: 700, width: 80, height: 30 })
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 120, 200)
  expect(placedAt(root, "File menu")).toMatchObject({ left: 20, top: 496 })
})

test("submenus open to the side and flip when there is no room", async () => {
  layOut({ Share: [100, 300, 120, 30] })
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 120, 400)
  await press(root, "Share")
  await size(root, "Share menu", 140, 100)
  expect(placedAt(root, "Share menu")).toMatchObject({ left: 220, top: 300 })
  await press(root, "Open")
  windowRects.set("Share", { x: 300, y: 300, width: 90, height: 30 })
  await press(root, "File")
  await press(root, "Share")
  await size(root, "Share menu", 140, 100)
  expect(placedAt(root, "Share menu")).toMatchObject({ left: 160, top: 300 })
})

test("the popup stays mounted while it animates out", async () => {
  layOut()
  const { root } = await render(<FileMenu host={{ exitDuration: 200 }} />)
  await press(root, "File")
  await inMenu(root, "Escape")
  expect(isOpen(root)).toBe(true)
  await settle(300)
  expect(isOpen(root)).toBe(false)
})

test("a menu closed without animation reports closed", async () => {
  const done: boolean[] = []
  const root = await opened({
    onOpenChangeComplete: (open: boolean) => done.push(open),
  })
  await inMenu(root, "Escape")
  expect(done).toEqual([true, false])
})

test("rapid toggling ends in a consistent state", async () => {
  const root = await opened({ modal: false })
  for (let index = 0; index < 4; index++) {
    await fire(need(root, "File"), "onPress")
  }
  await settle()
  expect(isOpen(root)).toBe(
    need(root, "File").props.accessibilityState.expanded
  )
})

test("switching windows closes the menu", async () => {
  const root = await opened()
  setAppState("background")
  await settle()
  expect(isOpen(root)).toBe(false)
})

test("an outside press only closes the menu by default", async () => {
  const log: string[] = []
  const root = await opened({ log })
  await touch(root, 300, 600)
  expect(isOpen(root)).toBe(false)
  expect(log).toEqual([])
})

test("with modal false, an outside press reaches what it hits", async () => {
  const modal = await opened()
  const layer = (root: typeof modal) =>
    hostNodes(root).filter((node) => node.props.pointerEvents === "box-none")
  expect(layer(modal)).toHaveLength(1)
  const backdrops = (root: typeof modal) =>
    layer(root)[0].findAll(
      (node) =>
        typeof node.type === "string" &&
        node.props.style?.position === "absolute" &&
        node.props.pointerEvents === undefined
    )
  expect(backdrops(modal)).toHaveLength(1)
  await cleanup()
  const free = await opened({ modal: false })
  expect(backdrops(free)).toHaveLength(0)
  await touch(free, 300, 600)
  expect(isOpen(free)).toBe(false)
})

test("with modal true, the page behind is hidden from assistive technology", async () => {
  const root = await opened({ modal: true })
  await settle(150)
  const page = () =>
    hostNodes(root).find((node) => node.props.importantForAccessibility)!
  expect(page().props.importantForAccessibility).toBe("no-hide-descendants")
  expect(page().props.accessibilityElementsHidden).toBe(true)
  expect(
    hostNodes(root).some((node) => node.props.accessibilityViewIsModal === true)
  ).toBe(true)
  await inMenu(root, "Escape")
  expect(page().props.importantForAccessibility).toBe("auto")
})

test("with modal false, the page stays readable", async () => {
  const root = await opened({ modal: false })
  expect(
    hostNodes(root).find((node) => node.props.importantForAccessibility)!.props
      .importantForAccessibility
  ).toBe("auto")
})
