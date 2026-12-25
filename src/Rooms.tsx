import { useState, type CSSProperties } from 'react'
import { byId, image, type Title } from './data'
import { calm, Shelf } from './ui'

/** The categories in Search: name, light, the genre TMDB calls it, and a still for when nothing popular fits. */
export const rooms = {
  comedy: { name: 'Comedy', light: '#f0a3a8', genre: 'Comedy', still: 'budapest' },
  thriller: { name: 'Thriller', light: '#8fae72', genre: 'Thriller', still: 'parasite', moviesOnly: true },
  romance: { name: 'Romance', light: '#e58f7b', genre: 'Romance', still: '', moviesOnly: true },
  horror: { name: 'Horror', light: '#c9553f', genre: 'Horror', still: 'get-out', moviesOnly: true },
  scifi: { name: 'Sci-fi', light: '#86b7cf', genre: 'Sci-fi', still: 'arrival' },
  anime: { name: 'Anime', light: '#7fc4b4', genre: '', still: 'spirited-away' },
  animation: { name: 'Animation', light: '#b78be0', genre: '', still: 'spider-verse' },
  action: { name: 'Action', light: '#e0a35c', genre: 'Action', still: 'dune' },
  drama: { name: 'Drama', light: '#d9ad65', genre: 'Drama', still: 'whiplash' },
  documentary: { name: 'Documentary', light: '#9cc29a', genre: 'Documentary', still: '' },
}
export type Room = keyof typeof rooms
export const roomOf = (name: string | null) => (name && Object.hasOwn(rooms, name) ? (name as Room) : undefined)

/** One film for each door, never the same one twice. */
function stills(popular: Title[]) {
  const used = new Set<string>()
  return Object.fromEntries(Object.entries(rooms).map(([key, r]) => {
    const free = popular.filter((x) => r.genre && x.scene && !used.has(x.id))
    const t = free.find((x) => x.genres[0] === r.genre) ?? free.find((x) => !r.still && x.genres.includes(r.genre)) ?? byId(r.still)
    if (t) used.add(t.id)
    return [key, t?.scene ?? null]
  })) as Record<Room, string | null>
}

const Still = ({ path }: { path: string | null }) => path && <img src={image(path, 'w300')} alt="" onError={(e) => { e.currentTarget.hidden = true }} />

/** A row of doors to screening rooms, with the film still glowing through the glass. */
export function Corridor({ popular, only, onOpen }: { popular: Title[]; only?: Room[]; onOpen: (room: Room) => void }) {
  const [opening, setOpening] = useState<Room>()
  const scene = stills(popular)
  function open(room: Room) {
    if (opening) return
    if (calm()) return onOpen(room)
    setOpening(room)
    setTimeout(() => onOpen(room), 230)
  }
  return (
    <section className="corridor">
      <h2>Choose a category</h2>
      <Shelf label="Categories">
        {(only ?? (Object.keys(rooms) as Room[])).map((key) => (
          <button key={key} style={{ '--light': rooms[key].light } as CSSProperties} className={`door-to ${opening === key ? 'opening' : ''}`} onClick={() => open(key)}>
            <span className="leaf"><Still path={scene[key]} /><b>{rooms[key].name}</b></span>
          </button>
        ))}
      </Shelf>
    </section>
  )
}

export function RoomHead({ room, popular, onLeave }: { room: Room; popular: Title[]; onLeave: () => void }) {
  return (
    <div className="room-head" style={{ '--light': rooms[room].light } as CSSProperties}>
      <Still path={stills(popular)[room]} />
      <h2>{rooms[room].name}</h2>
      <button className="btn" onClick={onLeave}>All categories</button>
    </div>
  )
}
