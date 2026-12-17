// 2026-12-17 — columnar store + "pool" abstraction for redemption_rowlevel.parquet
// (~2.2M rows). Replaces keeping 2.2M row OBJECTS and `.filter()`-copying them
// on every filter click (3-10s per click on Overview/Summary, see CLAUDE.md).
//
// Idea: every dimension this app filters or buckets by (Head, Region_Clean,
// RedemptionModeFinal, CardType, ActivationMode, Weekday, YearMonth,
// ActivationYearMonth, Denom, Format, Category, SourceFlag, ActivationCohort)
// has few distinct values, so the file has only ~200K distinct dimension
// tuples ("signatures") across 2.2M rows. We keep, per row, just two ints —
// its signature id and a dense card id — and one small representative object
// per signature. Then:
//   - a filter is evaluated once per SIGNATURE (~200K calls, not 2.2M) into a
//     0/1 table; a "pool" is just that table, no row copies at all;
//   - a bucket predicate is likewise evaluated once per signature;
//   - an exact COUNT(DISTINCT CardNumber) is one typed-array pass over the
//     rows setting bits in a per-counter bitset.
// Predicates receive the signature's representative object, which carries
// the same field names the old row objects had, so existing predicates and
// filter functions work unchanged. Counts are exactly what the old
// Set-of-CardNumber passes returned (cardId <-> CardNumber is 1:1).
import { WEEKEND_DAYS } from './constants'

// Every row-level column any filter/bucket predicate in the app reads.
// Amount/Uptake/ApprovalCode/TransactionDate are never read from this file
// (cube amounts come from redemptionCube.json), so they are not loaded.
export const ROW_DIMS = [
  'YearMonth',
  'Weekday',
  'Region_Clean',
  'RedemptionModeFinal',
  'Head',
  'ActivationMode',
  'ActivationYearMonth',
  'Format',
  'Category',
  'Denom',
  'CardType',
  'SourceFlag',
  'ActivationCohort'
]
export const ROW_COLUMNS = ['CardNumber', ...ROW_DIMS]

export function buildRowStore(rows) {
  const n = rows.length
  const nd = ROW_DIMS.length
  const maps = ROW_DIMS.map(() => new Map())
  const vals = ROW_DIMS.map(() => [])
  const codes = ROW_DIMS.map(() => new Uint16Array(n))
  const cardId = new Int32Array(n)
  const cardMap = new Map()
  for (let i = 0; i < n; i++) {
    const r = rows[i]
    for (let d = 0; d < nd; d++) {
      const v = r[ROW_DIMS[d]]
      let c = maps[d].get(v)
      if (c === undefined) {
        c = vals[d].length
        maps[d].set(v, c)
        vals[d].push(v)
      }
      codes[d][i] = c
    }
    let id = cardMap.get(r.CardNumber)
    if (id === undefined) {
      id = cardMap.size
      cardMap.set(r.CardNumber, id)
    }
    cardId[i] = id
  }
  const radix = vals.map((v) => Math.max(v.length, 1))
  let space = 1
  for (const r of radix) space *= r
  const numericKey = space < Number.MAX_SAFE_INTEGER
  const sigMap = new Map()
  const sig = new Int32Array(n)
  const reps = []
  for (let i = 0; i < n; i++) {
    let key
    if (numericKey) {
      key = 0
      for (let d = 0; d < nd; d++) key = key * radix[d] + codes[d][i]
    } else {
      key = ''
      for (let d = 0; d < nd; d++) key += codes[d][i] + ','
    }
    let s = sigMap.get(key)
    if (s === undefined) {
      s = reps.length
      sigMap.set(key, s)
      const rep = {}
      for (let d = 0; d < nd; d++) rep[ROW_DIMS[d]] = vals[d][codes[d][i]]
      reps.push(rep)
    }
    sig[i] = s
  }
  const cancel = new Uint8Array(reps.length)
  for (let s = 0; s < reps.length; s++) cancel[s] = reps[s].Head === 'Cancellation' ? 1 : 0
  return { n, sig, cardId, cardCount: cardMap.size, reps, D: reps.length, cancel }
}

// A pool = a store plus a 0/1 table over signatures. Immutable.
export class RowPool {
  constructor(store, live) {
    this.store = store
    this.live = live
  }
  // Sub-pool of rows whose representative satisfies `pred` — same name and
  // meaning as Array#filter, so call sites read the same as before.
  filter(pred) {
    const { reps, D } = this.store
    const live = new Uint8Array(D)
    const src = this.live
    for (let s = 0; s < D; s++) if (src[s] && pred(reps[s])) live[s] = 1
    return new RowPool(this.store, live)
  }
  // Distinct values of one field among the pool's rows (cancellation rows
  // included, as the old `rows.map(r => r.Field)` did).
  values(field) {
    const { reps, D } = this.store
    const out = new Set()
    for (let s = 0; s < D; s++) if (this.live[s]) out.add(reps[s][field])
    return [...out]
  }
}

export function makePool(store, pred) {
  const { reps, D } = store
  const live = new Uint8Array(D)
  for (let s = 0; s < D; s++) if (pred(reps[s])) live[s] = 1
  return new RowPool(store, live)
}

// Core: `countWith(pool, C, members)` runs C distinct-card counters in ONE
// pass over the rows. `members(rep, s, push)` calls push(c) for each counter
// the signature belongs to. Cancellation rows never count.
function countWith(pool, C, members) {
  const { store, live } = pool
  const { n, sig, cardId, cardCount, reps, D, cancel } = store
  const counts = new Int32Array(C)
  if (C === 0) return counts
  const off = new Int32Array(D + 1)
  let flat = new Int32Array(Math.max(1024, D))
  let len = 0
  const push = (c) => {
    if (len === flat.length) {
      const bigger = new Int32Array(flat.length * 2)
      bigger.set(flat)
      flat = bigger
    }
    flat[len++] = c
  }
  for (let s = 0; s < D; s++) {
    off[s] = len
    if (live[s] && !cancel[s]) members(reps[s], s, push)
  }
  off[D] = len
  const W = (cardCount + 31) >>> 5
  const bits = new Uint32Array(C * W)
  for (let i = 0; i < n; i++) {
    const s = sig[i]
    const a = off[s]
    const b = off[s + 1]
    if (a === b) continue
    const id = cardId[i]
    const w = id >>> 5
    const m = 1 << (id & 31)
    for (let k = a; k < b; k++) {
      const c = flat[k]
      const x = c * W + w
      if ((bits[x] & m) === 0) {
        bits[x] |= m
        counts[c]++
      }
    }
  }
  return counts
}

export function countDistinct(pool) {
  return countWith(pool, 1, (rep, s, push) => push(0))[0]
}

export function countBuckets(pool, buckets) {
  const counts = countWith(pool, buckets.length, (rep, s, push) => {
    for (let c = 0; c < buckets.length; c++) if (buckets[c].predicate(rep)) push(c)
  })
  return buckets.map((b, c) => ({ key: b.key, count: counts[c] }))
}

// One key per row (e.g. fiscal year): keyFn runs once per signature.
export function countByKey(pool, keyFn) {
  const { reps, D, cancel } = pool.store
  const keyIdx = new Map()
  const keyOf = new Int32Array(D).fill(-1)
  for (let s = 0; s < D; s++) {
    if (!pool.live[s] || cancel[s]) continue
    const k = keyFn(reps[s])
    if (k == null) continue
    let ix = keyIdx.get(k)
    if (ix === undefined) {
      ix = keyIdx.size
      keyIdx.set(k, ix)
    }
    keyOf[s] = ix
  }
  const counts = countWith(pool, keyIdx.size, (rep, s, push) => {
    if (keyOf[s] >= 0) push(keyOf[s])
  })
  return Object.fromEntries([...keyIdx].map(([k, ix]) => [k, counts[ix]]))
}

export function countWeekSlots(pool) {
  const counts = countWith(pool, 2, (rep, s, push) => push(WEEKEND_DAYS.has(rep.Weekday) ? 1 : 0))
  return { Weekday: counts[0], Weekend: counts[1] }
}
