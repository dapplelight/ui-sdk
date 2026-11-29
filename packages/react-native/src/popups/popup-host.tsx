import * as React from "react"
import { useWindowDimensions, View } from "react-native"
import type { HostElement } from "../host-element"
import { useScopeWrapper } from "../use-primitive"
import {
  createHostStore,
  type Entry,
  entries,
  type HostStore,
  pressAt,
  pressEscape,
} from "./native-driver"

const HostContext = React.createContext<HostStore | null>(null)

const fill = {
  position: "absolute",
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
} as const

// A touch counts as a press when it ends within this many points of where it began.
const slop = 10

/**
 * The props of `PopupHost`.
 * @experimental
 */
type PopupHostProps = {
  children?: React.ReactNode
  /** Space the system covers, like the notch and the home indicator. Popups keep out of it. */
  insets?: { top?: number; right?: number; bottom?: number; left?: number }
  /** How long a popup stays mounted while it leaves, in milliseconds, for an exit the app animates. */
  exitDuration?: number
}

/**
 * Renders popups above the app: menus now, and the dialogs and toasts that come after. Wrap the
 * app once, below its providers: React context from above the host reaches a popup, and context
 * from below doesn't. Mount another inside a native modal screen to cover it.
 * @experimental
 */
function PopupHost({
  children,
  insets = {},
  exitDuration = 0,
}: PopupHostProps) {
  const store = React.useMemo(createHostStore, [])
  const { width, height } = useWindowDimensions()
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets
  const viewport = {
    x: left,
    y: top,
    width: width - left - right,
    height: height - top - bottom,
  }
  store.viewport = viewport
  store.exitDuration = exitDuration
  React.useSyncExternalStore(store.subscribe, () => store.version)
  const touch = React.useRef<{ x: number; y: number }>(undefined)
  const layers = [...store.entries].sort((a, b) => a.order - b.order)
  const hidden = store.hidden > 0
  return (
    <HostContext.Provider value={store}>
      <View
        style={fill}
        onTouchStartCapture={(event) => {
          const { pageX, pageY } = event.nativeEvent
          touch.current = { x: pageX, y: pageY }
        }}
        onTouchEndCapture={(event) => {
          const start = touch.current
          touch.current = undefined
          const { pageX: x, pageY: y } = event.nativeEvent
          if (start && Math.hypot(x - start.x, y - start.y) <= slop) {
            pressAt(store, x, y)
          }
        }}
        onKeyDown={(event) =>
          pressEscape((event as { nativeEvent: { key?: string } }).nativeEvent)
        }
      >
        <View
          style={{ flex: 1 }}
          importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}
          accessibilityElementsHidden={hidden}
        >
          {children}
        </View>
        {layers.map((entry) => (
          <Layer key={entry.id} entry={entry} />
        ))}
      </View>
    </HostContext.Provider>
  )
}

function Layer({ entry }: { entry: Entry }) {
  const placed = !!entry.at && entry.shown
  return (
    <View
      style={fill}
      pointerEvents="box-none"
      accessibilityViewIsModal={entry.modal}
    >
      {entry.backdrop && entry.shown && <View style={fill} />}
      <View
        pointerEvents={placed ? "auto" : "none"}
        style={{
          position: "absolute",
          left: entry.at?.x ?? 0,
          top: entry.at?.y ?? 0,
          opacity: placed ? 1 : 0,
        }}
      >
        {entry.element}
      </View>
    </View>
  )
}

function PopupSlot({
  element,
  host,
}: {
  element: React.ReactNode
  host: HostElement
}) {
  const store = React.useContext(HostContext)
  const wrap = useScopeWrapper()
  const wrapped = wrap(element)
  const id = React.useId()
  const entry = React.useRef<Entry>(undefined)
  React.useLayoutEffect(() => {
    if (!store) {
      return
    }
    const next: Entry = {
      id,
      el: host,
      element: null,
      shown: false,
      order: 0,
      backdrop: false,
      modal: false,
      host: store,
    }
    entry.current = next
    entries.set(host, next)
    store.entries.add(next)
    return () => {
      entries.delete(host)
      store.entries.delete(next)
      store.notify()
    }
  }, [store, host, id])
  React.useLayoutEffect(() => {
    if (entry.current) {
      entry.current.element = wrapped
      store?.notify()
    }
  })
  return store ? null : wrapped
}

/**
 * Renders a popup's element in the nearest `PopupHost`, or in place without one.
 */
function renderPopup(element: React.ReactNode, host: HostElement) {
  return <PopupSlot element={element} host={host} />
}

export { PopupHost, type PopupHostProps, renderPopup }
