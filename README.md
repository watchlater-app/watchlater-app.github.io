# WatchLater

Keep a list of movies and series, share it with friends, and vote on what to watch tonight.

**Try it:** https://ramadhanadam.github.io/watchlater-app/

This is an early design preview. The 12 titles, the friends and their votes are samples, and anything you change is saved only in your browser.

## How the vote works

1. Everyone suggests up to two titles.
2. Everyone crosses one out. At least two always stay.
3. Everyone votes once. A tie is settled by chance.

## Next

- Accounts and shared groups (Supabase)
- Search for any movie or series (TMDB)
- Where to stream it in your country

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the voting rules. `npm run build` makes the site in `dist`.

Every push to `main` publishes to GitHub Pages.

## Credit

Posters and pictures come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
