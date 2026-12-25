export const pretty = (code: string) => `${code.slice(0, 4)}-${code.slice(4)}`

/** What someone sends to a person who isn't here yet. The ID only lets them ask to be friends. */
export const invitation = (code: string, page: string) => `Add me on WatchLater, so we can suggest movies to each other: ${page}\nMy ID is ${pretty(code)}`

/** What someone typed or pasted: a friend's ID, a group's invite link, or nothing complete yet. */
export function readId(text: string): { kind: 'friend' | 'group'; code: string } | null {
  const invite = text.trim().match(/(?:^|\/invite\/)([0-9a-f]{32})$/i)
  if (invite?.[1]) return { kind: 'group', code: invite[1].toLowerCase() }
  // A whole invitation can be pasted too.
  const told = text.match(/\bID is ([A-Z0-9]{4})-([A-Z0-9]{4})\b/i)
  if (told) return { kind: 'friend', code: (told[1]! + told[2]!).toUpperCase() }
  if (/[^A-Za-z0-9\s-]/.test(text)) return null
  const code = text.replace(/[\s-]/g, '').toUpperCase()
  return code.length === 8 ? { kind: 'friend', code } : null
}
