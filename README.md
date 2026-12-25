# WatchLater

Keep a list of movies and series, share it with friends, and vote on what to watch tonight.

**Try it:** https://ramadhanadam.github.io/watchlater-app/

This is an early version. Without an account you see 12 sample titles, and your list stays in your browser.

## Friends

Everyone gets a friend ID to share. Typing one shows the name and character it belongs to, and only the full ID works. You become friends only after the other person accepts. Nobody can search for people, and nobody sees your email. The rules are in `supabase/migrations`.

You can delete your account under You. Your login, list, ratings and friends go with it. Your groups carry on, and movies you shared stay there without your name.

## Groups

Start a group and send its invite link. Up to ten people share a list and choose movies together. Everyone in a group sees the others' names and characters. The owner can make a new link, and the old one stops working.

## Search and your list

Search asks `supabase/functions/tmdb`, a small server function that asks TMDB. It keeps the TMDB token off the page and only answers people who are logged in. Your list and ratings are saved to your account, and only you can see them. One account can search 30 times a minute.

Without a name in mind, look through this week's popular movies and series, or open a category: comedy, thriller, anime and so on. Each movie has its director, cast and trailer, and shows the services that have it, free ones first, and the countries they have it in.

## How the vote works

1. Everyone suggests up to two titles, or one if the group has more than five people.
2. Everyone can cross one out, until two are left.
3. Everyone votes once. A tie is settled by chance.

Nobody has to be there at the same time. Once two people have done a step, anyone can move on, and the app first says who would miss out. The rules run in the database, so nobody can skip a step or see votes early.

## Next

- Resetting a forgotten password

## Run it

```bash
npm install
npm run dev
```

`npm test` checks the voting rules, the movies on the table, the login messages, the country tags and the search function. `npm run build` makes the site in `dist`.

Every push to `main` publishes to GitHub Pages.

## Credit

Streaming information comes from [JustWatch](https://www.justwatch.com/). Posters and pictures come from [TMDB](https://www.themoviedb.org/). This product uses the TMDB API but is not endorsed or certified by TMDB.
