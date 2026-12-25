export interface Service {
  name: string
  logo: string | null
  countries: string[]
  /** Shops that sell it as an extra, such as Amazon. */
  through?: string[]
}

/** JustWatch lists every plan and every shop as a service of its own. This gives the name people know. */
export function plainName(full: string) {
  const shop = full.match(/ (Amazon|Apple TV|Roku)(?: Premium)? Channel$/i)
  const name = (shop ? full.slice(0, shop.index) : full)
    .replace(/(?: Basic| Standard)? with Ads$/i, '')
    .replace(/^(Paramount(?:\+| Plus)) (?:Essential|Premium)$/i, '$1')
    .replace(/ Plus$/i, '+')
  return { name, shop: shop?.[1] }
}

const key = (name: string) => name.toLowerCase().replaceAll(' ', '')

/** Each service once, with the countries of all its plans together. */
export function oncePerService(list: Service[]): Service[] {
  const found = new Map<string, Service & { through: string[]; plain: boolean }>()
  for (const x of list) {
    const { name, shop } = plainName(x.name)
    const plain = name === x.name
    const one = found.get(key(name))
    if (!one) {
      found.set(key(name), { name, logo: x.logo, countries: [...x.countries], through: shop ? [shop] : [], plain })
      continue
    }
    one.countries = [...new Set([...one.countries, ...x.countries])]
    if (shop && !one.through.includes(shop)) one.through.push(shop)
    // The service's own logo is better than the one a shop puts on it.
    if (plain && !one.plain) Object.assign(one, { name, logo: x.logo ?? one.logo, plain })
  }
  return [...found.values()].map(({ plain: _, ...x }) => x).sort((a, b) => b.countries.length - a.countries.length)
}
