import * as React from "react"

function host(name: string) {
  const Host = React.forwardRef<unknown, Record<string, any>>(
    ({ children, ...props }, forwarded) => {
      const handle = React.useMemo(() => ({ focus() {}, blur() {} }), [])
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

export { Pressable, Text, View }
