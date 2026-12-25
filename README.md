# WatchLater

Keep a list of movies and series, and suggest one to a friend with a note on why they'd like it.

**[Open WatchLater](https://watchlater-app.github.io/)**

![Home, with a series a friend suggested and a note on why](docs/home.jpg)

| Everything you watched | Your stats |
| --- | --- |
| ![The watched page, with five-star titles shown larger](docs/watched.jpg) | ![The stats page, with top rated titles held like cards](docs/stats.jpg) |

## What it does

- **Your list:** save movies and series, mark what you've watched and rate it. Only you can see it.
- **Where to watch:** every movie shows the services that have it, free ones first. New ones help you find a cinema.
- **Suggest to a friend:** pick a movie or series, pick a friend, say why. It arrives on their Home like a postcard.
- **Your collection:** everything you watched, with stars, made for hundreds of titles.
- **Stats:** your numbers and top rated titles. Private until you show friends.
- **Alerts:** if you want, a message on your device when a friend suggests something or wants to add you.

## How suggesting works

1. Your friend sees the movie, your name and your note.
2. They choose **Add to my list**, **Seen it** or **Not for me**.
3. You see if they added or watched it. A "Not for me" stays private.

Only people who accepted you as a friend can get your suggestions, or send you theirs.

## Run it yourself

```bash
npm install
npm run dev
```

It is made with React and TypeScript. [Supabase](https://supabase.com/) keeps the accounts, lists and suggestions, and [TMDB](https://www.themoviedb.org/) provides the movies. `npm test` runs the tests, and every push to `main` publishes the site.

## Credits

Posters and pictures come from [TMDB](https://www.themoviedb.org/), and streaming information from [JustWatch](https://www.justwatch.com/). This product uses the TMDB API but is not endorsed or certified by TMDB.

The code is under the [MIT license](LICENSE). Movie posters and pictures belong to their owners.
