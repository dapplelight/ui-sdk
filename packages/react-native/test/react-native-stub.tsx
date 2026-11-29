import * as React from "react"

// Where a host sits in the window, by its `aria-label` or `nativeID`, for
// `measureInWindow`. Tests set it; a host with no entry sits at the origin.
const windowRects = new Map<
  string,
  { x: number; y: number; width: number; height: number }
>()

// Who `focus()` was called on, by `aria-label` or `nativeID`, oldest first.
const focusLog: string[] = []

function host(name: string) {
  const Host = React.forwardRef<unknown, Record<string, any>>(
    ({ children, ...props }, forwarded) => {
      const latest = React.useRef(props)
      latest.current = props
      const handle = React.useMemo(
        () => ({
          focus() {
            focusLog.push(
              latest.current["aria-label"] ?? latest.current.nativeID
            )
          },
          blur() {},
          measureInWindow(
            done: (x: number, y: number, w: number, h: number) => void
          ) {
            const { x, y, width, height } = windowRects.get(
              latest.current["aria-label"] ?? latest.current.nativeID
            ) ?? { x: 0, y: 0, width: 0, height: 0 }
            done(x, y, width, height)
          },
        }),
        []
      )
      React.useImperativeHandle(forwarded, () => handle)
      return React.createElement(name, props, children)
    }
  )
  Host.displayName = name
  return Host
}

const View = host("View")
const Pressable = host("Pressable")
const Text = host("Text")

// The back button handlers, last added first, like Android's.
const backHandlers: (() => boolean)[] = []
const BackHandler = {
  addEventListener(_type: "hardwareBackPress", handler: () => boolean) {
    backHandlers.push(handler)
    return {
      remove() {
        const at = backHandlers.indexOf(handler)
        if (at >= 0) {
          backHandlers.splice(at, 1)
        }
      },
    }
  },
}

// Presses the back button. True when a handler took it.
const pressBack = () => [...backHandlers].reverse().some((handler) => handler())

const appListeners = new Set<(state: string) => void>()
const AppState = {
  addEventListener(_type: "change", listener: (state: string) => void) {
    appListeners.add(listener)
    return { remove: () => appListeners.delete(listener) }
  },
}
const setAppState = (state: string) =>
  appListeners.forEach((listener) => listener(state))

let screen = { width: 400, height: 800 }
const setScreen = (next: typeof screen) => (screen = next)
const useWindowDimensions = () => screen

export {
  AppState,
  BackHandler,
  focusLog,
  pressBack,
  Pressable,
  setAppState,
  setScreen,
  Text,
  useWindowDimensions,
  View,
  windowRects,
}
