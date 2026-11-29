import * as React from "react"
import { Pressable } from "react-native"
import {
  Menu,
  MenuCheckboxItem,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
  type MenuProps,
} from "../src/menu"
import { PopupHost } from "../src/popups/popup-host"
import { windowRects } from "./react-native-stub"

// Marks the part highlighted, since `highlighted` has no native form.
const mark = (props: any, state: { highlighted: boolean }) => (
  <Pressable {...props} data-highlighted={state.highlighted ? "" : undefined} />
)

function Item({ name, ...props }: { name: string; [name: string]: any }) {
  return (
    <MenuItem
      value={name}
      aria-label={name}
      render={mark}
      {...(props as object)}
    >
      {name}
    </MenuItem>
  )
}

type FileMenuProps = Omit<MenuProps, "children"> & {
  log?: string[]
  host?: React.ComponentProps<typeof PopupHost>
}

function FileMenu({ log = [], host, ...menu }: FileMenuProps) {
  const note = (message: string) => () => log.push(message)
  return (
    <PopupHost {...host}>
      <Menu {...menu}>
        <MenuTrigger aria-label="File">Open file menu</MenuTrigger>
        <MenuContent aria-label="File menu">
          <Item name="New" onSelect={note("new")} />
          <Item name="Open" onSelect={note("open")} />
          <Item name="Export" disabled onSelect={note("export")} />
          <MenuSeparator />
          <MenuGroup aria-label="Recent">
            <MenuGroupLabel>Recent</MenuGroupLabel>
            <Item name="Report" onSelect={note("report")} />
          </MenuGroup>
          <MenuCheckboxItem
            value="autosave"
            aria-label="Autosave"
            render={mark}
            onCheckedChange={(on) => log.push(`autosave:${on}`)}
          >
            Autosave
          </MenuCheckboxItem>
          <MenuRadioGroup
            name="size"
            defaultValue="small"
            onValueChange={(value) => log.push(`size:${value}`)}
          >
            <MenuRadioItem value="small" aria-label="Small" render={mark}>
              Small
            </MenuRadioItem>
            <MenuRadioItem value="large" aria-label="Large" render={mark}>
              Large
            </MenuRadioItem>
          </MenuRadioGroup>
          <MenuSub>
            <MenuSubTrigger aria-label="Share">Share</MenuSubTrigger>
            <MenuSubContent aria-label="Share menu">
              <Item name="Email" onSelect={note("email")} />
              <MenuSub>
                <MenuSubTrigger aria-label="More">More</MenuSubTrigger>
                <MenuSubContent aria-label="More menu">
                  <Item name="Deep" onSelect={note("deep")} />
                </MenuSubContent>
              </MenuSub>
              <Item name="Link" onSelect={note("link")} />
            </MenuSubContent>
          </MenuSub>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
}

// Where the trigger and the menus sit in the window, so placement has something to measure.
function layOut(rects: Record<string, [number, number, number, number]> = {}) {
  windowRects.clear()
  windowRects.set("File", { x: 20, y: 40, width: 80, height: 30 })
  for (const [name, [x, y, width, height]] of Object.entries(rects)) {
    windowRects.set(name, { x, y, width, height })
  }
}

export { FileMenu, Item, layOut, mark }
