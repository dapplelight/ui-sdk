# Adding a component to the native renderer

Every component follows the same steps. Switch is the model: copy `src/switch.tsx` and `test/switch.test.tsx`. `PARITY.md` lists what is done, what is next and what needs a native design first.

## Steps

1. **Pick a row** in the component table in `PARITY.md` marked next. For one marked needs native design, open an issue first.
2. **Read the web version.** `packages/react/src/<name>.tsx` says which slots become parts and with which tags. `packages/core/src/components/<name>` has the primitive.
3. **Copy Switch.** Create `src/<name>.tsx`. Call `createParts(primitive, { root: Pressable, ... })` with a native component per slot, in place of the web's tags. Export each part as a named const with JSDoc and `@stable` or `@experimental`, then the types the React file re-exports.
4. **Add the entry** to `exports` and `publishConfig.exports` in `package.json`.
5. **Map what the DOM gave you.** The adapter turns `attrs()` into native props (`src/native-props.ts`): `role`, supported `aria-*` props, `accessibilityState`, `nativeID`, `focusable`, `display: none` for `hidden`. Everything else is dropped: `data-*`, `type`, `aria-controls`. State reaches a part through `render`, `style` and `children` as functions of state. If a component needs an attribute that is dropped, add it to `native-props.ts` with a test.
6. **Write the parity test.** Copy `test/switch.test.tsx`. Take each case of `tests/specs/<name>.spec.ts` and replay it with `press`, `pressKey` and `fire` from `test/helpers.tsx`. Assert `accessibilityState`, `role` and what render functions receive. Keep the spec's titles. Mark a case skipped with a reason, never delete it.
7. **Update `PARITY.md`:** the case table for the component, and its row in the component table.
8. **Add the fixture** to the native playground: one line per row in `apps/playground-native/src/registry.ts`, in the form `component: "<name>", name: "<fixture name>"`. The playground app isn't in the repo yet, so until it lands this step is the parity test alone.
9. **Run the gates:** `pnpm test` and `pnpm typecheck` in `packages/react-native`, then `pnpm lint` and `pnpm format` at the root. Run the unslop skill on your diff.

## Rules the adapter keeps

- No `@ui-sdk/core/internal/*` imports, only `@ui-sdk/core/renderer` and public entries.
- Core runs against a stand-in for the DOM element (`src/host-element.ts`). If core reads something it lacks, add it there, not a global `document`. A global `document` would turn on every browser-only branch in core.
- Presses report `touch` and keys report `keyboard`. Keys come from hardware keyboards only, so a behavior that needs one must have a press path.
- A part's style and children functions take the part's state, not `Pressable`'s `pressed`.
- Popups have no top layer. A popup part renders through `renderPopup` into a `PopupHost`, on the native popup driver. Copy `src/menu.tsx`.
- A core change is its own commit, tiny, with a test that fails without it.
