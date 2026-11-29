declare module "react-native" {
  import type * as React from "react"

  type Style = { [name: string]: unknown }
  type ViewProps = {
    style?: Style | Style[] | null
    children?: React.ReactNode
    nativeID?: string
    role?: string
    focusable?: boolean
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
    onPressIn?: (event: unknown) => void
    onPressOut?: (event: unknown) => void
    onFocus?: (event: unknown) => void
    onBlur?: (event: unknown) => void
    onKeyDown?: (event: unknown) => void
    onKeyUp?: (event: unknown) => void
  }
  type ScrollViewProps = ViewProps & {
    horizontal?: boolean
    onScroll?: (event: unknown) => void
    scrollEventThrottle?: number
    onLayout?: (event: unknown) => void
  }
  const ScrollView: React.ComponentType<ScrollViewProps>
  const View: React.ComponentType<ViewProps>
  const Pressable: React.ComponentType<PressableProps>
  const Text: React.ComponentType<ViewProps>
  export { Pressable, ScrollView, Text, View }
}
