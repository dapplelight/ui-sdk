// @vitest-environment jsdom
// An arrow key moves from the item its own document says has focus, not the global one.
import { expect, test } from "vitest"
import { menu } from "../src/components/menu/menu"
import { mount } from "../src/testing"

const settle = () => new Promise((resolve) => setTimeout(resolve, 20))

test("arrow keys read focus from the key's own document", async () => {
  const view = mount(
    menu,
    { defaultOpen: true },
    `<trigger>Open</trigger><content><item value="a">A</item><item value="b">B</item><item value="c">C</item></content>`
  )
  await settle()
  const items = [...document.querySelectorAll<HTMLElement>("[role=menuitem]")]
  items[0].focus()
  Object.defineProperty(items[0], "ownerDocument", {
    value: { activeElement: items[1] },
  })
  items[0].dispatchEvent(
    new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true })
  )
  expect(document.activeElement).toBe(items[2])
  view.unmount()
})
