// Runs `notify` for the value a key left and the one it took, for an array,
// for every value that may have joined or left it, and for a plain object,
// for the name of every entry added, removed or changed. A null or undefined
// array or record is an empty one. Arrays mostly change by a value or two in
// place, like a tab panel mounting, so their common start and end are
// skipped, and every value between is notified. One that only moved, or
// that's there twice, costs a spare run.
function eachMoved(
  before: unknown,
  after: unknown,
  notify: (value: unknown) => void
) {
  if (before == null) {
    before = emptyLike(after, before)
  } else if (after == null) {
    after = emptyLike(before, after)
  }
  if (isRecord(before) && isRecord(after)) {
    // Own entries only, so one named like an inherited property, like
    // `constructor`, counts as added or removed. No merged copy of both, since
    // a record can hold an entry per item of a long list.
    for (const name in before) {
      if (
        !Object.hasOwn(after, name) ||
        !Object.is(before[name], after[name])
      ) {
        notify(name)
      }
    }
    for (const name in after) {
      if (!Object.hasOwn(before, name)) {
        notify(name)
      }
    }
    return
  }
  if (!Array.isArray(before) || !Array.isArray(after)) {
    return [before, after].forEach(notify)
  }
  let start = 0
  let end = 0
  while (start < before.length && before[start] === after[start]) {
    start++
  }
  while (
    end < before.length - start &&
    end < after.length - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++
  }
  for (const values of [before, after]) {
    for (let index = start; index < values.length - end; index++) {
      notify(values[index])
    }
  }
}

// Objects made as literals, not arrays, dates or class instances.
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && Object.getPrototypeOf(value) === Object.prototype

const noItems: readonly unknown[] = []
const noEntries: Record<string, unknown> = {}

// What a missing value stands for beside `other`: an empty array or record
// of its shape, or itself beside any other value.
const emptyLike = (other: unknown, missing: unknown) =>
  Array.isArray(other) ? noItems : isRecord(other) ? noEntries : missing

export { eachMoved }
