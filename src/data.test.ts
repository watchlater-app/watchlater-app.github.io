import { expect, test } from 'vitest'
import { picksFor } from './data'
import { candidates } from './vote'

test('the table has five movies and none repeat from the round before', () => {
  for (let round = 0; round < 24; round++) {
    const now = candidates(picksFor(round))
    expect(now).toHaveLength(5)
    expect(candidates(picksFor(round + 1)).filter((id) => now.includes(id))).toEqual([])
  }
})
