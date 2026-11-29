import { expect, test } from "vitest"
import { menu } from "../src/components/menu/menu"
import { bind } from "../src/foundation/kernel/part"
import {
  type PopupDriver,
  setPopupDriver,
} from "../src/foundation/popups/popup-driver"

class Host {
  isConnected = true
  ownerDocument = {}
  attributes = new Map<string, string>()
  setAttribute = (name: string, value: string) =>
    this.attributes.set(name, value)
  removeAttribute = (name: string) => this.attributes.delete(name)
  hasAttribute = (name: string) => this.attributes.has(name)
  getAttribute = (name: string) => this.attributes.get(name) ?? null
  toggleAttribute = () => false
  addEventListener = () => {}
  removeEventListener = () => {}
  closest = () => null
  contains = (other: unknown) => other === this
  focus = () => {}
}

test("a submenu's content binds on a host with no document to measure its padding", () => {
  let read = 0
  const stop = Object.assign(() => {}, { follow() {}, place() {} })
  const driver = {
    live: () => true,
    tree: false,
    focused: () => null,
    isRoot: () => false,
    top: { show() {}, hide() {} },
    presence: {
      in: () => () => {},
      out: (_: unknown, done: () => void) => (done(), () => {}),
      mark() {},
    },
    listen: () => () => {},
    position: (_anchor: unknown, _el: unknown, options: () => unknown) => {
      options()
      read++
      return stop
    },
  } as unknown as PopupDriver
  setPopupDriver(driver)
  const parent = menu({ id: "parent", defaultOpen: true })
  const child = menu({ id: "child", parent: parent.api, defaultOpen: true })
  const content = child.part("content", {})
  expect(() =>
    bind(content, new Host() as unknown as HTMLElement)
  ).not.toThrow()
  expect(read).toBe(1)
})
