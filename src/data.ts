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
  art: Art
  colors: [string, string, string]
  ink: string
}

export const titles: Title[] = [
  { id: 'inception', title: 'Inception', year: 2010, kind: 'Movie', minutes: 148, genres: ['Sci-fi', 'Thriller'], art: 'door', colors: ['#14263a', '#3f7396', '#d8e6ee'], ink: '#f4f8fa', overview: 'A thief who steals secrets from dreams is asked to do the opposite: plant an idea so deep that its owner believes it was always there.' },
  { id: 'arrival', title: 'Arrival', year: 2016, kind: 'Movie', minutes: 116, genres: ['Sci-fi', 'Drama'], art: 'rings', colors: ['#d9dcd8', '#6d7672', '#1d2322'], ink: '#141918', overview: 'Twelve silent ships appear around the world. A linguist has to learn how the visitors write before someone decides to shoot.' },
  { id: 'spirited-away', title: 'Spirited Away', year: 2001, kind: 'Movie', minutes: 125, genres: ['Animation', 'Fantasy'], art: 'waves', colors: ['#8a1f2b', '#e2634a', '#f6cf8b'], ink: '#fff5e4', overview: 'A sulky ten-year-old wanders into a bathhouse for spirits and must work there to win back her parents and her own name.' },
  { id: 'whiplash', title: 'Whiplash', year: 2014, kind: 'Movie', minutes: 107, genres: ['Drama', 'Music'], art: 'slabs', colors: ['#17120c', '#a8741d', '#f0c04f'], ink: '#fbe9bd', overview: 'A young drummer wants to be one of the greats. His teacher will do anything to find out whether he can be.' },
  { id: 'budapest', title: 'The Grand Budapest Hotel', year: 2014, kind: 'Movie', minutes: 100, genres: ['Comedy', 'Adventure'], art: 'sun', colors: ['#f3b9c1', '#fbe6dc', '#a8385a'], ink: '#6d1735', overview: 'A legendary concierge and his lobby boy run from a murder charge with a stolen painting under one arm.' },
  { id: 'interstellar', title: 'Interstellar', year: 2014, kind: 'Movie', minutes: 169, genres: ['Sci-fi', 'Drama'], art: 'rings', colors: ['#0b0d14', '#c98a3a', '#f5dba4'], ink: '#f8ecd2', overview: 'With crops dying on Earth, a former pilot leaves his children behind to look for another home on the far side of a wormhole.' },
  { id: 'parasite', title: 'Parasite', year: 2019, kind: 'Movie', minutes: 132, genres: ['Thriller', 'Comedy'], art: 'door', colors: ['#2f4a33', '#8fae72', '#eee6b8'], ink: '#f7f4dc', overview: 'One by one, a broke family talks its way into jobs in a rich household. Then the doorbell rings on a stormy night.' },
  { id: 'dune', title: 'Dune', year: 2021, kind: 'Movie', minutes: 155, genres: ['Sci-fi', 'Adventure'], art: 'waves', colors: ['#e3b27a', '#c27a3f', '#6f3a1f'], ink: '#3a1c0d', overview: 'A noble family is sent to rule the desert planet everyone wants. Their son keeps dreaming of the people who already live there.' },
  { id: 'spider-verse', title: 'Into the Spider-Verse', year: 2018, kind: 'Movie', minutes: 117, genres: ['Animation', 'Action'], art: 'dots', colors: ['#1b1147', '#ec2f6b', '#34d0e6'], ink: '#ffffff', overview: 'Miles is still learning to be Spider-Man when several others turn up, each from a different universe and each with advice.' },
  { id: 'get-out', title: 'Get Out', year: 2017, kind: 'Movie', minutes: 104, genres: ['Horror', 'Thriller'], art: 'slabs', colors: ['#e9ebec', '#9aa4aa', '#23282b'], ink: '#15191b', overview: 'Meeting the girlfriend’s parents is awkward enough. By the second day, Chris is sure that something in the house is badly wrong.' },
  { id: 'severance', title: 'Severance', year: 2022, kind: 'Series', genres: ['Sci-fi', 'Mystery'], art: 'dots', colors: ['#cfe3df', '#4f8f88', '#17413d'], ink: '#0e2f2c', overview: 'Office workers have their memories split in two. The self at work has never seen the outside, and is starting to ask about it.' },
  { id: 'dark', title: 'Dark', year: 2017, kind: 'Series', genres: ['Mystery', 'Sci-fi'], art: 'sun', colors: ['#10161a', '#b99a3e', '#2f3f3a'], ink: '#efe6c6', overview: 'A boy goes missing in a small German town, and the search leads four families into a cave where time does not run straight.' },
]

export const byId = (id: string) => titles.find((t) => t.id === id)

export interface Friend {
  id: string
  name: string
  color: string
  suggests: string[]
}

export const ME = 'me'

export const friends: Friend[] = [
  { id: 'amina', name: 'Amina', color: '#e58f7b', suggests: ['spirited-away', 'budapest'] },
  { id: 'kenji', name: 'Kenji', color: '#7ca6c7', suggests: ['whiplash', 'spider-verse'] },
  { id: 'sara', name: 'Sara', color: '#9cc29a', suggests: ['parasite', 'spirited-away'] },
]

export const groupName = 'Friday film club'
