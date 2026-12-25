# WatchLater

Keep a list of movies and series, share it with friends, and vote on what to watch tonight.

**Try it:** https://ramadhanadam.github.io/watchlater-app/

This is an early version. Accounts and friends are real. The 12 titles, the film club and its votes are still samples, and your list is saved only in your browser.

## Friends

Everyone gets a friend ID to share. You see each other only after the other person accepts. Nobody can search for people, and nobody sees your email. The rules are in `supabase/migrations`.

## How the vote works

1. Everyone suggests up to two titles.
2. Everyone crosses one out. At least two always stay.
3. Everyone votes once. A tie is settled by chance.

## Next

- Groups with your real friends
- Search for any movie or series (TMDB)
- Where to stream it in your country

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the voting rules, the sample movies and the login messages. `npm run build` makes the site in `dist`.

Every push to `main` publishes to GitHub Pages.

## Credit

Posters and pictures come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
