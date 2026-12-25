# WatchLater

Keep a list of movies and series, share it with friends, and vote on what to watch tonight.

**Try it:** https://ramadhanadam.github.io/watchlater-app/

This is an early version. Accounts, friends, search and your own list are real. The film club and its votes are still samples. Without an account you see 12 sample titles, and your list stays in your browser.

## Friends

Everyone gets a friend ID to share. You see each other only after the other person accepts. Nobody can search for people, and nobody sees your email. The rules are in `supabase/migrations`.

## Search and your list

Search asks `supabase/functions/tmdb`, a small server function that asks TMDB. It keeps the TMDB token off the page and only answers people who are logged in. Your list and ratings are saved to your account, and only you can see them.

## How the vote works

1. Everyone suggests up to two titles.
2. Everyone crosses one out. At least two always stay.
3. Everyone votes once. A tie is settled by chance.

## Next

- Groups with your real friends
- Where to stream it in your country

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the voting rules, the movies on the table, the login messages and the search function. `npm run build` makes the site in `dist`.

Every push to `main` publishes to GitHub Pages.

## Credit

Posters and pictures come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
