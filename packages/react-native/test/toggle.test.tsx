import * as React from "react"
import { Text } from "react-native"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"
import {
  Toggle,
  ToggleGroup,
  ToggleIcon,
  createToggleGroupController,
} from "../src/toggle"
import { Separator } from "../src/separator"
import { focusLog as focuses } from "./recorders"
import {
  act,
  call,
  cleanup,
  fire,
  hostNodes,
  press,
  pressKey,
  render,
} from "./helpers"

vi.mock("../src/host-element", async (original) =>
  (await import("./recorders")).recording(
    await original<typeof import("../src/host-element")>()
  )
)

beforeEach(() => {
  focuses.length = 0
})
afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const named = (root: Root, label: string) =>
  hostNodes(root).find((node) => node.props.accessibilityLabel === label)!

const pressed = (root: Root, label: string) =>
  named(root, label).props.accessibilityState.checked

// A key goes to the toggle with focus, and its handler moves focus on.
let focused = ""

const focusOn = (root: Root, label: string) => {
  focused = label
  return fire(named(root, label), "onFocus")
}

async function keyOnGroup(
  root: Root,
  _group: string,
  key: string,
  modifiers = {}
) {
  await call(named(root, focused), "onKeyDown", {
    nativeEvent: { key, ...modifiers },
  })
  focused = focuses.at(-1) ?? focused
}

const log =
  (name: string, out: string[]) => (value: string[] | string | null) =>
    out.push(`${name}: ${[value ?? []].flat().join(", ") || "none"}`)

type FixtureProps = {
  out?: string[]
  alignment?: React.ComponentProps<typeof ToggleGroup>
  formatting?: React.ComponentProps<typeof ToggleGroup>
  bookmark?: React.ComponentProps<typeof Toggle>
}

function Fixture({ out = [], alignment, formatting, bookmark }: FixtureProps) {
  return (
    <>
      <Toggle
        aria-label="Bookmark"
        onPressedChange={(on) => out.push(`bookmark: ${on ? "on" : "off"}`)}
        {...bookmark}
      >
        <Text>Bookmark</Text>
      </Toggle>
      <ToggleGroup
        aria-label="Text alignment"
        defaultValue={["left"]}
        onValueChange={log("alignment", out)}
        {...(alignment as object)}
      >
        {["Left", "Center", "Right"].map((name) => (
          <Toggle key={name} value={name.toLowerCase()} aria-label={name}>
            <Text>{name}</Text>
          </Toggle>
        ))}
      </ToggleGroup>
      <ToggleGroup
        aria-label="Text formatting"
        multiple
        defaultValue={["bold"]}
        onValueChange={log("formatting", out)}
        {...(formatting as object)}
      >
        {["Bold", "Italic", "Underline", "Strikethrough"].map((name) => (
          <Toggle
            key={name}
            value={name.toLowerCase()}
            aria-label={name}
            disabled={name === "Strikethrough"}
          >
            <ToggleIcon />
            <Text>{name}</Text>
          </Toggle>
        ))}
      </ToggleGroup>
    </>
  )
}

describe("toggle", () => {
  test("a toggle starts unpressed", async () => {
    const { root } = await render(<Fixture />)
    expect(pressed(root, "Bookmark")).toBe(false)
  })

  test("clicking a toggle presses it, and clicking again unpresses it", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Bookmark"))
    expect(pressed(root, "Bookmark")).toBe(true)
    expect(out.at(-1)).toBe("bookmark: on")
    await press(named(root, "Bookmark"))
    expect(pressed(root, "Bookmark")).toBe(false)
    expect(out.at(-1)).toBe("bookmark: off")
  })

  for (const key of [" ", "Enter"]) {
    test(`${key} presses a focused toggle`, async () => {
      const { root } = await render(<Fixture />)
      await pressKey(named(root, "Bookmark"), key)
      expect(pressed(root, "Bookmark")).toBe(true)
    })
  }

  test("a toggle can start pressed", async () => {
    const { root } = await render(
      <Fixture bookmark={{ defaultPressed: true }} />
    )
    expect(pressed(root, "Bookmark")).toBe(true)
  })

  test("a change can be cancelled", async () => {
    const out: string[] = []
    const { root } = await render(
      <Fixture
        out={out}
        bookmark={{ onPressedChange: (_, details) => details.cancel() }}
      />
    )
    await press(named(root, "Bookmark"))
    expect(pressed(root, "Bookmark")).toBe(false)
    expect(out).toEqual([])
  })

  test("a toggle keeps its name when it's pressed", async () => {
    const { root } = await render(<Fixture />)
    await press(named(root, "Bookmark"))
    expect(named(root, "Bookmark")).toBeDefined()
    expect(pressed(root, "Bookmark")).toBe(true)
  })

  test("a controlled toggle follows its prop", async () => {
    const view = (on: boolean) => (
      <Toggle aria-label="Controlled" pressed={on} onPressedChange={() => {}} />
    )
    const { root, update } = await render(view(false))
    await press(named(root, "Controlled"))
    expect(pressed(root, "Controlled")).toBe(false)
    await update(view(true))
    expect(pressed(root, "Controlled")).toBe(true)
  })

  test("a style function gets the state", async () => {
    const { root } = await render(
      <Toggle
        aria-label="Styled"
        style={(state) => ({ opacity: state.pressed ? 1 : 0.5 })}
      />
    )
    expect(named(root, "Styled").props.style).toEqual({ opacity: 0.5 })
    await press(named(root, "Styled"))
    expect(named(root, "Styled").props.style).toEqual({ opacity: 1 })
  })
})

describe("one pressed at a time", () => {
  test("the group is named and its default toggle is pressed", async () => {
    const { root } = await render(<Fixture />)
    expect(named(root, "Text alignment").props.role).toBe("group")
    expect(pressed(root, "Left")).toBe(true)
    expect(pressed(root, "Center")).toBe(false)
    expect(pressed(root, "Right")).toBe(false)
  })

  test("pressing a toggle unpresses the others", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Center"))
    expect(pressed(root, "Center")).toBe(true)
    expect(pressed(root, "Left")).toBe(false)
    expect(out.at(-1)).toBe("alignment: center")
  })

  test("pressing the pressed toggle unpresses it", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Left"))
    expect(pressed(root, "Left")).toBe(false)
    expect(out.at(-1)).toBe("alignment: none")
  })

  test("a change can be cancelled", async () => {
    const { root } = await render(
      <Fixture
        alignment={{
          onValueChange: (value: string[], details: any) =>
            value.includes("right") && details.cancel(),
        }}
      />
    )
    await press(named(root, "Right"))
    expect(pressed(root, "Right")).toBe(false)
    expect(pressed(root, "Left")).toBe(true)
    await press(named(root, "Center"))
    expect(pressed(root, "Center")).toBe(true)
  })
})

describe("several pressed at once", () => {
  test("pressing toggles adds them to the value", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Italic"))
    expect(pressed(root, "Bold")).toBe(true)
    expect(pressed(root, "Italic")).toBe(true)
    expect(out.at(-1)).toBe("formatting: bold, italic")
    await press(named(root, "Bold"))
    expect(pressed(root, "Bold")).toBe(false)
    expect(out.at(-1)).toBe("formatting: italic")
  })

  test("a disabled toggle can't be pressed", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Strikethrough"))
    expect(pressed(root, "Strikethrough")).toBe(false)
    expect(out).toEqual([])
  })

  test("a disabled group presses nothing", async () => {
    const { root } = await render(<Fixture formatting={{ disabled: true }} />)
    await press(named(root, "Italic"))
    expect(pressed(root, "Italic")).toBe(false)
    expect(pressed(root, "Bold")).toBe(true)
  })
})

describe("keyboard", () => {
  test("only one toggle in a group is a tab stop", async () => {
    const { root } = await render(<Fixture />)
    const stops = ["Left", "Center", "Right"].filter(
      (name) => named(root, name).props.focusable
    )
    expect(stops).toEqual(["Left"])
  })

  test("ArrowRight and ArrowLeft move focus without pressing", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    expect(focuses.at(-1)).toBe("Center")
    expect(pressed(root, "Center")).toBe(false)
    expect(pressed(root, "Left")).toBe(true)
    await focusOn(root, "Center")
    await keyOnGroup(root, "Text alignment", "ArrowLeft")
    expect(focuses.at(-1)).toBe("Left")
  })

  test("focus wraps at both ends", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowLeft")
    expect(focuses.at(-1)).toBe("Right")
    await focusOn(root, "Right")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    expect(focuses.at(-1)).toBe("Left")
  })

  test("Home and End move to the first and last toggles", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "End")
    expect(focuses.at(-1)).toBe("Right")
    await focusOn(root, "Right")
    await keyOnGroup(root, "Text alignment", "Home")
    expect(focuses.at(-1)).toBe("Left")
  })

  test("ArrowUp and ArrowDown do nothing in a horizontal group", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowDown")
    await keyOnGroup(root, "Text alignment", "ArrowUp")
    expect(focuses).toEqual([])
  })

  for (const key of [" ", "Enter"]) {
    test(`${key} presses the focused toggle`, async () => {
      const { root } = await render(<Fixture />)
      await focusOn(root, "Left")
      await keyOnGroup(root, "Text alignment", "ArrowRight")
      await focusOn(root, "Center")
      await pressKey(named(root, "Center"), key)
      expect(pressed(root, "Center")).toBe(true)
      expect(pressed(root, "Left")).toBe(false)
    })
  }

  test.skip("Tab returns to the toggle focused last", () => {
    // Core moves the tab stop with a write to the element that a native host doesn't render, and the OS owns focus order.
  })

  test("the group itself is never a tab stop", async () => {
    const { root } = await render(<Fixture />)
    expect(named(root, "Text alignment").props.focusable).toBeUndefined()
  })

  test("keys pressed without waiting still land", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    await pressKey(named(root, "Right"), " ")
    expect(pressed(root, "Right")).toBe(true)
  })

  test("arrow keys with a modifier are left to the platform", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowRight", { altKey: true })
    expect(focuses).toEqual([])
  })

  test.skip("Tab moves into the group once, and out of it", () => {
    // The OS owns focus order.
  })
})

describe("options", () => {
  test("with loop off, arrows stop at the ends", async () => {
    const { root } = await render(<Fixture alignment={{ loop: false }} />)
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowLeft")
    expect(focuses).toEqual([])
    await focusOn(root, "Right")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    expect(focuses).toEqual([])
  })

  test("a vertical group moves with ArrowDown and ArrowUp", async () => {
    const { root } = await render(
      <Fixture alignment={{ orientation: "vertical" }} />
    )
    await focusOn(root, "Left")
    await keyOnGroup(root, "Text alignment", "ArrowRight")
    expect(focuses).toEqual([])
    await keyOnGroup(root, "Text alignment", "ArrowDown")
    expect(focuses.at(-1)).toBe("Center")
    await focusOn(root, "Center")
    await keyOnGroup(root, "Text alignment", "ArrowUp")
    expect(focuses.at(-1)).toBe("Left")
  })

  test.skip("the group carries its orientation", () => {
    // There is no `data-orientation` or `aria-orientation` on a native host. The orientation decides the arrow keys, tested above.
  })
})

describe("enhancements", () => {
  test("Tab lands on the pressed toggle the first time", async () => {
    const { root } = await render(
      <Fixture alignment={{ defaultValue: ["right"] }} />
    )
    expect(named(root, "Right").props.focusable).toBe(true)
    expect(named(root, "Left").props.focusable).toBe(false)
  })

  test("disabled toggles stay reachable with arrow keys, and say they're disabled", async () => {
    const { root } = await render(<Fixture />)
    await focusOn(root, "Bold")
    await keyOnGroup(root, "Text formatting", "End")
    expect(focuses.at(-1)).toBe("Strikethrough")
    expect(named(root, "Strikethrough").props.accessibilityState.disabled).toBe(
      true
    )
    await pressKey(named(root, "Strikethrough"), " ")
    expect(pressed(root, "Strikethrough")).toBe(false)
  })

  test("a disabled group keeps its tab stop, so it stays discoverable", async () => {
    const { root } = await render(<Fixture formatting={{ disabled: true }} />)
    expect(named(root, "Bold").props.focusable).toBe(true)
    expect(named(root, "Bold").props.accessibilityState.disabled).toBe(true)
  })

  test("with deselectable off, the pressed toggle stays pressed", async () => {
    const { root } = await render(
      <Fixture alignment={{ deselectable: false }} />
    )
    await press(named(root, "Left"))
    expect(pressed(root, "Left")).toBe(true)
    await press(named(root, "Center"))
    expect(pressed(root, "Center")).toBe(true)
    expect(pressed(root, "Left")).toBe(false)
  })

  test("pressed values are reported in the order the toggles appear", async () => {
    const out: string[] = []
    const { root } = await render(<Fixture out={out} />)
    await press(named(root, "Underline"))
    await press(named(root, "Italic"))
    expect(out.at(-1)).toBe("formatting: bold, italic, underline")
  })

  test("a controller sets the pressed toggles from anywhere", async () => {
    const out: string[] = []
    const controller = createToggleGroupController()
    const { root } = await render(
      <Fixture out={out} formatting={{ controller }} />
    )
    await act(async () => controller.setValue([]))
    expect(pressed(root, "Bold")).toBe(false)
    expect(out.at(-1)).toBe("formatting: none")
  })

  test("a decorative separator is hidden from assistive technology", async () => {
    const { root } = await render(
      <>
        <Separator />
        <Separator decorative />
      </>
    )
    const roles = hostNodes(root).map((node) => node.props.role)
    expect(roles.filter((role) => role === "separator")).toHaveLength(1)
    expect(roles.filter((role) => role === "none")).toHaveLength(1)
  })
})

describe("right to left", () => {
  test.skip("ArrowLeft moves to the next toggle and ArrowRight to the previous one", () => {
    // There is no `dir` on a native host, so arrows keep their left-to-right meaning.
  })
  test.skip("Home and End still go to the first and last toggles", () => {
    // They don't depend on direction, and are tested above.
  })
})

describe("not applicable", () => {
  for (const name of [
    "no axe violations at rest",
    "no axe violations with toggles pressed",
    "no axe violations in vertical groups",
    "no axe violations in a disabled group",
    "no axe violations with focus on a disabled toggle",
    "accessibility tree",
    "announcements while using toggles with a keyboard",
  ]) {
    test.skip(name, () => {
      // These read a DOM or drive a screen reader on a page. The accessibility props are tested above.
    })
  }
  test.skip("groups are named, and toggles are named by their text", () => {
    // A native name comes from `accessibilityLabel`, tested above.
  })
  test.skip("every kitchen sink variant renders and responds", () => {
    // The kitchen sink is a web page.
  })
  for (const name of [
    "toggles, groups, buttons and separators hydrate without mismatches",
    "the server renders one tab stop per group, on the pressed toggle",
    "the server disables a native button, and hydration leaves it natively disabled",
    "the server disables a button rendered as a link, and hydration leaves it a disabled link",
    "a button rendered as a link hydrates and stays a link",
  ]) {
    test.skip(name, () => {
      // There is no server rendering.
    })
  }
  for (const name of [
    "a button rendered as a span is still a button",
    "a disabled link says so and doesn't navigate",
    "class names follow the part's state",
    "toggles rendered as spans are toggle buttons with roving focus",
    "a separator rendered as a rule keeps its role",
    "a pending submit button blocks a second submit, also from Enter in a field",
    "a button rendered as a link stays a link, and follows it",
  ]) {
    test.skip(name, () => {
      // A form, a link or a class name, which a native host lacks.
    })
  }
})
