# React Native parity

How `@ui-sdk/react-native` compares with the Playwright specs in `tests/specs`, and which components are left.

Run the native tests from `packages/react-native` with `pnpm test` (vitest, Node environment, no `document`).

## Switch: `tests/specs/switch.spec.ts`

| Spec case                                   | Result  | Native test or reason                                                                                                |
| ------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------- |
| starts in its default state                 | pass    | `starts in its default state`                                                                                        |
| clicking toggles it                         | pass    | `pressing toggles it`, with `onCheckedChange` reporting `press`                                                      |
| clicking its label toggles it               | skip    | There is no `<label>`. A native label is a `Pressable` the app wraps around the switch, which the app owns           |
| Space toggles it                            | pass    | `Space toggles it on release`, through `onKeyDown` and `onKeyUp` (hardware keyboard)                                 |
| Enter submits the form and never toggles it | partial | `Enter never toggles it` passes. Submitting is skipped: there is no form                                             |
| the thumb follows the state                 | pass    | `the thumb follows the state`. `data-checked` has no native form, so the test reads the state a render function gets |
| the first Space reports keyboard            | pass    | `a press reports touch and a key reports keyboard`                                                                   |
| the first tap reports touch                 | pass    | same test. Every `onPress` reports `touch`, since there is no pointer tracking to ask                                |

Beyond the spec: disabled (state and press ignored), read-only, controlled and uncontrolled, canceling a change, `name`, `value` and `form` accepted and ignored, a style function of the state, and the app's own `onPress`.

Counts: 8 spec cases, 6 pass, 1 partial, 1 skip, 0 fail. 17 tests in all, 17 pass.

## Test harness

The tests run on the real `react-native` with React Native Testing Library 14 (`test-renderer` underneath), through helpers in `test/helpers.tsx` named like RNTL's (`render`, `press`, `fire`, `byRole`).

Vitest can't load `react-native` as is, so `test/setup.mjs` does what the Jest preset does, in a few lines:

- A Node hook compiles React Native's Flow source with `@react-native/babel-preset` and picks the `.ios.js` file where React Native has one.
- Native modules are stubbed through `__turboModuleProxy`, and `ViewNativeComponent` is a plain `View` host.

Real React Native moves `aria-label` to `accessibilityLabel` on the host and keeps no `disabled` prop there, so the tests read those.

## Components

Statuses: done, next (maps directly, copy Switch), needs native design (an open question first, like portals, gestures or a text input).

| Component         | Status                                           |
| ----------------- | ------------------------------------------------ |
| accordion         | next                                             |
| autocomplete      | needs native design (popup)                      |
| avatar            | next                                             |
| button            | next                                             |
| calendar          | next                                             |
| carousel          | needs native design (scroll and gesture)         |
| checkbox          | next                                             |
| collapsible       | next                                             |
| color-picker      | needs native design (pointer drag)               |
| combobox          | needs native design (popup)                      |
| command           | needs native design (popup, keyboard first)      |
| date-input        | needs native design (text input)                 |
| date-picker       | needs native design (popup)                      |
| dialog            | needs native design (portal, focus trap)         |
| drawer            | needs native design (sheet, gesture)             |
| field             | next                                             |
| file-input        | needs native design (no native file input)       |
| hover-card        | needs native design (no hover)                   |
| image-cropper     | needs native design (pointer drag)               |
| input             | needs native design (TextInput)                  |
| label             | next                                             |
| listbox           | next                                             |
| menu              | next (in progress, other agent)                  |
| menubar           | needs native design (hover, desktop only)        |
| meter             | next                                             |
| navigation-menu   | needs native design (hover, popup)               |
| number-input      | needs native design (TextInput, pointer lock)    |
| otp-input         | needs native design (TextInput)                  |
| pagination        | next                                             |
| password-input    | needs native design (TextInput)                  |
| popover           | needs native design (portal, anchor positioning) |
| progress          | next                                             |
| radio             | next                                             |
| rating            | next                                             |
| resizable         | needs native design (pointer drag)               |
| scroll-area       | needs native design (wraps ScrollView)           |
| segmented-control | next                                             |
| select            | needs native design (popup, sheet)               |
| separator         | next                                             |
| slider            | needs native design (pan gesture)                |
| switch            | done                                             |
| tabs              | next (in progress, other agent)                  |
| timeline          | needs native design (scrub gesture)              |
| toast             | needs native design (portal, host)               |
| toggle            | next                                             |
| token-input       | needs native design (TextInput)                  |
| toolbar           | next                                             |
| tooltip           | needs native design (no hover)                   |
| tree              | next                                             |
| trigger-menu      | needs native design (popup)                      |
| waterfall         | next                                             |
