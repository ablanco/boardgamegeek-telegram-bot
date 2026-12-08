// Copyright (c) 2016 Alejandro Blanco <alejandro.b.e@gmail.com>
// MIT License

"use strict";

const answerInlineQuery = function (bot, id, results) {
    bot.api
        .answerInlineQuery({ inline_query_id: id, results })
        .catch(function (error) {
            console.error(`Could not answer inline query ${id}:`, error);
        });
};

const helpText =
    "This bot is intended to be used in inline mode, just type " +
    "@the_bgg_bot and a board game name in any chat.";

const registerHandlers = function (bot, lookup) {
    bot.hears([/\/start.*/, /\/help.*/], function ({ message }) {
        if (message.from) {
            return bot.api.sendMessage({
                chat_id: message.from.id,
                text: helpText,
            });
        }
    });

    bot.on("inline_query", function ({ inlineQuery }) {
        const { id, query } = inlineQuery;
        // Keep polling while BoardGameGeek lookup is in flight.
        lookup(query)
            .catch(function (error) {
                console.error(`Could not look up inline query ${id}:`, error);
                return [];
            })
            .then(function (articles) {
                answerInlineQuery(bot, id, articles);
            });
    });
};

module.exports = registerHandlers;
