# @ui-sdk/react-native

UI SDK for React Native. The same behaviors as `@ui-sdk/react`, so one definition drives your web app and your native app. You choose the native components and styles.

```bash
npm install @ui-sdk/react-native @ui-sdk/core
```

It needs React Native 0.86 or newer and React 19.2 or newer. `@ui-sdk/core` is a peer dependency, so install both and every component shares one copy.

## Components

Import each component from its own entry.

- `Switch` and `SwitchThumb` from `@ui-sdk/react-native/switch`
- `Tabs`, `TabsList`, `TabsTab`, `TabsPanel` and `TabsIndicator` from `@ui-sdk/react-native/tabs`
- `Collapsible`, `CollapsibleTrigger` and `CollapsiblePanel` from `@ui-sdk/react-native/collapsible`
- `Checkbox`, `CheckboxIndicator` and `CheckboxGroup` from `@ui-sdk/react-native/checkbox`
- `Toggle`, `ToggleIcon` and `ToggleGroup` from `@ui-sdk/react-native/toggle`
- `Menu` and its parts from `@ui-sdk/react-native/menu`
- `Separator` from `@ui-sdk/react-native/separator`
- `Progress`, `ProgressTrack`, `ProgressIndicator`, `ProgressLabel` and `ProgressValue` from `@ui-sdk/react-native/progress`
- `Meter`, `MeterTrack`, `MeterIndicator`, `MeterLabel` and `MeterValue` from `@ui-sdk/react-native/meter`
- `RadioGroup`, `Radio` and `RadioIndicator` from `@ui-sdk/react-native/radio`
- `Accordion`, `AccordionItem`, `AccordionHeader`, `AccordionTrigger` and `AccordionPanel` from `@ui-sdk/react-native/accordion`
- `Popover`, `PopoverTrigger`, `PopoverContent`, `PopoverTitle`, `PopoverDescription`, `PopoverClose`, `PopoverArrow` and `PopoverShortcut` from `@ui-sdk/react-native/popover`
- `Button` from from `@ui-sdk/react-native/button`
- `Label` from from `@ui-sdk/react-native/label`
- `Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldSet`, `FieldLegend`, `FieldGroup` and `useFieldControl` (no `FieldControl`) from from `@ui-sdk/react-native/field`
- `Avatar`, `AvatarImage` and `AvatarFallback` from from `@ui-sdk/react-native/avatar`
- `SegmentedControl`, `SegmentedControlItem` and `SegmentedControlIndicator` from from `@ui-sdk/react-native/segmented-control`
- `Toolbar`, `ToolbarButton`, `ToolbarGroup` and `ToolbarSeparator` (no link or input) from from `@ui-sdk/react-native/toolbar`
- `Pagination`, `PaginationList`, `PaginationItem`, `PaginationLink`, `PaginationPrevious`, `PaginationNext`, `PaginationFirst`, `PaginationLast` and `PaginationEllipsis` from `@ui-sdk/react-native/pagination`
- `Rating` and `RatingItem` from `@ui-sdk/react-native/rating`
- `Waterfall`, `WaterfallHeaderRow`, `WaterfallColumnHeader`, `WaterfallAxis`, `WaterfallTick`, `WaterfallMark`, `WaterfallRow`, `WaterfallRowHeader`, `WaterfallIndicator`, `WaterfallCell`, `WaterfallBar` and `WaterfallBarFill` from `@ui-sdk/react-native/waterfall`
- `Calendar`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, `CalendarWeekdays`, `CalendarWeekday`, `CalendarWeeks` and `CalendarDay` (no month or year select) from `@ui-sdk/react-native/calendar`
- `Tree`, `TreeItem`, `TreeItemLabel`, `TreeItemIndicator`, `TreeItemCheckbox`, `TreeGroup` and `TreeItems` from `@ui-sdk/react-native/tree`
- `Listbox`, `ListboxItem`, `ListboxItemIndicator`, `ListboxItemIcon`, `ListboxGroup`, `ListboxGroupLabel`, `ListboxSeparator` and `ListboxItems` from `@ui-sdk/react-native/listbox`

```tsx
import { Text } from "react-native"
import { Switch, SwitchThumb } from "@ui-sdk/react-native/switch"

function AirplaneMode() {
  return (
    <Switch
      aria-label="Airplane mode"
      style={({ checked }) => ({
        width: 52,
        height: 32,
        borderRadius: 16,
        padding: 2,
        backgroundColor: checked ? "#111" : "#ccc",
      })}
    >
      <SwitchThumb
        style={({ checked }) => ({
          width: 28,
          height: 28,
          borderRadius: 14,
          backgroundColor: "#fff",
          transform: [{ translateX: checked ? 20 : 0 }],
        })}
      />
    </Switch>
  )
}
```

State reaches `style`, `children` and `render` as the argument of a function. There are no data attributes or CSS variables on native.

## PopupHost

A menu renders nothing where you put it. `PopupHost` draws it above the app. Wrap your app in one, below its providers, and a menu finds it on its own.

```tsx
import { PopupHost } from "@ui-sdk/react-native/popup-host"

export default function App() {
  return (
    <PopupHost insets={{ top: 47, bottom: 34 }}>
      <Screens />
    </PopupHost>
  )
}
```

- `insets` is the space the system covers, like the notch and the home indicator. Popups keep out of it.
- `exitDuration` keeps a popup mounted for that many milliseconds while it leaves, for an exit you animate.
- Context from above the host reaches a popup. Context from below it doesn't.
- Mount another host inside a native modal screen to cover it.
- A popup with no host renders in place.

## Keyboards

Arrow keys, typeahead and shortcuts need a hardware keyboard. On Android, turn on the `enableKeyEvents` feature flag first. iOS has no key path in React Native's core. Touch works everywhere. The steps and the open problems are in [PARITY.md](./PARITY.md).

## What's covered

[PARITY.md](./PARITY.md) compares each component with the web specs case by case, lists the known gaps, and says which components come next.

To add one, read [CONTRIBUTING.md](./CONTRIBUTING.md).
