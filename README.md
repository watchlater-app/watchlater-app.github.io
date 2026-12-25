# WatchLater

Keep a list of movies and series, share it with friends, and vote on what to watch tonight.

**[Open WatchLater](https://ramadhanadam.github.io/watchlater-app/)**

![The home page, with this week's popular movies on the table](docs/home.jpg)

| Find something | See where to watch it |
| --- | --- |
| ![Search, with popular movies and series](docs/search.jpg) | ![A movie page for Inception](docs/movie.jpg) |

## What it does

- **Your list:** save movies and series, mark what you've watched and rate it. Only you can see it.
- **Where to watch:** every movie shows the services that have it, free ones first. New ones help you find a cinema.
- **Groups:** send friends an invite link and share one list, up to ten people.
- **Movie night:** choose together, without the endless "I don't mind, you pick".

## How a movie night works

1. Everyone suggests a movie or two.
2. Everyone can cross one out, until two are left.
3. Everyone votes. A tie is settled by chance.

Nobody has to be online at the same time, and nobody sees the votes early.

## Run it yourself

```bash
npm install
npm run dev
```

It is made with React and TypeScript. [Supabase](https://supabase.com/) keeps the accounts, lists and votes, and [TMDB](https://www.themoviedb.org/) provides the movies. `npm test` runs the tests, and every push to `main` publishes the site.

## Credits

Posters and pictures come from [TMDB](https://www.themoviedb.org/), and streaming information from [JustWatch](https://www.justwatch.com/). This product uses the TMDB API but is not endorsed or certified by TMDB.

The code is under the [MIT license](LICENSE). Movie posters and pictures belong to their owners.
