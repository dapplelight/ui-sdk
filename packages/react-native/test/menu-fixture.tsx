import * as React from "react"
import { Pressable, Text } from "react-native"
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
import { windowRects } from "./recorders"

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
      <Text>{name}</Text>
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
        <MenuTrigger aria-label="File">
          <Text>Open file menu</Text>
        </MenuTrigger>
        <MenuContent aria-label="File menu">
          <Item name="New" onSelect={note("new")} />
          <Item name="Open" onSelect={note("open")} />
          <Item name="Export" disabled onSelect={note("export")} />
          <MenuSeparator />
          <MenuGroup aria-label="Recent">
            <MenuGroupLabel>
              <Text>Recent</Text>
            </MenuGroupLabel>
            <Item name="Report" onSelect={note("report")} />
          </MenuGroup>
          <MenuCheckboxItem
            value="autosave"
            aria-label="Autosave"
            render={mark}
            onCheckedChange={(on) => log.push(`autosave:${on}`)}
          >
            <Text>Autosave</Text>
          </MenuCheckboxItem>
          <MenuRadioGroup
            name="size"
            defaultValue="small"
            onValueChange={(value) => log.push(`size:${value}`)}
          >
            <MenuRadioItem value="small" aria-label="Small" render={mark}>
              <Text>Small</Text>
            </MenuRadioItem>
            <MenuRadioItem value="large" aria-label="Large" render={mark}>
              <Text>Large</Text>
            </MenuRadioItem>
          </MenuRadioGroup>
          <MenuSub>
            <MenuSubTrigger aria-label="Share">
              <Text>Share</Text>
            </MenuSubTrigger>
            <MenuSubContent aria-label="Share menu">
              <Item name="Email" onSelect={note("email")} />
              <MenuSub>
                <MenuSubTrigger aria-label="More">
                  <Text>More</Text>
                </MenuSubTrigger>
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

function CasesMenu({
  log,
  expose,
}: {
  log: string[]
  expose?: (set: (value: string) => void) => void
}) {
  const [side, setSide] = React.useState("left")
  expose?.(setSide)
  return (
    <PopupHost>
      <Menu>
        <MenuTrigger aria-label="Edit">
          <Text>Edit</Text>
        </MenuTrigger>
        <MenuContent aria-label="Edit menu">
          <Item
            name="Zoom"
            closeOnSelect={false}
            onSelect={() => log.push("zoom")}
          />
          <Item
            name="Pin"
            onSelect={(event: Event) => {
              log.push("pin")
              event.preventDefault()
            }}
          />
          <MenuCheckboxItem
            value="autosave"
            aria-label="Autosave"
            closeOnSelect
            onCheckedChange={(on) => log.push(`autosave:${on}`)}
          >
            <Text>Autosave</Text>
          </MenuCheckboxItem>
          <MenuCheckboxItem
            value="pinned"
            aria-label="Pinned"
            checked
            onCheckedChange={(on) => log.push(`pinned:${on}`)}
          >
            <Text>Pinned</Text>
          </MenuCheckboxItem>
          <MenuRadioGroup
            name="side"
            value={side}
            onValueChange={(value) => {
              log.push(`side:${value}`)
              setSide(value)
            }}
          >
            <MenuRadioItem value="left" aria-label="Left">
              <Text>Left</Text>
            </MenuRadioItem>
            <MenuRadioItem value="right" aria-label="Right">
              <Text>Right</Text>
            </MenuRadioItem>
          </MenuRadioGroup>
          <MenuSub>
            <MenuSubTrigger aria-label="Locked" disabled>
              <Text>Locked</Text>
            </MenuSubTrigger>
            <MenuSubContent aria-label="Locked menu">
              <Item name="Never" />
            </MenuSubContent>
          </MenuSub>
          <MenuSub loop={false}>
            <MenuSubTrigger aria-label="Zones">
              <Text>Zones</Text>
            </MenuSubTrigger>
            <MenuSubContent aria-label="Zones menu">
              <Item name="East" />
              <Item name="West" />
            </MenuSubContent>
          </MenuSub>
        </MenuContent>
      </Menu>
    </PopupHost>
  )
}

export { CasesMenu, FileMenu, Item, layOut, mark }
