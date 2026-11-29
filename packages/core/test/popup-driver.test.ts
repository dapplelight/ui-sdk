import { expect, test } from "vitest"
import { activeLayers, layerInput } from "../src/foundation/platform/layers"
import { createStore } from "../src/foundation/kernel/store"
import { createPopupLayer, modalTriple } from "../src/foundation/popups/popup"
import {
  domDriver,
  type PopupDriver,
  setPopupDriver,
} from "../src/foundation/popups/popup-driver"

// A stand-in for a native view: no document, no tree, no layout.
class Host {
  isConnected = true
  ownerDocument = {}
  attributes = new Map<string, string>()
  children: Host[] = []
  setAttribute = (name: string, value: string) =>
    this.attributes.set(name, value)
  removeAttribute = (name: string) => this.attributes.delete(name)
  hasAttribute = (name: string) => this.attributes.has(name)
  getAttribute = (name: string) => this.attributes.get(name) ?? null
  toggleAttribute = (name: string, force?: boolean) =>
    force === false
      ? this.attributes.delete(name)
      : this.attributes.set(name, "")
  addEventListener = () => {}
  removeEventListener = () => {}
  closest = () => null
  contains = (other: unknown): boolean =>
    other === this || this.children.some((child) => child.contains(other))
  focus = () => {
    focused = this
  }
}

let focused: Host | null = null
const calls: string[] = []
const backs: ((event: Event) => void)[] = []

const driver: PopupDriver = {
  live: () => true,
  tree: false,
  focused: () => focused as unknown as HTMLElement | null,
  isRoot: () => false,
  top: {
    show: () => calls.push("show"),
    hide: () => calls.push("hide"),
  },
  presence: {
    in: () => () => {},
    out: (_els, done) => (done(), () => {}),
    mark: () => {},
  },
  listen: () => {
    calls.push("listen")
    return () => calls.push("unlisten")
  },
  back: (close) => {
    backs.push(close)
    return () => backs.splice(backs.indexOf(close), 1)
  },
}

function popup(trigger: Host, closeWatcher = true) {
  const store = createStore({ open: false, mounted: false }, [])
  const closed: string[] = []
  const layer = createPopupLayer({
    preset: "menu",
    closeWatcher,
    store,
    trigger: () => trigger as unknown as HTMLElement,
    close: (reason) => {
      closed.push(reason)
      store.set({ open: false })
    },
    modal: () => modalTriple(false),
  })
  const el = new Host()
  layer.bind(el as unknown as HTMLElement, {
    initialFocus: () => el as unknown as HTMLElement,
  })
  return { store, closed, layer, el }
}

const press = (target: Host) =>
  layerInput.press(target as unknown as Node, { type: "pointerdown" } as Event)

const escape = () =>
  layerInput.escape({
    key: "Escape",
    defaultPrevented: false,
    preventDefault() {},
  } as KeyboardEvent)

setPopupDriver(driver)

test("a popup opens and closes on a driver with no DOM", async () => {
  calls.length = 0
  const trigger = new Host()
  const { store, el } = popup(trigger)
  store.set({ open: true })
  expect(store.get().mounted).toBe(true)
  expect(calls).toEqual(["show", "listen"])
  expect(activeLayers()).toHaveLength(1)
  expect(el.attributes.has("hidden")).toBe(false)
  store.set({ open: false })
  expect(store.get().mounted).toBe(false)
  expect(calls).toContain("unlisten")
  expect(activeLayers()).toHaveLength(0)
})

test("an outside press closes every layer it is outside of, and none it is inside", () => {
  const a = popup(new Host())
  const b = popup(new Host())
  a.store.set({ open: true })
  b.store.set({ open: true })
  expect(activeLayers()).toHaveLength(2)
  press(a.el)
  expect(b.closed).toEqual(["outside-press"])
  expect(a.closed).toEqual([])
  press(new Host())
  expect(a.closed).toEqual(["outside-press"])
  expect(activeLayers()).toHaveLength(0)
})

test("escape and back close only the top layer", () => {
  const a = popup(new Host())
  const b = popup(new Host())
  a.store.set({ open: true })
  b.store.set({ open: true })
  escape()
  expect(b.closed).toEqual(["escape-key"])
  expect(a.closed).toEqual([])
  backs.at(-1)?.(new Event("close"))
  expect(a.closed).toEqual(["back"])
  expect(activeLayers()).toHaveLength(0)
})

test("the system's back closes a popup on a driver with no DOM, whatever its preset says", () => {
  backs.length = 0
  const a = popup(new Host(), false)
  a.store.set({ open: true })
  expect(backs).toHaveLength(1)
  backs[0](new Event("close"))
  expect(a.closed).toEqual(["back"])
})

test("focus moves into the popup and returns to what had it", () => {
  const trigger = new Host()
  focused = trigger
  const { store, el } = popup(trigger)
  store.set({ open: true })
  return Promise.resolve().then(() => {
    expect(focused).toBe(el)
    store.set({ open: false })
    expect(focused).toBe(trigger)
  })
})

test("the DOM driver is what runs until a renderer sets another", () => {
  expect(domDriver.tree).toBe(true)
  expect(domDriver.listen).toBeTypeOf("function")
})
