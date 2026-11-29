// @vitest-environment jsdom
// A press asks the tab's own document who has focus, not the global one.
import { expect, test, vi } from "vitest"
import { tabs } from "../src/components/tabs/tabs"
import { bind, handlers } from "../src/foundation/kernel/part"

test("pressing a tab leaves focus alone when its own document says it has it", () => {
  const instance = tabs({ id: "press-focus", defaultValue: "a" })
  const button = document.body.appendChild(document.createElement("button"))
  const focus = vi.spyOn(button, "focus")
  Object.defineProperty(button, "ownerDocument", {
    value: { activeElement: button, defaultView: window, body: document.body },
  })
  const part = instance.part("tab", { value: "b" })
  const unbind = bind(part, button)
  handlers(part).click?.({ type: "click" } as Event)
  expect(focus).not.toHaveBeenCalled()
  expect(instance.get().value).toBe("b")
  unbind?.()
  button.remove()
})
