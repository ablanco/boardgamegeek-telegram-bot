# Architecture

The bot lets Telegram users search BoardGameGeek (BGG) from a chat and share a game or expansion as a formatted message. It fetches BGG data on demand and keeps it in memory while assembling the reply.

## Runtime

[`Procfile`](Procfile) starts `node index.js`. [`index.js`](index.js) creates the Telegram bot, registers the handlers from [`src/bggBot.js`](src/bggBot.js), and starts polling. `/start` and `/help` send instructions for inline use. `inline_query` handles game lookup.

The same process runs an HTTP server on `0.0.0.0` using `PORT` or `8000`. It responds with a plain-text usage message.

The bot requires Node.js 18.2 or newer. To install development dependencies and run ESLint, use Node.js 20.19 or later on the 20.x line, 22.13 or later on the 22.x line, or 24 and above.

## Inline query flow

The query handler and `renderGameData` in [`src/bggBot.js`](src/bggBot.js) implement the flow.

1. **Normalize.** Trim and lowercase the query. A blank query gets an empty Telegram answer without calling BGG.
2. **Search and shortlist.** `getBggSearch` searches for board games and expansions. The handler reads `response.item`, drops entries without a BGG ID, builds display titles with the publication year when available, and prioritizes titles where the query appears earliest. It applies `maxResults` before fetching details.
3. **Fetch and render.** `renderGameData` calls `getBggThing` with `stats: 1` for each shortlisted game in parallel. It reads `response.item` and builds the Markdown message from the primary name, designers, rank, rating, weight, publication year, player counts, play time, and BGG link. The “Best” player count comes from the `suggested_numplayers` poll and uses the count with the most “Best” votes.
4. **Answer.** The handler joins details to the shortlist using the BGG ID (`originalId`). Each Telegram article has a separate result ID, a title, a thumbnail, and a description truncated to 100 characters. `input_message_content` holds the Markdown message Telegram sends when the user selects the article.

An absent search `item` or a rejected search is logged and answered with an empty list. Missing or failed detail responses are dropped individually so the remaining articles can still be returned.

## Configuration

[`src/settings.js`](src/settings.js) reads the Telegram token from `BGG_TELEGRAM_BOT_TOKEN` and contains `maxResults` and `bggClient.authorizationKey`. The BGG key defaults to an empty string. Set it in `src/settings.js` in your local checkout for live BGG requests. Both search and detail calls pass the same `settings.bggClient` options to `bgg-xml-api-client`.
