import * as React from "react"
import { View } from "react-native"
import { afterEach, expect, test } from "vitest"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  useFieldControl,
} from "../src/field"
import { cleanup, hostNodes, render } from "./helpers"

afterEach(cleanup)

type Root = Parameters<typeof hostNodes>[0]

const byId = (root: Root, id?: string) =>
  hostNodes(root).find((node) => node.props.nativeID === id)!

const control = (root: Root) =>
  hostNodes(root).find((node) => node.props.testID === "control")!

const text = (root: Root, content: string) =>
  hostNodes(root).find((node) => node.props.children === content)

function Control(props: Record<string, any>) {
  const field = useFieldControl()
  return (
    <View
      testID="control"
      accessibilityHint={field?.disabled ? "disabled" : undefined}
      {...(field ? field.props(props) : props)}
    />
  )
}

function Email({ children }: { children?: React.ReactNode }) {
  return (
    <Field>
      <FieldLabel>Email</FieldLabel>
      <Control />
      <FieldDescription>We never share it</FieldDescription>
      {children}
    </Field>
  )
}

test("the label names the control", async () => {
  const { root } = await render(<Email />)
  const label = text(root, "Email")!
  expect(control(root).props.accessibilityLabelledBy).toEqual([
    label.props.nativeID,
  ])
})

test("names a control that renders after it", async () => {
  const { root, update } = await render(
    <Field>
      <FieldLabel>Email</FieldLabel>
    </Field>
  )
  expect(control(root)).toBeUndefined()
  await update(<Email />)
  const label = text(root, "Email")!
  expect(control(root).props.accessibilityLabelledBy).toEqual([
    label.props.nativeID,
  ])
})

test("a control its author names keeps that name", async () => {
  const { root } = await render(
    <Field>
      <FieldLabel>Email</FieldLabel>
      <Control aria-labelledby="mine" />
    </Field>
  )
  expect(control(root).props.accessibilityLabelledBy).toEqual(["mine"])
})

test("the description is a part of the field with an id", async () => {
  const { root } = await render(<Email />)
  const description = text(root, "We never share it")!
  expect(byId(root, description.props.nativeID)).toBe(description)
})

test("an error shows while the field is invalid", async () => {
  const { root, update } = await render(
    <Email>
      <FieldError>Enter an email</FieldError>
    </Email>
  )
  expect(text(root, "Enter an email")).toBeUndefined()
  await update(
    <Field invalid>
      <FieldLabel>Email</FieldLabel>
      <Control />
      <FieldError>Enter an email</FieldError>
    </Field>
  )
  expect(text(root, "Enter an email")).toBeDefined()
})

test("errors in the page replace the browser's message", async () => {
  const { root } = await render(
    <Field invalid>
      <FieldError>Already taken</FieldError>
      <FieldError match="valueMissing">Required</FieldError>
    </Field>
  )
  expect(text(root, "Already taken")).toBeDefined()
})

test("a field disabled by its options tells its control", async () => {
  const { root } = await render(
    <Field disabled>
      <Control />
    </Field>
  )
  expect(control(root).props.accessibilityHint).toBe("disabled")
})

test("the legend names the group", async () => {
  const { root } = await render(
    <FieldSet>
      <FieldLegend>Account</FieldLegend>
      <FieldGroup testID="group" />
    </FieldSet>
  )
  const legend = text(root, "Account")!
  const set = hostNodes(root).find(
    (node) => node.props.accessibilityLabelledBy
  )!
  expect(set.props.accessibilityLabelledBy).toEqual([legend.props.nativeID])
})

test("a field group has no role", async () => {
  const { root } = await render(<FieldGroup testID="group" />)
  const group = hostNodes(root).find((node) => node.props.testID === "group")!
  expect(group.props.role).toBeUndefined()
})

test("the description describes the group", async () => {
  const { root } = await render(
    <FieldSet>
      <FieldLegend>Account</FieldLegend>
      <FieldDescription>Used to sign in</FieldDescription>
    </FieldSet>
  )
  const description = text(root, "Used to sign in")!
  expect(byId(root, description.props.nativeID)).toBe(description)
})

for (const name of [
  "the description describes the control",
  "clicking the label of a text field focuses it",
  "names the control inside it",
  "checks its control when clicked anywhere",
  "keeps the field's description on its control",
  "keeps the part's data-slot",
  "warns in development only when a label outside a field labels nothing",
  "a description and an error outside a field keep their data-slot",
  "a hidden error outside a field stays hidden whatever display its class gives",
  "an error outside a field follows its match",
  "an error outside a field shows a child that arrives after it",
  "stay hidden until the form tries to submit",
  "show the browser's message when they have no text of their own",
  "count another library's form-associated element inside the field",
  "describe the control while they show",
  "update as the value changes once shown",
  "update as state set from script changes the value once shown",
  "no axe violations with labels wrapping fields",
  "a disabled field set disables the controls inside and leaves them out of the form",
  "enabling it again restores the controls",
  "a field set disabled from the start disables its required fields",
  "fields in a disabled field set mark their parts disabled",
]) {
  test.skip(name, () => {
    // These need a text input or a form, validity, `aria-describedby`, a part outside a Field, `data-*` attributes or a DOM. See PARITY.md.
  })
}
