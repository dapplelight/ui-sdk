// What the popup layer takes from the platform. The DOM driver is the default
// and every web framework uses it. A renderer without a DOM, like React Native,
// sets its own with `setPopupDriver` before the first popup is made.
import { on } from "../kernel/events"
import { animateIn, animateOutTogether, writeOpen } from "../motion/presence"
import { isBrowser } from "../platform/env"
import { lastEscape, listenOnDocument, type Layer } from "../platform/layers"
import { activeElement, supportsTopLayer } from "../platform/platform"
import type { position } from "../platform/position"
import { inertOutside, lockScroll } from "./modal"

type PopupDriver = {
  /** Whether there is a screen to show on. False while rendering on a server. */
  live: () => boolean
  /** Whether elements are DOM nodes. Turns on Tab handling, focus tracking in the document and the search for a neighbour to return focus to. */
  tree: boolean
  /** The focused element, or what stands for none. */
  focused: () => HTMLElement | null
  /** Whether an element is the root focus falls back to, like the body. */
  isRoot: (el: Element) => boolean
  /** Puts an element above the rest, like the top layer, and takes it off again. */
  top: { show: (el: HTMLElement) => void; hide: (el: HTMLElement) => void }
  /** Enter and exit animations, and the open or closed mark an exit is keyed on. `out` runs `done` once every element has left. */
  presence: {
    in: (el: HTMLElement, done?: () => void) => () => void
    out: (els: HTMLElement[], done: () => void) => () => void
    mark: (el: HTMLElement, open: boolean) => void
  }
  /** Makes the page behind a modal popup unreachable. Without it, a modal popup only consumes the press. `inert` keeps `keep` reachable, and each release undoes its own. */
  modal?: {
    lock: (el: HTMLElement) => () => void
    inert: (keep: HTMLElement[]) => (() => void) & {
      keep: (el: HTMLElement) => () => void
    }
  }
  /** How outside presses, Escape and the window going away reach the layers: call `layerInput` from them. Returns a stop. */
  listen: (layer: Layer) => () => void
  /** Calls `close` for the system's back action, like Android's, and returns a stop. Without it, a popup never closes by `"back"`. */
  back?: (close: (event: Event) => void) => (() => void) | undefined
  /** Calls `settle` once the press that closed a popup ends, so focus returns after it. Without it, focus returns after a second. */
  pressEnd?: (settle: () => void) => () => void
  /** Places a popup beside its anchor, instead of the `position` the component passes. */
  position?: typeof position
}

// Android's back gesture, through a CloseWatcher. Not on desktop, where it also
// takes Escape. A close request right after an Escape the layers handled is
// ignored, so one key press never closes two popups.
function watchClose(close: (event: Event) => void) {
  const Watcher = (
    globalThis as {
      CloseWatcher?: new () => EventTarget & { destroy: () => void }
    }
  ).CloseWatcher
  if (!Watcher || !/Android/.test(navigator.userAgent)) {
    return
  }
  let watcher: (EventTarget & { destroy: () => void }) | undefined
  try {
    watcher = new Watcher()
  } catch {
    return
  }
  watcher.addEventListener("close", (event) => {
    if (performance.now() - lastEscape() < 100) {
      return
    }
    close(event)
  })
  return () => watcher?.destroy()
}

const domDriver: PopupDriver = {
  live: () => isBrowser,
  tree: true,
  focused: () => activeElement(),
  isRoot: (el) => el === el.ownerDocument.body,
  top: {
    show(el) {
      el.setAttribute("popover", "manual")
      try {
        el.showPopover()
      } catch {}
      if (!supportsTopLayer() && !el.style.zIndex) {
        el.style.zIndex = "2147483000"
      }
    },
    hide(el) {
      try {
        el.hidePopover()
      } catch {}
    },
  },
  presence: { in: animateIn, out: animateOutTogether, mark: writeOpen },
  modal: {
    lock: (el) => lockScroll(el.ownerDocument, el),
    inert: inertOutside,
  },
  listen: listenOnDocument,
  back: watchClose,
  pressEnd: (settle) => on(window, "pointerup", settle, { capture: true }),
}

let current = domDriver

/** Replaces the platform popups run on. Call it once, before any popup is made. */
function setPopupDriver(driver: PopupDriver) {
  current = driver
}

const popupDriver = () => current

export { domDriver, type PopupDriver, popupDriver, setPopupDriver }
