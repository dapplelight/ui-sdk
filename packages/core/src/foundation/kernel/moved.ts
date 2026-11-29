// Runs `notify` for each value a key left or took, or each entry name that
// changed. Arrays skip their common start and end, since they mostly change
// by a value or two. A value that only moved costs a spare run.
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
