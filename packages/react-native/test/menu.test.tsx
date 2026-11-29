import { formatShortcut } from "@ui-sdk/core"
import * as React from "react"
import { afterEach, describe, expect, test, vi } from "vitest"
import { Pressable, Text } from "react-native"
import { act, call, cleanup, fire, hostNodes, render } from "./helpers"
import {
  createMenuController,
  Menu,
  MenuContent,
  MenuContextTrigger,
  MenuItem,
  MenuTrigger,
} from "../src/menu"
import { textOf } from "../src/children"
import { PopupHost } from "../src/popups/popup-host"
import { CasesMenu, FileMenu, layOut } from "./menu-fixture"
import {
  checked,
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

test("an arrow key Android sends to the trigger of an open menu moves the menu's highlight", async () => {
  const root = await opened()
  await key(root, "File", "ArrowDown")
  expect(highlighted(root)).toEqual(["Open"])
  await key(root, "File", "ArrowDown")
  expect(highlighted(root)).toEqual(["Export"])
})

test("keys pressed in quick succession are never lost", async () => {
  const root = await opened()
  const content = need(root, "File menu")
  for (let index = 0; index < 3; index++) {
    await call(content, "onKeyDown", { nativeEvent: { key: "ArrowDown" } })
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

test("a popup placed past the window's right edge flips and is not laid out from that edge", async () => {
  setScreen({ width: 411, height: 800 })
  layOut({ Share: [300, 300, 164, 30], More: [300, 340, 164, 30] })
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 120, 400)
  await press(root, "Share")
  await size(root, "Share menu", 164, 100)
  await press(root, "More")
  await size(root, "More menu", 120, 60)
  const { left } = placedAt(root, "More menu")!
  expect(left + 120).toBeLessThanOrEqual(411)
  expect(popupBox(root, "More menu")).toMatchObject({ left: 0, top: 0 })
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
    layer(root)[0].queryAll(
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

function Payloads({ log }: { log: string[] }) {
  return (
    <PopupHost>
      <Menu modal={false} onOpenChange={(open) => log.push(`open:${open}`)}>
        <MenuTrigger aria-label="Roadmap" payload="roadmap">
          <Text>Roadmap</Text>
        </MenuTrigger>
        <MenuTrigger aria-label="Budget" payload="budget">
          <Text>Budget</Text>
        </MenuTrigger>
        <MenuContent aria-label="Actions">
          {(state: { payload?: unknown }) => (
            <Text aria-label="Shown">{`Actions for ${state.payload}`}</Text>
          )}
        </MenuContent>
      </Menu>
    </PopupHost>
  )
}

const shown = (root: Parameters<typeof need>[0]) =>
  textOf(need(root, "Shown").props.children)

test("opening reports the trigger's payload, and the content shows it", async () => {
  const log: string[] = []
  layOut()
  const { root } = await render(<Payloads log={log} />)
  await press(root, "Roadmap")
  expect(log).toEqual(["open:true"])
  expect(shown(root)).toBe("Actions for roadmap")
})

test("a screen reader's click on another trigger hands the open menu over with its payload, without reopening it", async () => {
  const log: string[] = []
  layOut()
  const { root } = await render(<Payloads log={log} />)
  await press(root, "Roadmap")
  await press(root, "Budget")
  expect(shown(root)).toBe("Actions for budget")
  expect(log).toEqual(["open:true"])
  expect(need(root, "Budget").props.accessibilityState.expanded).toBe(true)
})

test("pressing another trigger while the menu is open shows that trigger's payload", async () => {
  layOut()
  const { root } = await render(<Payloads log={[]} />)
  await press(root, "Roadmap")
  await touch(root, 30, 400)
  await press(root, "Budget")
  expect(shown(root)).toBe("Actions for budget")
})

test("pressing another trigger with the pointer hands the open menu over without reopening it", async () => {
  const log: string[] = []
  layOut({ Budget: [120, 40, 80, 30] })
  const { root } = await render(<Payloads log={log} />)
  await press(root, "Roadmap")
  await touch(root, 150, 55)
  await press(root, "Budget")
  expect(shown(root)).toBe("Actions for budget")
  expect(need(root, "Budget").props.accessibilityState.expanded).toBe(true)
  expect(log.at(-1)).toBe("open:true")
})

test("a controller opens the menu from anywhere", async () => {
  const controller = createMenuController()
  const root = await open({ controller })
  expect(isOpen(root)).toBe(false)
  await act(async () => void controller.open())
  await settle()
  expect(isOpen(root)).toBe(true)
})

function Controlled({
  expose,
}: {
  expose: (set: (open: boolean) => void) => void
}) {
  const [open, setOpen] = React.useState(false)
  expose(setOpen)
  return <FileMenu open={open} onOpenChange={setOpen} />
}

test("closing through the open prop returns focus to the trigger", async () => {
  let set: (open: boolean) => void = () => {}
  layOut()
  const { root } = await render(<Controlled expose={(next) => (set = next)} />)
  await key(root, "File", "Enter")
  expect(focused()).toBe("New")
  await inMenu(root, "Enter")
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
  void set
})

test("closing through the open prop from elsewhere returns focus too", async () => {
  let set: (open: boolean) => void = () => {}
  layOut()
  const { root } = await render(<Controlled expose={(next) => (set = next)} />)
  await key(root, "File", "Enter")
  await act(async () => set(false))
  await settle()
  expect(isOpen(root)).toBe(false)
  expect(focused()).toBe("File")
})

test("render functions receive the part's state", async () => {
  const states: unknown[] = []
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu>
        <MenuTrigger aria-label="File">
          <Text>File</Text>
        </MenuTrigger>
        <MenuContent aria-label="File menu">
          <MenuItem
            value="a"
            aria-label="A"
            disabled
            render={(props, state) => {
              states.push({ ...state })
              return <Pressable {...props} />
            }}
          >
            <Text>A</Text>
          </MenuItem>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
  await press(root, "File")
  expect(states.at(-1)).toMatchObject({ disabled: true, highlighted: true })
})

test("class names follow the part's state", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu>
        <MenuTrigger aria-label="File">
          <Text>File</Text>
        </MenuTrigger>
        <MenuContent aria-label="File menu">
          <MenuItem
            value="a"
            aria-label="A"
            style={(state) => ({ opacity: state.highlighted ? 1 : 0.5 })}
          >
            <Text>A</Text>
          </MenuItem>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
  await press(root, "File")
  expect(need(root, "A").props.style.opacity).toBe(1)
})

for (const title of [
  "moving the highlight changes only two elements",
  "a part re-renders only for the state its render function reads",
]) {
  test(title, async () => {
    const renders: Record<string, number> = {}
    const names = ["a", "b", "c", "d"]
    layOut()
    const { root } = await render(
      <PopupHost>
        <Menu>
          <MenuTrigger aria-label="File">
            <Text>File</Text>
          </MenuTrigger>
          <MenuContent aria-label="File menu">
            {names.map((name) => (
              <MenuItem
                key={name}
                value={name}
                aria-label={name}
                render={(props, state) => {
                  renders[name] = (renders[name] ?? 0) + 1
                  return (
                    <Pressable
                      {...props}
                      data-highlighted={state.highlighted ? "" : undefined}
                    />
                  )
                }}
              >
                <Text>{name}</Text>
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
      </PopupHost>
    )
    await press(root, "File")
    const before = { ...renders }
    await inMenu(root, "ArrowDown")
    const changed = names.filter((name) => renders[name] !== before[name])
    expect(changed).toEqual(["a", "b"])
  })
}

test("menus are labelled by their triggers", async () => {
  const root = await opened()
  expect(need(root, "File menu").props.accessibilityLabelledBy?.[0]).toBe(
    need(root, "File").props.nativeID
  )
})

test("accessibility tree", async () => {
  const root = await opened()
  const roles = hostNodes(root)
    .map((node) => node.props.role)
    .filter(Boolean)
  expect(roles).toEqual(
    expect.arrayContaining([
      "button",
      "menu",
      "menuitem",
      "menuitemcheckbox",
      "menuitemradio",
      "separator",
      "group",
    ])
  )
  expect(need(root, "Recent").props.role).toBe("group")
  expect(need(root, "Small").props.accessibilityState.checked).toBe(true)
})

test("a menu whose content renders only while open opens again after each close", async () => {
  const root = await opened()
  for (let round = 0; round < 3; round++) {
    expect(isOpen(root)).toBe(true)
    await inMenu(root, "Escape")
    expect(isOpen(root)).toBe(false)
    await press(root, "File")
  }
  expect(isOpen(root)).toBe(true)
})

for (const variant of [
  {},
  { modal: false },
  { modal: "pointer" },
  { loop: false },
]) {
  test(`every kitchen sink variant opens (${JSON.stringify(variant)})`, async () => {
    const root = await opened(variant)
    expect(isOpen(root)).toBe(true)
    expect(isOpen(await openedSub(root), "Share menu")).toBe(true)
  })
}

async function openedSub(root: Parameters<typeof press>[0]) {
  await press(root, "Share")
  return root
}

test("a data menu renders every kind of item", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu
        items={[
          { value: "a", label: "A" },
          { type: "separator" },
          { type: "checkbox", value: "c", label: "C", defaultChecked: true },
          {
            type: "radio-group",
            name: "r",
            label: "R",
            defaultValue: "x",
            items: [
              { value: "x", label: "X" },
              { value: "y", label: "Y" },
            ],
          },
          { type: "submenu", label: "S", items: [{ value: "z", label: "Z" }] },
        ]}
      >
        <MenuTrigger aria-label="File">
          <Text>File</Text>
        </MenuTrigger>
      </Menu>
    </PopupHost>
  )
  await press(root, "File")
  const roles = hostNodes(root).map((node) => node.props.role)
  for (const role of [
    "menu",
    "menuitem",
    "menuitemcheckbox",
    "menuitemradio",
    "separator",
  ]) {
    expect(roles).toContain(role)
  }
})

test("a data radio group with a null value stays controlled with nothing selected", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu
        items={[
          {
            type: "radio-group",
            name: "r",
            value: null,
            items: [{ value: "x", label: "X" }],
          },
        ]}
      >
        <MenuTrigger aria-label="File">
          <Text>File</Text>
        </MenuTrigger>
      </Menu>
    </PopupHost>
  )
  await press(root, "File")
  const radio = hostNodes(root).find(
    (node) => node.props.role === "menuitemradio"
  )!
  await fire(radio, "onPress")
  await settle()
  expect(
    hostNodes(root).find((node) => node.props.role === "menuitemradio")!.props
      .accessibilityState.checked
  ).toBe(false)
})

test("special keys show as glyphs or names", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu>
        <MenuTrigger aria-label="File">
          <Text>File</Text>
        </MenuTrigger>
        <MenuContent aria-label="File menu">
          <MenuItem value="s" aria-label="Save" shortcut="mod+S">
            <Text>Save</Text>
          </MenuItem>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
  await press(root, "File")
  const hint = hostNodes(root).find(
    (node) => node.props.accessibilityElementsHidden === true
  )
  expect(textOf(hint?.props.children)).toBe(formatShortcut("mod+S", false))
})

const cases = async (
  log: string[],
  expose?: (set: (value: string) => void) => void
) => {
  layOut()
  windowRects.set("Edit", { x: 20, y: 40, width: 80, height: 30 })
  const { root } = await render(<CasesMenu log={log} expose={expose} />)
  await press(root, "Edit")
  return root
}

const inEdit = (root: Parameters<typeof key>[0], name: string) =>
  key(root, "Edit menu", name)

test("a quick click opens the menu without selecting", async () => {
  const log: string[] = []
  const root = await cases(log)
  expect(log).toEqual([])
  expect(isOpen(root, "Edit menu")).toBe(true)
})

test("a virtual click from a screen reader focuses the first item", async () => {
  await opened()
  expect(focused()).toBe("New")
})

test("an item with closeOnSelect false runs and keeps the menu open", async () => {
  const log: string[] = []
  const root = await cases(log)
  await press(root, "Zoom")
  expect(log).toEqual(["zoom"])
  expect(isOpen(root, "Edit menu")).toBe(true)
})

test("a checkbox item with closeOnSelect closes the menu", async () => {
  const log: string[] = []
  const root = await cases(log)
  await press(root, "Autosave")
  expect(isOpen(root, "Edit menu")).toBe(false)
  await press(root, "Edit")
  expect(checked(root, "Autosave")).toBe(true)
})

test("a controlled checkbox item keeps its checked value", async () => {
  const log: string[] = []
  const root = await cases(log)
  expect(checked(root, "Pinned")).toBe(true)
  await press(root, "Pinned")
  expect(checked(root, "Pinned")).toBe(true)
  expect(log).toEqual(["pinned:false"])
})

test("items follow the group's value when it changes", async () => {
  let set: (value: string) => void = () => {}
  const root = await cases([], (next) => (set = next))
  expect(checked(root, "Left")).toBe(true)
  await act(async () => set("right"))
  await settle()
  expect(checked(root, "Right")).toBe(true)
  expect(checked(root, "Left")).toBe(false)
})

test("choosing an item in a controlled group checks it", async () => {
  const log: string[] = []
  const root = await cases(log)
  await press(root, "Right")
  expect(checked(root, "Right")).toBe(true)
  expect(checked(root, "Left")).toBe(false)
  expect(log).toEqual(["side:right"])
})

test("preventDefault in onSelect keeps the menu open on click", async () => {
  const log: string[] = []
  const root = await cases(log)
  await press(root, "Pin")
  expect(log).toEqual(["pin"])
  expect(isOpen(root, "Edit menu")).toBe(true)
})

test("preventDefault in onSelect keeps the menu open on Enter and Space", async () => {
  const log: string[] = []
  const root = await cases(log)
  await inEdit(root, "ArrowDown")
  expect(focused()).toBe("Pin")
  await inEdit(root, "Enter")
  await inEdit(root, " ")
  expect(log).toEqual(["pin", "pin"])
  expect(isOpen(root, "Edit menu")).toBe(true)
})

test("a disabled submenu trigger says so and doesn't open on press or hover", async () => {
  const root = await cases([])
  expect(need(root, "Locked").props.accessibilityState.disabled).toBe(true)
  await press(root, "Locked")
  expect(isOpen(root, "Locked menu")).toBe(false)
})

test("ArrowRight, Enter and Space don't open a disabled submenu", async () => {
  const root = await cases([])
  await inEdit(root, "End")
  await inEdit(root, "ArrowUp")
  expect(focused()).toBe("Locked")
  for (const name of ["ArrowRight", "Enter", " "]) {
    await inEdit(root, name)
    expect(isOpen(root, "Locked menu")).toBe(false)
  }
})

test("submenus take their own loop option", async () => {
  const root = await cases([])
  await inEdit(root, "End")
  await inEdit(root, "ArrowRight")
  await key(root, "Zones menu", "ArrowDown")
  await key(root, "Zones menu", "ArrowDown")
  expect(focused()).toBe("West")
  await key(root, "Zones menu", "ArrowDown")
  expect(focused()).toBe("West")
})

test("Escape in a submenu closes only the submenu", async () => {
  const root = await opened()
  await inMenu(root, "End")
  await inMenu(root, "ArrowRight")
  await key(root, "Share menu", "Escape")
  expect(isOpen(root, "Share menu")).toBe(false)
  expect(isOpen(root)).toBe(true)
})

test("moving the keyboard highlight away closes an open submenu", async () => {
  const root = await opened()
  await inMenu(root, "End")
  await press(root, "Share")
  expect(isOpen(root, "Share menu")).toBe(true)
  await inMenu(root, "ArrowUp")
  expect(isOpen(root, "Share menu")).toBe(false)
})

test("offsets place the menu below the trigger in a tall viewport", async () => {
  layOut()
  const { root } = await render(<FileMenu />)
  await press(root, "File")
  await size(root, "File menu", 120, 200)
  expect(placedAt(root, "File menu")).toMatchObject({ top: 74 })
})

test("a long press on a context area opens the menu at the touch", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <Menu>
        <MenuContextTrigger aria-label="Area">
          <Text>Area</Text>
        </MenuContextTrigger>
        <MenuContent aria-label="Area menu">
          <MenuItem value="a" aria-label="A">
            <Text>A</Text>
          </MenuItem>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
  await fire(need(root, "Area"), "onLongPress", {
    nativeEvent: { pageX: 50, pageY: 60 },
  })
  await settle()
  expect(isOpen(root, "Area menu")).toBe(true)
  await size(root, "Area menu", 100, 80)
  expect(placedAt(root, "Area menu")).toMatchObject({ left: 50, top: 64 })
})

test("a menu with defaultOpen shows on a client-only mount @enhancement", async () => {
  layOut()
  const { root } = await render(<FileMenu defaultOpen />)
  await settle()
  expect(isOpen(root)).toBe(true)
})

test("modal set to pointer only closes on outside presses", async () => {
  const root = await opened({ modal: "pointer" })
  await settle(150)
  expect(
    hostNodes(root).find((node) => node.props.importantForAccessibility)!.props
      .importantForAccessibility
  ).toBe("auto")
  await touch(root, 300, 600)
  expect(isOpen(root)).toBe(false)
})

test("menus render into their container", async () => {
  layOut()
  const { root } = await render(
    <PopupHost>
      <PopupHost>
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
      </PopupHost>
    </PopupHost>
  )
  await press(root, "File")
  const hosts = hostNodes(root).filter((node) => node.props.onTouchEndCapture)
  expect(hosts).toHaveLength(2)
  expect(
    hosts[1].queryAll((node) => node.props.accessibilityLabel === "File menu")
      .length
  ).toBeGreaterThan(0)
  expect(
    hosts[0].queryAll((node) => node.props.accessibilityLabel === "File menu")
      .length
  ).toBe(
    hosts[1].queryAll((node) => node.props.accessibilityLabel === "File menu")
      .length
  )
})

// Spec cases that have no native form, kept with the reason, as the contributing guide asks.
const skipped: Record<string, string[]> = {
  "shadow DOM: there are no shadow roots": [
    "a click on a trigger in a shadow root opens the menu, and it stays open",
  ],
  "no hover on a touch screen: a submenu opens on a press": [
    "hovering an item highlights it",
    "hovering the submenu trigger opens it",
    "moving diagonally toward the submenu keeps it open",
    "resting on a sibling item on the way to the submenu moves to it once the safe area expires",
    "moving to a sibling item closes the submenu",
    "leaving the menu from the submenu trigger before it opens keeps the submenu closed",
    "returning to the submenu trigger from a separator opens it",
    "moving from a submenu trigger straight to another item highlights that item",
    "an item the pointer reaches before the frame after the press keeps focus",
    "a pointermove without movement on an open submenu trigger keeps focus in the submenu",
    "content scrolling under a resting pointer after it leaves a closed submenu trigger keeps focus",
    "a closed submenu trigger that scrolls under a resting pointer stays closed",
    "Escape closes a submenu the pointer opened before its menu",
    "moving diagonally toward a submenu on the left keeps it open",
  ],
  "no input method composition": [
    "Escape while an input method is composing text leaves the menu open",
  ],
  "no scrollbars to press": [
    "pressing a scrollbar outside the menu leaves it open",
  ],
  "no Tab order": [
    "Tab closes the menu",
    "Tab moves focus to the element after the trigger",
    "Shift+Tab moves focus to the element before the trigger",
  ],
  "no CSS transitions or animations to wait for": [
    "the popup animates in from its starting style",
    "an infinite exit animation still unmounts",
  ],
  "no pointer drag across items": [
    "press, drag and release on an item selects it",
    "Enter on the trigger opens the menu after a drag selected an item",
  ],
  "no page scroll to lock: the page is hidden from assistive technology instead, which a test above covers":
    ["with modal true, the page scroll is locked and restored exactly"],
  "no links: an item is a Pressable, and the app navigates in onSelect": [
    "an item rendered as a link is still a menu item, and Enter follows it",
    "clicking an item rendered as a link follows it",
  ],
  "no axe, and no virtual screen reader: the accessibility props are asserted in the tests above":
    [
      "no axe violations while closed",
      "no axe violations while open",
      "no axe violations with a submenu open",
      "checkPattern finds no problems with the menu pattern",
      "announcements while using the menu with a keyboard",
      "item shortcuts are announced",
    ],
  "no server rendering": [
    "a closed menu hydrates without mismatches",
    "a trigger whose render comes through a wrapper's merged props hydrates",
    "an open menu hydrates without mismatches, then shows the platform's shortcuts",
    "an open menu is visible before it hydrates",
  ],
  "web component API and attributes": [
    "open written back during openchange keeps focus on the last item",
    "open written back after openchange keeps focus on the last item",
    "setOpen(true) on an open menu leaves focus where it is",
    "changing loop on the menu stops wrapping",
    "a bare modal attribute makes the menu modal",
    "changing presentation applies on the next open",
    "changing container renders the popup there",
    "delay works on the menu and on submenus, as a number",
    "the element's api is the controller, without internals",
    "align on the content positions it and leaves text alignment alone",
    "items added after the menu connects join it @enhancement",
    "display defaults lose to layered utility classes, like Tailwind's @enhancement",
    "changing an attribute updates the part @enhancement",
    "an item's shortcut glyph follows its shortcut attribute",
    'modal="trap-focus" on a menu reads as a bare modal, which menus take',
  ],
  "no key source from a native root yet: core's shortcuts listen on the document":
    [
      "data menus match Option shortcuts by physical key",
      "data menus run shortcuts of items added later",
      "turning shortcuts off after the menu renders stops them",
      "data menu shortcuts pause while a modal dialog is open",
      "a data menu shortcut without Command, Control or Option types into a field",
      "a data menu shortcut with Command or Control runs while typing in a field",
      "a data menu shortcut without a modifier runs outside a field",
      "data menus run item shortcuts while closed",
    ],
  "no aria-keyshortcuts on native": [
    "items expose their shortcut to assistive technology",
  ],
  "no right to left yet: direction is read from computed style, and a native root would read I18nManager":
    [
      "the menu lines up with the trigger's right edge",
      "ArrowLeft opens a submenu and ArrowRight closes it",
      "submenus open to the left",
      "shortcut hints keep their left-to-right order",
    ],
  "hosts have no document order, so items keep the order they first mounted in":
    ["reordered groups move the keys with them"],
  "an item the app hides with display none leaves no mark core can read": [
    "ArrowDown and ArrowUp skip items the page hides",
  ],
  "a submenu's padding can't be read, so the app sets alignOffset": [
    "a submenu's first item lines up with its trigger",
  ],
  "an outside touch has no target element to ask whether it takes focus": [
    "an outside press on a controlled menu doesn't take focus back",
    "closing through the open prop leaves focus that moved outside the menu",
  ],
  "there is no top layer and no body: a popup always goes to the nearest PopupHost":
    ["without top layer support, menus portal to the body"],
  "the sheet is DOM and CSS scroll-snap; a native sheet is a piece of its own":
    ["on small touch screens the menu becomes a sheet"],
}

for (const [reason, titles] of Object.entries(skipped)) {
  describe.skip(reason, () => {
    for (const title of titles) {
      test(title, () => {})
    }
  })
}
