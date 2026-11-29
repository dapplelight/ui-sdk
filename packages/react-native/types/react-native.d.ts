declare module "react-native" {
  import type * as React from "react"

  type Style = { [name: string]: unknown }
  type ViewProps = {
    style?: Style | Style[] | null
    children?: React.ReactNode
    nativeID?: string
    role?: string
    focusable?: boolean
    pointerEvents?: "auto" | "none" | "box-none" | "box-only"
    importantForAccessibility?: "auto" | "yes" | "no" | "no-hide-descendants"
    accessibilityElementsHidden?: boolean
    accessibilityViewIsModal?: boolean
    onLayout?: (event: {
      nativeEvent: {
        layout: { x: number; y: number; width: number; height: number }
      }
    }) => void
    onTouchStartCapture?: (event: TouchEvent) => void
    onTouchEndCapture?: (event: TouchEvent) => void
    onKeyDown?: (event: unknown) => void
    accessibilityState?: {
      checked?: boolean | "mixed"
      disabled?: boolean
      selected?: boolean
      expanded?: boolean
      busy?: boolean
    }
    [name: `aria-${string}`]: unknown
  }
  type PressableProps = ViewProps & {
    disabled?: boolean | null
    onPress?: (event: unknown) => void
    onLongPress?: (event: unknown) => void
    onPressIn?: (event: unknown) => void
    onPressOut?: (event: unknown) => void
    onFocus?: (event: unknown) => void
    onBlur?: (event: unknown) => void
    onKeyDown?: (event: unknown) => void
    onKeyUp?: (event: unknown) => void
  }
  type TouchEvent = {
    nativeEvent: { pageX: number; pageY: number; touches?: unknown[] }
  }
  const BackHandler: {
    addEventListener: (
      type: "hardwareBackPress",
      handler: () => boolean
    ) => { remove: () => void }
  }
  const AppState: {
    addEventListener: (
      type: "change",
      listener: (state: string) => void
    ) => { remove: () => void }
  }
  function useWindowDimensions(): { width: number; height: number }
  const View: React.ComponentType<ViewProps>
  const Pressable: React.ComponentType<PressableProps>
  const Text: React.ComponentType<ViewProps>
  export { AppState, BackHandler, Pressable, Text, useWindowDimensions, View }
}
