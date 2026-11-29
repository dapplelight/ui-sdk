import { existsSync, readFileSync } from "node:fs"
import { registerHooks } from "node:module"
import { fileURLToPath } from "node:url"
import { transformSync } from "@babel/core"

const isReactNativeSource =
  /node_modules\/(react-native|@react-native\/(?!babel)[^/]+)\/.*\.js$/

const viewNativeComponent =
  "/react-native/Libraries/Components/View/ViewNativeComponent.js"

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
    if (file.endsWith(viewNativeComponent)) {
      return {
        format: "commonjs",
        source: 'module.exports = { __esModule: true, default: "View" }',
        shortCircuit: true,
      }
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
})
