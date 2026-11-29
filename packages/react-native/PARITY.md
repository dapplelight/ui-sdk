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

The proposal promised React Native Testing Library. These tests use `react-test-renderer` against a small stub of `react-native` (`test/react-native-stub.tsx`, aliased in `vitest.config.ts`), with helpers named like RNTL's (`render`, `press`, `fire`, `byRole`) in `test/helpers.tsx`. Why:

- `react-native` can't be installed under this repo's `trustPolicy: no-downgrade`. pnpm stops on `semver@6.3.1`, a dependency of `react-native` (through `jest`, `babel-plugin-istanbul` and `metro-source-map`): `ERR_PNPM_TRUST_DOWNGRADE High-risk trust downgrade for "semver@6.3.1"`. Allowing it needs `trustPolicyExclude: [semver@6.3.1]` in `pnpm-workspace.yaml`, which is a maintainers' call, so it wasn't made.
- RNTL needs `react-native` and its jest preset, so it is blocked by the same error.
- `react-test-renderer` is deprecated in React 19. RNTL 14 moves to `test-renderer`, which isn't installed either.

Once the exclusion lands: add `react-native` and `@testing-library/react-native` as devDependencies, restore the `react-native` peer dependency, delete `test/react-native-stub.tsx` and `types/react-native.d.ts`, and swap the helpers for RNTL's `render`, `screen.getByRole` and `fireEvent.press`. The test bodies stay as they are. Until then `types/react-native.d.ts` declares the few `View` and `Pressable` props the package uses.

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
