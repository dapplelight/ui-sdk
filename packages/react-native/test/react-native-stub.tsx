import * as React from "react"

const scrolls: { x?: number; y?: number; animated?: boolean }[] = []
// The `aria-label` of each host that was told to take focus, in order.
const focuses: unknown[] = []

function host(name: string) {
  const Host = React.forwardRef<unknown, Record<string, any>>(
    ({ children, ...props }, forwarded) => {
      const latest = React.useRef(props)
      latest.current = props
      const handle = React.useMemo(
        () => ({
          focus() {
            focuses.push(latest.current["aria-label"])
          },
          blur() {},
          scrollTo: (options: (typeof scrolls)[number]) => {
            scrolls.push(options)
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
const ScrollView = host("ScrollView")

export { focuses, Pressable, scrolls, ScrollView, Text, View }
