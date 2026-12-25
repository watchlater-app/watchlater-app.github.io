/** What someone typed or pasted: a friend's ID, a group's invite link, or nothing complete yet. */
export function readId(text: string): { kind: 'friend' | 'group'; code: string } | null {
  const invite = text.trim().match(/(?:^|\/invite\/)([0-9a-f]{32})$/i)
  if (invite?.[1]) return { kind: 'group', code: invite[1].toLowerCase() }
  if (/[^A-Za-z0-9\s-]/.test(text)) return null
  const code = text.replace(/[\s-]/g, '').toUpperCase()
  return code.length === 8 ? { kind: 'friend', code } : null
}
