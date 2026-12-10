# Architecture

The bot lets Telegram users search BoardGameGeek (BGG) from a chat and share a game or expansion as a formatted message. It fetches BGG data on demand and keeps it in memory while assembling the reply.

## Runtime

[`Procfile`](Procfile) starts `node index.js`. [`index.js`](index.js) creates the Telegram bot and configures the inline lookup with a BGG adapter and `maxResults`. It registers the handlers from [`src/bggBot.js`](src/bggBot.js) and starts polling. `/start` and `/help` send instructions for inline use. The `inline_query` handler passes the query to the lookup and sends the returned articles to Telegram. Polling can continue while lookup is pending.

The same process runs an HTTP server on `0.0.0.0` using `PORT` or `8000`. It responds with a plain-text usage message.

The bot requires Node.js 18.2 or newer. To install development dependencies and run ESLint, use Node.js 20.19 or later on the 20.x line, 22.13 or later on the 22.x line, or 24 and above.

## Inline query flow

[`src/inlineLookup.js`](src/inlineLookup.js) exports `createInlineLookup({ bgg, maxResults })`. The factory returns an async `lookup(query)` that produces Telegram articles. Offline tests supply an adapter with scripted `search(query)` and `getGameDetails(id)` responses. The production adapter in `index.js` delegates to `bgg-xml-api-client`.

1. **Normalize.** Trim and lowercase the query. A blank query gets an empty Telegram answer without calling BGG.
2. **Search and shortlist.** The adapter uses `getBggSearch` to search for board games and expansions. The lookup accepts a single `response.item` or an array, drops entries without a BGG ID, builds display titles with the publication year when available, and prioritizes titles where the query appears earliest. It applies `maxResults` before fetching details.
3. **Fetch and render.** The lookup fetches details for each shortlisted game in parallel. The adapter uses `getBggThing` with `stats: 1`. The lookup reads `response.item` and builds the Markdown message from the primary name, designers, rank, rating, weight, publication year, player counts, play time, and BGG link. The “Best” player count comes from the `suggested_numplayers` poll and uses the count with the most “Best” votes.
4. **Return articles.** Successful detail responses produce articles in shortlist order. Each Telegram article has a separate result ID, a title, a thumbnail, and a description truncated to 100 characters. `input_message_content` carries both the Markdown message and its parse mode.

An absent search `item` or a rejected search is logged and answered with an empty list. The lookup omits games without usable details. Entries that share a BGG ID use the first usable details for that ID in shortlist order and keep their own titles and article IDs.

## Configuration

[`src/settings.js`](src/settings.js) reads the Telegram token from `BGG_TELEGRAM_BOT_TOKEN` and contains `maxResults` and `bggClient.authorizationKey`. The BGG key defaults to an empty string. Set it in `src/settings.js` in your local checkout for live BGG requests. Both search and detail calls pass the same `settings.bggClient` options to `bgg-xml-api-client`.
