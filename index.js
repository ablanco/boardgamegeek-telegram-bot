// Copyright (c) 2016 Alejandro Blanco <alejandro.b.e@gmail.com>
// MIT License

'use strict';

const http = require('http');
const { Bot } = require('node-telegram-bot-api');
const bggClient = require('bgg-xml-api-client');
const registerHandlers = require('./src/bggBot');
const createInlineLookup = require('./src/inlineLookup');
const settings = require('./src/settings');

const bgg = {
    search(query) {
        return bggClient.getBggSearch(
            { query, type: ['boardgame', 'boardgameexpansion'] },
            settings.bggClient
        );
    },
    getGameDetails(id) {
        return bggClient.getBggThing({ id, stats: 1 }, settings.bggClient);
    },
};

const bot = new Bot(settings.token);
const lookup = createInlineLookup({ bgg, maxResults: settings.maxResults });
registerHandlers(bot, lookup);

const hostname = '0.0.0.0';
const port = process.env.PORT || 8000;

const server = http.createServer(function (req, res) {
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/plain');
    res.end('This is a Telegram Bot, just type @the_bgg_bot and a board game ' +
            'name in any Telegram chat to use it. The source code is at ' +
            ' https://github.com/ablanco/boardgamegeek-telegram-bot');
});

server.listen(port, hostname, function () {
    console.log(`Server running at http://${hostname}:${port}/`);
});

bot.startPolling().catch(function (error) {
    console.error('Telegram polling stopped:', error);
    process.exitCode = 1;
    server.close();
});
