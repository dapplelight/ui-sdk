type Listener = (event: Event) => void

/**
 * What core binds in place of a DOM element: the part's host component, with
 * the few element methods core calls. Attributes core writes to it after
 * render, like a highlighted item's, reach the part through `subscribe`.
 */
type HostElement = ReturnType<typeof createHostElement>

type Host = {
  focus?: () => void
  blur?: () => void
}

// Core checks what an element is with `instanceof`, which throws where the
// class doesn't exist. These are classes nothing is an instance of.
const domClasses =
  "MouseEvent KeyboardEvent PointerEvent TouchEvent Element HTMLElement Node ShadowRoot Document HTMLInputElement HTMLTextAreaElement HTMLSelectElement HTMLLabelElement HTMLButtonElement HTMLSlotElement HTMLProgressElement HTMLOutputElement HTMLMeterElement HTMLIFrameElement HTMLFormElement HTMLFieldSetElement HTMLDialogElement HTMLAnchorElement".split(
    " "
  )

function defineDomClasses() {
  const scope = globalThis as Record<string, unknown>
  for (const name of domClasses) {
    scope[name] ??= class {}
  }
}

type Layout = { x: number; y: number; width: number; height: number }

// What `element.ownerDocument` gives core: the element that has focus, which
// is the only thing it reads.
const hostDocument = {
  activeElement: null as object | null,
  body: null,
  documentElement: null,
  defaultView: null,
  getElementById: () => null,
}

// Hosts have no document order, so it is the order they first attached in.
let attached = 0

function createHostElement() {
  defineDomClasses()
  let order = 0
  let layout: Layout = { x: 0, y: 0, width: 0, height: 0 }
  const attributes = new Map<string, string>()
  const listeners = new Map<string, Set<Listener>>()
  const watchers = new Set<() => void>()
  let component: Host | null = null

  const changed = () => watchers.forEach((watcher) => watcher())

  const element = {
    isConnected: true,
    tagName: "VIEW",
    ownerDocument: hostDocument,
    parentNode: null,
    get host() {
      return component
    },
    attach(next: Host | null) {
      component = next
      if (next && !order) {
        order = ++attached
      }
    },
    setLayout(next: Layout) {
      layout = next
    },
    getBoundingClientRect: () => ({
      ...layout,
      left: layout.x,
      top: layout.y,
      right: layout.x + layout.width,
      bottom: layout.y + layout.height,
    }),
    compareDocumentPosition: (other: { order?: () => number }) =>
      (other.order?.() ?? 0) > order ? 4 : 2,
    order: () => order,
    matches: () => false,
    attributes,
    subscribe(watcher: () => void) {
      watchers.add(watcher)
      return () => {
        watchers.delete(watcher)
      }
    },
    getAttribute: (name: string) => attributes.get(name) ?? null,
    hasAttribute: (name: string) => attributes.has(name),
    setAttribute(name: string, value: string) {
      if (attributes.get(name) !== value) {
        attributes.set(name, value)
        changed()
      }
    },
    removeAttribute(name: string) {
      if (attributes.delete(name)) {
        changed()
      }
    },
    addEventListener(type: string, listener: Listener) {
      let set = listeners.get(type)
      if (!set) {
        listeners.set(type, (set = new Set()))
      }
      set.add(listener)
    },
    removeEventListener(type: string, listener: Listener) {
      listeners.get(type)?.delete(listener)
    },
    dispatchEvent(event: Event) {
      listeners.get(event.type)?.forEach((listener) => listener(event))
      return !event.defaultPrevented
    },
    focus() {
      hostDocument.activeElement = element
      component?.focus?.()
    },
    blur() {
      if (hostDocument.activeElement === element) {
        hostDocument.activeElement = null
      }
      component?.blur?.()
    },
    contains: (other: unknown) => other === element,
    closest: (selector: string) =>
      selector === "[hidden]" && attributes.has("hidden") ? element : null,
    getRootNode: () => hostDocument,
  }
  return element
}

export { createHostElement, type Host, type HostElement, hostDocument }
