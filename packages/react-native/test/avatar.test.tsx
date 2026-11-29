import { Text } from "react-native"
import { afterEach, expect, test, vi } from "vitest"
import { Avatar, AvatarFallback, AvatarImage } from "../src/avatar"
import { act, call, cleanup, hostNodes, render } from "./helpers"

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

type Root = Parameters<typeof hostNodes>[0]

const image = (root: Root) =>
  hostNodes(root).find((node) => node.props.testID === "photo")!

const hasText = (root: Root, content: string) =>
  hostNodes(root).some((node) => node.props.children === content)

const loadEvent = (type: "onLoadStart" | "onLoad" | "onError", root: Root) =>
  call(image(root), type, { nativeEvent: {} })

const ada = { uri: "https://example.com/ada.png" }

function Person({
  source,
  delay,
  log,
}: {
  source?: { uri: string }
  delay?: number
  log?: string[]
}) {
  return (
    <Avatar
      onLoadingStatusChange={(status, { reason }) =>
        log?.push(`${status}:${reason}`)
      }
    >
      {source ? <AvatarImage testID="photo" source={source} /> : null}
      <AvatarFallback delay={delay}>
        <Text>AL</Text>
      </AvatarFallback>
    </Avatar>
  )
}

const hidden = (root: Root) =>
  JSON.stringify(image(root).props.style).includes('"opacity":0')

test("an image that loads replaces the fallback", async () => {
  const { root } = await render(<Person source={ada} />)
  expect(hasText(root, "AL")).toBe(true)
  expect(hidden(root)).toBe(true)
  await loadEvent("onLoad", root)
  expect(hasText(root, "AL")).toBe(false)
  expect(hidden(root)).toBe(false)
})

test("an image that fails keeps the fallback", async () => {
  const { root } = await render(<Person source={ada} />)
  await loadEvent("onError", root)
  expect(hasText(root, "AL")).toBe(true)
  expect(hidden(root)).toBe(true)
})

test("an avatar without an image shows its fallback", async () => {
  const { root } = await render(<Person />)
  expect(hasText(root, "AL")).toBe(true)
})

test("a fallback with a delay waits before showing", async () => {
  vi.useFakeTimers()
  const { root } = await render(<Person source={ada} delay={600} />)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(300)
  })
  expect(hasText(root, "AL")).toBe(false)
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400)
  })
  expect(hasText(root, "AL")).toBe(true)
})

test("the image's loading status is reported", async () => {
  const log: string[] = []
  const { root } = await render(<Person source={ada} log={log} />)
  await loadEvent("onLoad", root)
  expect(log.at(-1)).toBe("loaded:image-load")
})

test("removing the image brings the fallback back", async () => {
  const { root, update } = await render(<Person source={ada} />)
  await loadEvent("onLoad", root)
  expect(hasText(root, "AL")).toBe(false)
  await update(<Person />)
  expect(hasText(root, "AL")).toBe(true)
})

test("a new source shows its image once it loads", async () => {
  const { root, update } = await render(<Person source={ada} />)
  await loadEvent("onError", root)
  await update(<Person source={{ uri: "https://example.com/ada-2.png" }} />)
  await loadEvent("onLoadStart", root)
  expect(hasText(root, "AL")).toBe(true)
  await loadEvent("onLoad", root)
  expect(hasText(root, "AL")).toBe(false)
})

test("a new source keeps showing the previous image until it loads", async () => {
  const log: string[] = []
  const { root, update } = await render(<Person source={ada} log={log} />)
  await loadEvent("onLoad", root)
  await update(
    <Person source={{ uri: "https://example.com/ada-2.png" }} log={log} />
  )
  await loadEvent("onLoadStart", root)
  expect(hasText(root, "AL")).toBe(false)
  expect(hidden(root)).toBe(false)
})

test("the app's own onLoad still runs", async () => {
  const seen: string[] = []
  const { root } = await render(
    <Avatar>
      <AvatarImage
        testID="photo"
        source={ada}
        onLoad={() => seen.push("load")}
      />
    </Avatar>
  )
  await loadEvent("onLoad", root)
  expect(seen).toEqual(["load"])
})

for (const name of [
  "the image is fetched with its own referrer policy",
  "a cached image doesn't flash the fallback when the avatar mounts again",
  "the image is fetched once, even when it can't be cached",
  "no axe violations while images load",
  "no axe violations once images loaded or failed",
  "accessibility tree",
  "every avatar kitchen sink variant renders and settles",
  "avatars hydrate without mismatches, and loaded images replace their fallbacks",
]) {
  test.skip(name, () => {
    // These read a DOM, a network request, the browser's image cache or a server render. Native has no referrer policy, and `Image` owns its cache.
  })
}
