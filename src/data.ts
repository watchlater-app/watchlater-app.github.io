// Sample titles and friends for the design stage. TMDB and Supabase replace this file later.

export type Art = 'sun' | 'rings' | 'slabs' | 'door' | 'waves' | 'dots'

export interface Title {
  id: string
  title: string
  year: number
  kind: 'Movie' | 'Series'
  minutes?: number
  genres: string[]
  overview: string
  /** TMDB image paths. */
  poster: string
  scene: string
  /** Drawn stand-in, shown while the poster loads or if it fails. */
  art: Art
  colors: [string, string, string]
  ink: string
}

export const titles: Title[] = [
  { id: 'inception', title: 'Inception', year: 2010, kind: 'Movie', minutes: 148, genres: ['Sci-fi', 'Thriller'], poster: '/ljsZTbVsrQSqZgWeep2B1QiDKuh.jpg', scene: '/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg', art: 'door', colors: ['#14263a', '#3f7396', '#d8e6ee'], ink: '#f4f8fa', overview: 'A thief who steals secrets from dreams is asked to do the opposite: plant an idea so deep that its owner believes it was always there.' },
  { id: 'arrival', title: 'Arrival', year: 2016, kind: 'Movie', minutes: 116, genres: ['Sci-fi', 'Drama'], poster: '/pEzNVQfdzYDzVK0XqxERIw2x2se.jpg', scene: '/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg', art: 'rings', colors: ['#d9dcd8', '#6d7672', '#1d2322'], ink: '#141918', overview: 'Twelve silent ships appear around the world. A linguist has to learn how the visitors write before someone decides to shoot.' },
  { id: 'spirited-away', title: 'Spirited Away', year: 2001, kind: 'Movie', minutes: 125, genres: ['Animation', 'Fantasy'], poster: '/jUo8cNmU400WtZiJss45HNXlQ2e.jpg', scene: '/mSDsSDwaP3E7dEfUPWy4J0djt4O.jpg', art: 'waves', colors: ['#8a1f2b', '#e2634a', '#f6cf8b'], ink: '#fff5e4', overview: 'A sulky ten-year-old wanders into a bathhouse for spirits and must work there to win back her parents and her own name.' },
  { id: 'whiplash', title: 'Whiplash', year: 2014, kind: 'Movie', minutes: 107, genres: ['Drama', 'Music'], poster: '/7fn624j5lj3xTme2SgiLCeuedmO.jpg', scene: '/fRGxZuo7jJUWQsVg9PREb98Aclp.jpg', art: 'slabs', colors: ['#17120c', '#a8741d', '#f0c04f'], ink: '#fbe9bd', overview: 'A young drummer wants to be one of the greats. His teacher will do anything to find out whether he can be.' },
  { id: 'budapest', title: 'The Grand Budapest Hotel', year: 2014, kind: 'Movie', minutes: 100, genres: ['Comedy', 'Adventure'], poster: '/eWdyYQreja6JGCzqHWXpWHDrrPo.jpg', scene: '/xHDynIimfsgj0ZOs0j5ma8v1vmM.jpg', art: 'sun', colors: ['#f3b9c1', '#fbe6dc', '#a8385a'], ink: '#6d1735', overview: 'A legendary concierge and his lobby boy run from a murder charge with a stolen painting under one arm.' },
  { id: 'interstellar', title: 'Interstellar', year: 2014, kind: 'Movie', minutes: 169, genres: ['Sci-fi', 'Drama'], poster: '/yQvGrMoipbRoddT0ZR8tPoR7NfX.jpg', scene: '/8sNiAPPYU14PUepFNeSNGUTiHW.jpg', art: 'rings', colors: ['#0b0d14', '#c98a3a', '#f5dba4'], ink: '#f8ecd2', overview: 'With crops dying on Earth, a former pilot leaves his children behind to look for another home on the far side of a wormhole.' },
  { id: 'parasite', title: 'Parasite', year: 2019, kind: 'Movie', minutes: 132, genres: ['Thriller', 'Comedy'], poster: '/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg', scene: '/hiKmpZMGZsrkA3cdce8a7Dpos1j.jpg', art: 'door', colors: ['#2f4a33', '#8fae72', '#eee6b8'], ink: '#f7f4dc', overview: 'One by one, a broke family talks its way into jobs in a rich household. Then the doorbell rings on a stormy night.' },
  { id: 'dune', title: 'Dune', year: 2021, kind: 'Movie', minutes: 155, genres: ['Sci-fi', 'Adventure'], poster: '/v1tRXZ4JtD2Iv6fjkPvT4GiwslV.jpg', scene: '/fAccm71iLrz8MTZ5ite2hgWV7I4.jpg', art: 'waves', colors: ['#e3b27a', '#c27a3f', '#6f3a1f'], ink: '#3a1c0d', overview: 'A noble family is sent to rule the desert planet everyone wants. Their son keeps dreaming of the people who already live there.' },
  { id: 'spider-verse', title: 'Into the Spider-Verse', year: 2018, kind: 'Movie', minutes: 117, genres: ['Animation', 'Action'], poster: '/iiZZdoQBEYBv6id8su7ImL0oCbD.jpg', scene: '/1ntePsIqeklfmrQJqZPncCydsqY.jpg', art: 'dots', colors: ['#1b1147', '#ec2f6b', '#34d0e6'], ink: '#ffffff', overview: 'Miles is still learning to be Spider-Man when several others turn up, each from a different universe and each with advice.' },
  { id: 'get-out', title: 'Get Out', year: 2017, kind: 'Movie', minutes: 104, genres: ['Horror', 'Thriller'], poster: '/tFXcEccSQMf3lfhfXKSU9iRBpa3.jpg', scene: '/bBQHALHRAaaORlPNXv7fNcRXYdx.jpg', art: 'slabs', colors: ['#e9ebec', '#9aa4aa', '#23282b'], ink: '#15191b', overview: 'Meeting the girlfriend’s parents is awkward enough. By the second day, Chris is sure that something in the house is badly wrong.' },
  { id: 'severance', title: 'Severance', year: 2022, kind: 'Series', genres: ['Sci-fi', 'Mystery'], poster: '/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg', scene: '/ixgFmf1X59PUZam2qbAfskx2gQr.jpg', art: 'dots', colors: ['#cfe3df', '#4f8f88', '#17413d'], ink: '#0e2f2c', overview: 'Office workers have their memories split in two. The self at work has never seen the outside, and is starting to ask about it.' },
  { id: 'dark', title: 'Dark', year: 2017, kind: 'Series', genres: ['Mystery', 'Sci-fi'], poster: '/wiiyc3m6HKaQhFBYeuM7ySCNQsG.jpg', scene: '/3jDXL4Xvj3AzDOF6UH1xeyHW8MH.jpg', art: 'sun', colors: ['#10161a', '#b99a3e', '#2f3f3a'], ink: '#efe6c6', overview: 'A boy goes missing in a small German town, and the search leads four families into a cave where time does not run straight.' },
]

/** Images come straight from TMDB's image server, at the smallest size that fits. */
export const image = (path: string, size: 'w342' | 'w500' | 'w780' | 'w1280') => `https://image.tmdb.org/t/p/${size}${path}`

export const byId = (id: string) => titles.find((t) => t.id === id)

export interface Friend {
  id: string
  name: string
  color: string
}

export const ME = 'me'

export const friends: Friend[] = [
  { id: 'faith', name: 'Faith', color: '#e58f7b' },
  { id: 'ayman', name: 'Ayman', color: '#7ca6c7' },
  { id: 'ndaba', name: 'Ndaba', color: '#9cc29a' },
  { id: 'salah', name: 'Salah', color: '#b9a5dc' },
]

/** What the sample friends suggest: five movies between them, all different from the round before. */
export function picksFor(round: number): Record<string, string[]> {
  const [a, b, c, d, e] = Array.from({ length: 5 }, (_, i) => titles[(round * 5 + i + 2) % titles.length]!.id) as [string, string, string, string, string]
  return { faith: [a, b], ayman: [c, d], ndaba: [e, a], salah: [c, e] }
}

export const groupName = 'Friday film club'
