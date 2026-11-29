import { existsSync, readFileSync } from "node:fs"
import { registerHooks } from "node:module"
import { fileURLToPath } from "node:url"
import { transformSync } from "@babel/core"

const isReactNativeSource =
  /node_modules\/(react-native|@react-native\/(?!babel)[^/]+)\/.*\.js$/

const hostComponent = (name) =>
  `module.exports = { __esModule: true, default: "${name}" }`

const scrollCommands = Object.fromEntries(
  ["flashScrollIndicators", "scrollTo", "scrollToEnd", "zoomToRect"].map(
    (name) => [name, "() => {}"]
  )
)

// Native views become plain hosts and scroll commands do nothing. InitializeCore
// and the native renderer are skipped: they swap in timers that never fire.
const mocks = {
  "/react-native/Libraries/ReactNative/RendererProxy.js":
    "module.exports = new Proxy({ __esModule: true }, { get: (target, key) => Reflect.get(target, key) ?? (() => null) })",
  "/react-native/Libraries/Core/InitializeCore.js": "module.exports = {}",
  "/react-native/Libraries/Components/View/ViewNativeComponent.js":
    hostComponent("View"),
  "/react-native/Libraries/Components/ScrollView/ScrollViewNativeComponent.js":
    hostComponent("RCTScrollView"),
  "/react-native/Libraries/Components/ScrollView/ScrollContentViewNativeComponent.js":
    hostComponent("RCTScrollContentView"),
  "/react-native/src/private/components/scrollview/HScrollViewNativeComponents.js": `module.exports = { HScrollViewNativeComponent: "RCTScrollView", HScrollContentViewNativeComponent: "RCTScrollContentView" }`,
  "/react-native/src/private/components/scrollview/VScrollViewNativeComponents.js": `module.exports = { VScrollViewNativeComponent: "RCTScrollView", VScrollContentViewNativeComponent: "RCTScrollContentView" }`,
  "/react-native/Libraries/Components/ScrollView/ScrollViewCommands.js": `module.exports = { __esModule: true, default: { ${Object.entries(
    scrollCommands
  )
    .map(([name, fn]) => `${name}: ${fn}`)
    .join(", ")} } }`,
}

// React Native ships Flow and finds platform files through Metro. Node's
// require needs both done by a hook, since vite never sees those requires.

registerHooks({
  resolve(specifier, context, nextResolve) {
    const resolved = nextResolve(specifier, context)
    if (!resolved.url.includes("/node_modules/react-native/")) {
      return resolved
    }
    const ios = resolved.url.replace(/\.js$/, ".ios.js")
    return existsSync(fileURLToPath(ios)) ? { ...resolved, url: ios } : resolved
  },
  load(url, context, nextLoad) {
    const file = url.startsWith("file:") ? fileURLToPath(url) : ""
    const mocked = Object.keys(mocks).find((suffix) => file.endsWith(suffix))
    if (mocked) {
      return { format: "commonjs", source: mocks[mocked], shortCircuit: true }
    }
    if (!isReactNativeSource.test(file)) {
      return nextLoad(url, context)
    }
    const result = transformSync(readFileSync(file, "utf8"), {
      filename: file,
      babelrc: false,
      configFile: false,
      presets: ["@react-native/babel-preset"],
    })
    return { format: "commonjs", source: result.code, shortCircuit: true }
  },
})

const screen = { width: 750, height: 1334, scale: 2, fontScale: 2 }

const constants = {
  DeviceInfo: { Dimensions: { window: screen, screen } },
  PlatformConstants: {
    isTesting: true,
    reactNativeVersion: { major: 0, minor: 86, patch: 3 },
  },
  SourceCode: { scriptURL: null },
}

const nativeModule = (name) =>
  new Proxy(
    { getConstants: () => constants[name] ?? {} },
    { get: (target, key) => Reflect.get(target, key) ?? (() => {}) }
  )

Object.assign(globalThis, {
  __DEV__: true,
  __turboModuleProxy: nativeModule,
  __fbBatchedBridgeConfig: { remoteModuleConfig: [], localModulesConfig: [] },
  // InitializeCore defines these on a device, and it is skipped here.
  requestAnimationFrame: (run) => setTimeout(() => run(Date.now()), 0),
  cancelAnimationFrame: (id) => clearTimeout(id),
})
