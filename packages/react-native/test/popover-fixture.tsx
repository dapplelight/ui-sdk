import * as React from "react"
import { Pressable, Text, TextInput } from "react-native"
import { popoverFixture as fixture } from "../../../tests/fixtures/popover"
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  type PopoverProps,
} from "../src/popover"
import { PopupHost } from "../src/popups/popup-host"
import { windowRects } from "./recorders"

type ProfileProps = Omit<PopoverProps, "children"> & {
  log?: string[]
  host?: React.ComponentProps<typeof PopupHost>
  content?: Partial<React.ComponentProps<typeof PopoverContent>>
  children?: React.ReactNode
}

function Profile({
  log = [],
  host,
  content,
  children,
  ...popover
}: ProfileProps) {
  return (
    <PopupHost {...host}>
      <Popover {...popover}>
        <PopoverTrigger aria-label={fixture.trigger}>
          <Text>{fixture.trigger}</Text>
        </PopoverTrigger>
        <PopoverContent aria-label={fixture.title} {...content}>
          <PopoverTitle aria-label="title">{fixture.title}</PopoverTitle>
          <PopoverDescription aria-label="description">
            {fixture.description}
          </PopoverDescription>
          <TextInput
            aria-label={fixture.field}
            defaultValue={fixture.defaultValue}
          />
          <Pressable
            role="button"
            aria-label={fixture.action}
            onPress={() => log.push("save")}
          >
            <Text>{fixture.action}</Text>
          </Pressable>
          <PopoverClose aria-label={fixture.close}>
            <Text>{fixture.close}</Text>
          </PopoverClose>
          {children}
        </PopoverContent>
      </Popover>
    </PopupHost>
  )
}

const layOut = () => {
  windowRects.clear()
  windowRects.set(fixture.trigger, { x: 20, y: 100, width: 120, height: 40 })
}

export { layOut, Profile }
