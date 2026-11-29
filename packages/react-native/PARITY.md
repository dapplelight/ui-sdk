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

## Tabs: `tests/specs/tabs*.spec.ts`

| Spec case                                                                                     | Result  | Native test or reason                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **tabs.spec.ts**                                                                              |         |                                                                                                                                                                                                           |
| the default tab is selected and shows its panel                                               | pass    | `the default tab is selected and shows its panel`                                                                                                                                                         |
| clicking a tab selects it and shows its panel                                                 | pass    | `clicking a tab selects it and shows its panel`, reason `item-press`                                                                                                                                      |
| clicking a disabled tab does nothing                                                          | pass    | same title                                                                                                                                                                                                |
| clicking the selected tab keeps it selected                                                   | pass    | same title                                                                                                                                                                                                |
| a change can be cancelled                                                                     | pass    | same title                                                                                                                                                                                                |
| without a default value, the first enabled tab is selected                                    | pass    | same title                                                                                                                                                                                                |
| without a default value, the first render already selects the first enabled tab               | pass    | Records every render of the first tab and asserts none showed it unselected. There is no `MutationObserver`                                                                                               |
| Tab moves focus to the selected tab                                                           | partial | Asserts only that the selected tab alone has `focusable`. The OS moves focus between controls                                                                                                             |
| ArrowRight and ArrowLeft move focus and select the tab                                        | pass    | Fires `onKeyDown` on the list, with the focused tab as the event target. Focus is read from the host's `focus()` calls                                                                                    |
| ArrowRight and ArrowLeft skip tabs the page hides                                             | skip    | Core hides a tab through its `hidden` attribute, and nothing in a native app writes one. `display: none` is invisible to core                                                                             |
| disabled tabs are focusable but never selected                                                | pass    | same title. The host has no `disabled`, only `accessibilityState.disabled`                                                                                                                                |
| focus wraps at both ends                                                                      | pass    | same title, and `loop={false}` stops at the ends                                                                                                                                                          |
| Home and End move to the first and last tabs                                                  | pass    | same title                                                                                                                                                                                                |
| ArrowUp and ArrowDown do nothing in a horizontal tab list                                     | pass    | same title                                                                                                                                                                                                |
| arrow keys with a modifier are left to the browser                                            | pass    | `arrow keys with a modifier are left alone`                                                                                                                                                               |
| keys pressed in quick succession are never lost                                               | pass    | same title, inside one `act` from RNTL                                                                                                                                                                    |
| Tab moves focus from the tab list into the selected panel                                     | skip    | The OS owns focus order                                                                                                                                                                                   |
| Shift+Tab from the panel returns to the selected tab                                          | skip    | The OS owns focus order                                                                                                                                                                                   |
| Tab leaves the list from a focused tab before the selected one                                | skip    | The OS owns focus order                                                                                                                                                                                   |
| Shift+Tab leaves the list from a focused tab after the selected one                           | skip    | The OS owns focus order                                                                                                                                                                                   |
| arrow keys move focus without selecting                                                       | pass    | same title                                                                                                                                                                                                |
| Enter selects the focused tab                                                                 | pass    | same title, reports `item-press`                                                                                                                                                                          |
| Space selects the focused tab                                                                 | pass    | same title                                                                                                                                                                                                |
| Enter on a disabled tab does nothing                                                          | pass    | same title                                                                                                                                                                                                |
| the tab list reports its orientation                                                          | pass    | `aria-orientation` is dropped, so the test reads `orientation` from the list's state                                                                                                                      |
| ArrowDown and ArrowUp move between tabs                                                       | pass    | same title                                                                                                                                                                                                |
| ArrowLeft and ArrowRight do nothing in a vertical tab list                                    | pass    | same title                                                                                                                                                                                                |
| the selected tab controls its panel, and the panel is labelled by its tab                     | partial | `aria-controls` is dropped. The test pairs the panel's `aria-labelledby` with the tab's `nativeID`                                                                                                        |
| with keepMounted, hidden panels stay in the page                                              | partial | Four panels stay in the tree and one shows. No `aria-controls` to check on each tab                                                                                                                       |
| with keepMounted, a class that sets display doesn't show hidden panels                        | pass    | `with keepMounted, a style that sets display doesn't show hidden panels`: the style merge keeps `display: none` last                                                                                      |
| the indicator covers the selected tab                                                         | pass    | Boxes come from the tabs' `onLayout`. The indicator's `style` gets `left`, `top`, `width`, `height` and `visible`                                                                                         |
| with followHover, the indicator follows the hovered tab and goes back when the pointer leaves | skip    | No hover on a touch screen. `followHover` is accepted and ignored                                                                                                                                         |
| with followHover, the indicator goes back to the selected tab when the hovered one is removed | skip    | No hover                                                                                                                                                                                                  |
| the indicator's far edges stay exact when the list has a fractional width                     | skip    | CSS pixel rounding                                                                                                                                                                                        |
| the indicator's far edges leave out a reserved scrollbar gutter                               | skip    | CSS scrollbar gutter and box sizing                                                                                                                                                                       |
| the indicator follows the selection                                                           | pass    | same title                                                                                                                                                                                                |
| the indicator keeps data-visible as the selection moves                                       | pass    | `the indicator stays visible as the selection moves`: `visible` stays true                                                                                                                                |
| the first move animates when styles skip transitions for the first placement                  | skip    | CSS transitions                                                                                                                                                                                           |
| the indicator follows the selected tab when it resizes                                        | pass    | same title, with a second `onLayout`                                                                                                                                                                      |
| the indicator covers the selected tab in a vertical list                                      | pass    | same title                                                                                                                                                                                                |
| parts report which way the selection moved                                                    | pass    | The root's style function and the indicator's state report `right` and `left`, from the tabs' layout                                                                                                      |
| vertical lists report up and down                                                             | pass    | same title                                                                                                                                                                                                |
| the next panel animates in from its starting style                                            | skip    | CSS `@starting-style`                                                                                                                                                                                     |
| the previous panel stays mounted while it animates out                                        | partial | Nothing animates on a native host, so the panel leaves at once. The test asserts one panel is left                                                                                                        |
| exit keyframes keyed on the selected state play on the previous panel                         | skip    | CSS keyframes and `getAnimations()`                                                                                                                                                                       |
| switching tabs quickly while panels animate leaves one panel                                  | pass    | same title                                                                                                                                                                                                |
| a click on a half-hidden tab scrolls all of it into view                                      | pass    | A `scrollable` list is a `ScrollView`. The test records the list's `scrollTo` call, after the tab's and the list's `onLayout`                                                                             |
| an arrow key to a half-hidden tab scrolls all of it into view                                 | pass    | same title                                                                                                                                                                                                |
| **tabs.a11y.spec.ts**                                                                         |         |                                                                                                                                                                                                           |
| no axe violations (default, field in a panel, focus on a disabled tab, vertical, kept panels) | skip    | axe reads the DOM. `each state keeps its roles and accessibilityState` asserts the roles and state of each. Five cases                                                                                    |
| the tab list is named, and each panel is named by its tab                                     | pass    | same title                                                                                                                                                                                                |
| accessibility tree                                                                            | pass    | `the tabs expose the accessibility tree the fixture names`                                                                                                                                                |
| checkPattern finds no problems with the tabs pattern                                          | skip    | `checkPattern` reads the DOM. It needs a version that reads native props                                                                                                                                  |
| **tabs.counts.spec.ts**                                                                       |         |                                                                                                                                                                                                           |
| arrow keys do no work that grows with the tab count                                           | pass    | `arrow keys do no work that grows with the tab count`: 10 and 500 tabs, `compareDocumentPosition` 0 and `getAttribute` at most 1000, as in `tests/perf/budgets.ts`. `requestAnimationFrame` isn't counted |
| **tabs.enhancements.spec.ts**                                                                 |         |                                                                                                                                                                                                           |
| in manual mode, re-entering the tab list focuses the selected tab                             | pass    | Drives the controller's `focus()`, since there is no Tab key                                                                                                                                              |
| a panel that holds a field is not a tab stop of its own                                       | skip    | Tab stops are the OS's                                                                                                                                                                                    |
| a controller selects a tab from anywhere                                                      | pass    | same title                                                                                                                                                                                                |
| an infinite exit animation still unmounts the panel                                           | skip    | No CSS animation to run forever on a native host                                                                                                                                                          |
| **tabs.render.spec.ts**                                                                       |         |                                                                                                                                                                                                           |
| a tab rendered as a link (five cases)                                                         | skip    | There are no links on native                                                                                                                                                                              |
| render functions receive the part's state                                                     | pass    | same title                                                                                                                                                                                                |
| class names follow the part's state                                                           | partial | There are no class names. `a tab's style is a function of its state` covers the same intent                                                                                                               |
| **tabs.rtl.spec.ts**                                                                          |         |                                                                                                                                                                                                           |
| ArrowLeft moves to the next tab and ArrowRight to the previous one                            | skip    | Core asks `isRTL(el)`, which reads `getComputedStyle`. It is always false here. Needs a core seam, like a direction on the element                                                                        |
| the indicator covers the selected tab (right to left)                                         | skip    | Same direction seam                                                                                                                                                                                       |
| the indicator follows the selected tab when the direction changes                             | skip    | Same direction seam                                                                                                                                                                                       |
| the activation direction follows the screen                                                   | skip    | Same direction seam                                                                                                                                                                                       |
| a half-hidden tab scrolls into view, and past a scrolled list (two cases)                     | skip    | Same direction seam, and RN's right to left scroll offsets                                                                                                                                                |
| **tabs.sr.spec.ts**                                                                           |         |                                                                                                                                                                                                           |
| announcements while using the tabs with a keyboard                                            | skip    | A virtual screen reader in the browser. The accessibility prop tests cover the props                                                                                                                      |
| **tabs.ssr.spec.ts**                                                                          |         |                                                                                                                                                                                                           |
| five hydration cases                                                                          | skip    | No server rendering                                                                                                                                                                                       |

Beyond the spec: a controlled value follows its prop, `loop={false}`, a key goes to the focused tab, a prevented key is left alone, a vertical `ScrollView`, a tab already in view doesn't scroll, the indicator's children get the box, and a tab's style is a function of its state.

How it differs from the web:

- Keys come from a hardware keyboard, and go to the focused tab, which the adapter tracks from `onFocus` and `onBlur`. The list's handler reads that tab as the event target.
- `TabsList` takes `scrollable` and renders a `ScrollView`, which scrolls the selected tab into view with `scrollTo`, where core's `reveal()` would scroll. Its tabs must be its direct children.
- `TabsIndicator` draws nothing. Core's bind, which writes CSS variables, is skipped for it. Its `style` and `children` functions get `left`, `top`, `width`, `height` and `visible` from the tabs' `onLayout`.
- `hiddenUntilFound` is accepted and ignored.

Counts: 80 spec cases, 38 pass, 5 partial, 37 skip, 0 fail. 92 tests in `test/tabs.test.tsx`: 58 pass, 34 skipped, each with its reason.

## Test harness

The tests run on the real `react-native` with React Native Testing Library 14 (`test-renderer` underneath), through helpers in `test/helpers.tsx` named like RNTL's (`render`, `press`, `fire`, `byRole`).

Vitest can't load `react-native` as is, so `test/setup.mjs` does what the Jest preset does, in a few lines:

- A Node hook compiles React Native's Flow source with `@react-native/babel-preset` and picks the `.ios.js` file where React Native has one.
- Native modules are stubbed through `__turboModuleProxy`. The native View and ScrollView components are plain hosts, the scroll commands do nothing, and `InitializeCore` and the native renderer are skipped, since they swap in timers that never fire.

Real React Native moves `aria-label` to `accessibilityLabel` on the host and keeps no `disabled` prop there, so the tests read those. Test-renderer hosts have no `focus()`, so `test/tabs.test.tsx` gives each attached host a recorder for it, and wraps the ScrollView's `scrollTo`. A scroll view also declines RNTL's `fire` for keys and scroll events, so those tests use `call`, and `layout` sends a layout event to the measured element only.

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
| tabs              | done                                             |
| timeline          | needs native design (scrub gesture)              |
| toast             | needs native design (portal, host)               |
| toggle            | next                                             |
| token-input       | needs native design (TextInput)                  |
| toolbar           | next                                             |
| tooltip           | needs native design (no hover)                   |
| tree              | next                                             |
| trigger-menu      | needs native design (popup)                      |
| waterfall         | next                                             |
