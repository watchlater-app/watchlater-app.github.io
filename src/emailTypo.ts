const common = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com']

/** How many letters to add, remove, change or swap to get from one word to the other. */
function apart(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j)))
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + Number(a[i - 1] !== b[j - 1]))
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1)
  }
  return d[a.length]![b.length]!
}

/** Real addresses that only look like a mistake. */
const real = ['ymail.com', 'gmx.com', 'mail.com', 'email.com']

/** The address someone probably meant, or nothing. A mistyped email can never get a code for a new password. */
export function meant(email: string): string | undefined {
  const [name, host, more] = email.trim().toLowerCase().split('@')
  if (!name || !host || more !== undefined || common.includes(host) || real.includes(host)) return
  const close = common.find((c) => apart(host, c) <= (host.length > 6 ? 2 : 1) && host[0] === c[0])
  return close && `${email.trim().split('@')[0]}@${close}`
}
