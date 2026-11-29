import { AppState, BackHandler, Dimensions } from "react-native"
import { vi } from "vitest"

type Rect = { x: number; y: number; width: number; height: number }

// Who `focus()` was called on, by label or `nativeID`, oldest first.
const focusLog: string[] = []

// What each host's `scrollTo` was asked for, oldest first.
const scrolls: { x?: number; y?: number; animated?: boolean }[] = []

// Where a host sits in the window, by label or `nativeID`. Tests set it; a
// host with no entry sits at the origin.
const windowRects = new Map<string, Rect>()

const nameOf = (host: any) =>
  host.props.accessibilityLabel ?? host.props.nativeID

// Test-renderer hosts are plain objects, without the methods a native host has.
function giveMethods(host: any) {
  host.focus = () => focusLog.push(nameOf(host))
  host.blur = () => {}
  host.scrollTo = (options: (typeof scrolls)[number]) => scrolls.push(options)
  host.measureInWindow = (
    done: (x: number, y: number, width: number, height: number) => void
  ) => {
    const { x, y, width, height } = windowRects.get(nameOf(host)) ?? {
      x: 0,
      y: 0,
      width: 0,
      height: 0,
    }
    done(x, y, width, height)
  }
}

// For `vi.mock` of the host element module.
function recording<M extends { createHostElement: () => any }>(module: M) {
  return {
    ...module,
    createHostElement() {
      const element = module.createHostElement()
      const attach = element.attach
      element.attach = (next: Record<string, any> | null) => {
        if (next) {
          giveMethods(next)
        }
        attach(next)
      }
      return element
    },
  }
}

// React Native has frames; Node doesn't.
Object.assign(globalThis, {
  requestAnimationFrame: (run: (time: number) => void) =>
    setTimeout(() => run(performance.now()), 5),
  cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
})

const setScreen = (size: { width: number; height: number }) => {
  const window = { ...size, scale: 2, fontScale: 2 }
  Dimensions.set({ window, screen: window })
}
setScreen({ width: 400, height: 800 })

// The platform can't press Android's back button or send the app to the
// background here, so tests do it through what the driver subscribed to.
const backHandlers: (() => boolean)[] = []
vi.spyOn(BackHandler, "addEventListener").mockImplementation(((
  _type: string,
  handler: () => boolean
) => {
  backHandlers.push(handler)
  return {
    remove() {
      const at = backHandlers.indexOf(handler)
      if (at >= 0) {
        backHandlers.splice(at, 1)
      }
    },
  }
}) as never)

// Presses the back button, last added first. True when a handler took it.
const pressBack = () => [...backHandlers].reverse().some((handler) => handler())

const appListeners = new Set<(state: string) => void>()
vi.spyOn(AppState, "addEventListener").mockImplementation(((
  _type: string,
  listener: (state: string) => void
) => {
  appListeners.add(listener)
  return { remove: () => void appListeners.delete(listener) }
}) as never)
const setAppState = (state: string) =>
  appListeners.forEach((listener) => listener(state))

export {
  focusLog,
  pressBack,
  recording,
  scrolls,
  setAppState,
  setScreen,
  windowRects,
}
