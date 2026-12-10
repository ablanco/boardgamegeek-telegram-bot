# boardgamegeek-telegram-bot

[![Maintainability](https://api.codeclimate.com/v1/badges/36c939290fced6604834/maintainability)](https://codeclimate.com/github/ablanco/boardgamegeek-telegram-bot/maintainability)

A Telegram bot for finding and sharing BoardGameGeek games and expansions from any chat.

## Use the bot in Telegram

Type `@the_bgg_bot` followed by a game name, for example `@the_bgg_bot Azul`.
Select a result to send a message with the game's rating, player count, play time,
and a link to its BoardGameGeek page.

![Selecting and sharing a game from Telegram inline results](https://i.imgur.com/17EBjFn.gif)

[![Powered by BGG](powered_by_BGG_01_SM.png)](https://boardgamegeek.com/)

## Development

The bot runs on Node.js 18.2 or newer. Use Node.js 24 or newer for development
so you can run ESLint.

```sh
npm ci
npm test
./node_modules/.bin/eslint index.js src test
```

The unit tests cover Telegram handlers and inline lookup. They run offline and
require no credentials.

## Run your own bot

1. Install the dependencies with `npm ci`.
2. Create a Telegram bot with `@BotFather` and save its token. Send `/setinline`
   to `@BotFather` to enable inline queries for your bot. [Telegram inline bot guide](https://core.telegram.org/bots/inline)
3. Set `bggClient.authorizationKey` in your local copy of `src/settings.js` to
   your BoardGameGeek API token. Keep the token out of Git commits. [BoardGameGeek XML API guide](https://boardgamegeek.com/using_the_xml_api)
4. Start the bot from the repository root in Bash.

    ```bash
    read -rsp 'Telegram bot token: ' telegram_bot_token
    printf '\n'
    BGG_TELEGRAM_BOT_TOKEN="$telegram_bot_token" node index.js
    ```

5. In a Telegram chat, type your bot's username followed by a space. An empty
   query should show no results. Add a game name such as `Azul`, then select a
   result to check the shared message.

The bot polls Telegram for updates. It also serves a plain-text usage message
over HTTP on port `8000`. Set `PORT` to use a different HTTP port.

For startup and inline lookup details, see [Architecture](ARCHITECTURE.md).

## License

[MIT](LICENSE) © 2016 Alejandro Blanco.
