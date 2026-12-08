// Copyright (c) 2016 Alejandro Blanco <alejandro.b.e@gmail.com>
// MIT License

"use strict";

const _ = require("lodash");

// UTILS //////////////////////////////////////////////////////////////////////

const getItemValue = function (list, filter, join) {
    if (!_.isArray(list)) {
        list = [list];
    }
    if (!_.isUndefined(filter)) {
        list = _.filter(list, filter);
    }
    if (_.isUndefined(join)) {
        join = "";
    }
    return _.map(list, function (item) {
        return _.get(item, "value", "");
    }).join(join);
};

const sortGamesByRelevance = function (games, query) {
    // Relevance is calculated over the position of the queried term in the game's name

    return _.sortBy(games, [
        function (game) {
            const name = game.title.toLowerCase();
            let relevance = name.indexOf(query);

            if (relevance < 0) {
                relevance = 99999;
            }

            // console.log(`${name} has a relevance of ${relevance}`);

            return relevance;
        },
        function (game) {
            return _.get(game, "name.value", "");
        },
    ]);
};

const decodeHtmlEntities = function (string) {
    // console.log(`Decoding HTML entities in string: ${string}`);
    return string.replace(/&#(\d+);/g, function (match, dec) {
        return String.fromCharCode(dec);
    });
};

const renderGameData = function (game, bggClient, bggOptions) {
    const gameId = game.originalId;
    const url = `https://boardgamegeek.com/boardgame/${gameId}/`;

    // console.log("Requesting " + url);

    return new Promise(function (resolve) {
        bggClient
            .getBggThing({ id: gameId, stats: 1 }, bggOptions)
            .then(function (response) {
                const gameDetails = _.get(response, "item");

                // console.log(gameDetails);

                if (!_.isUndefined(gameDetails)) {
                    let name = _.get(gameDetails, "name", []);
                    let designers = _.get(gameDetails, "link", []);
                    let rank = _.get(
                        gameDetails,
                        "statistics.ratings.ranks.rank",
                        []
                    );
                    let average = _.get(
                        gameDetails,
                        "statistics.ratings.average.value",
                        ""
                    );
                    let weight = _.get(
                        gameDetails,
                        "statistics.ratings.averageweight.value",
                        ""
                    );
                    let cover = _.get(
                        gameDetails,
                        "thumbnail",
                        "https://i.imgur.com/zBdJWnB.pngm"
                    );
                    const year = _.get(gameDetails, "yearpublished.value", "");
                    const minPlayers = _.get(
                        gameDetails,
                        "minplayers.value",
                        ""
                    );
                    const maxPlayers = _.get(
                        gameDetails,
                        "maxplayers.value",
                        ""
                    );

                    const polls = _.get(gameDetails, "poll", []);
                    let suggestedPlayers = _.find(polls, function (item) {
                        return (
                            _.get(item, "name", "") === "suggested_numplayers"
                        );
                    });
                    const totalVotes = parseInt(
                        _.get(suggestedPlayers, "totalvotes", "0"),
                        10
                    );
                    if (totalVotes > 0) {
                        suggestedPlayers = _.get(
                            suggestedPlayers,
                            "results",
                            []
                        );
                        suggestedPlayers = _.reduce(
                            suggestedPlayers,
                            function (result, item) {
                                const best = _.find(
                                    _.get(item, "result", []),
                                    function (votes) {
                                        return (
                                            _.get(votes, "value", "") === "Best"
                                        );
                                    }
                                );
                                const numVotes = parseInt(
                                    _.get(best, "numvotes", "0"),
                                    10
                                );
                                if (numVotes > result[1]) {
                                    return [
                                        _.get(item, "numplayers", "unknown"),
                                        numVotes,
                                    ];
                                }
                                return result;
                            },
                            ["unknown", -1]
                        );
                    } else {
                        suggestedPlayers = ["unknown", -1];
                    }

                    const playingTime = _.get(
                        gameDetails,
                        "playingtime.value",
                        ""
                    );
                    const description = _.get(gameDetails, "description", "");

                    name = getItemValue(name, function (name) {
                        return _.get(name, "type", "") === "primary";
                    });

                    designers = getItemValue(
                        designers,
                        function (link) {
                            return (
                                _.get(link, "type", "") === "boardgamedesigner"
                            );
                        },
                        ", "
                    );

                    rank = getItemValue(rank, function (ranking) {
                        return _.get(ranking, "name", "") === "boardgame";
                    });

                    if (_.isNumber(average)) {
                        average = average.toFixed(1);
                    }

                    if (_.isNumber(weight)) {
                        weight = weight.toFixed(2);
                    }

                    cover = cover.replace(
                        "&amp;&amp;#35;40;&amp;&amp;#35;41;",
                        "()"
                    );

                    resolve({
                        id: gameId,
                        cover: cover,
                        description: description,
                        content: `*${decodeHtmlEntities(name)}*
Designer(s): ${designers}
Rank: ${rank}
Average rating: ${average}
Weight: ${weight}
Published in: ${year}
Players: ${minPlayers} - ${maxPlayers} (Best: ${suggestedPlayers[0]})
Playing time: ${playingTime}

[Open in BGG](${url})`,
                    });
                } else {
                    resolve("No results");
                }
            })
            .catch(function (error) {
                resolve(`ERROR: ${error}`);
            });
    });
};

const logErrors = function (query, error) {
    console.error(`Inline Query: ${query}`);
    console.error(error);
};

const answerInlineQuery = function (bot, id, results) {
    bot.api
        .answerInlineQuery({ inline_query_id: id, results })
        .catch(function (error) {
            console.error(`Could not answer inline query ${id}:`, error);
        });
};

// COMMANDS ///////////////////////////////////////////////////////////////////

const helpText =
    "This bot is intended to be used in inline mode, just type " +
    "@the_bgg_bot and a board game name in any chat.";

// INLINE MODE ////////////////////////////////////////////////////////////////

const handleInlineQuery = function (bot, bggClient, settings, request) {
    const inlineId = request.id;
    const query = request.query.trim().toLowerCase();

    // console.log(`Querying ${query}`);

    if (query.length === 0) {
        answerInlineQuery(bot, inlineId, []);
        return;
    }

    bggClient
        .getBggSearch(
            {
                query: query,
                type: ["boardgame", "boardgameexpansion"],
                // exact: 1
            },
            settings.bggClient
        )
        .then(function (response) {
            // console.log(`Query response: ${JSON.stringify(response)}`);

            const results = _.get(response, "item");

            if (!_.isUndefined(results)) {
                // console.log(`Got ${results.length} results`);

                let games = _.map(results, function (game) {
                    const gameId = _.get(game, "id", null);

                    if (_.isNull(gameId)) {
                        return null;
                    }

                    const name = decodeHtmlEntities(
                        _.get(game, "name.value", "Unknown")
                    );
                    const year = _.get(game, "yearpublished.value");
                    const result = { type: "article" };

                    (result.id = String(Math.random()).substring(2)),
                        (result.originalId = gameId);
                    result.title = name;
                    if (!_.isUndefined(year)) {
                        result.title = `${name} (${year})`;
                    }

                    return result;
                });
                games = sortGamesByRelevance(
                    _.reject(games, function (game) {
                        return _.isNull(game);
                    }),
                    query
                );
                games = _.slice(games, 0, settings.maxResults);

                // console.log(`Kept ${games.length} results`);

                const detailRequests = _.map(games, function (game) {
                    return renderGameData(game, bggClient, settings.bggClient);
                });
                return Promise.all(detailRequests).then(function (results) {
                    const gameDetails = _.reject(results, function (result) {
                        return _.isString(result);
                    });

                    // console.log(`Got ${gameDetails.length} game details`);

                    games = _.map(games, function (game) {
                        const details = _.find(gameDetails, function (details) {
                            return details.id === game.originalId;
                        });
                        if (_.isUndefined(details)) {
                            return null;
                        }

                        game.input_message_content = {
                            message_text: details.content,
                            parse_mode: "Markdown",
                            disable_web_page_preview: false,
                        };
                        details.cover = details.cover.replace(
                            "http:https",
                            "https"
                        );
                        game.thumbnail_url = details.cover;
                        game.description = _.truncate(details.description, {
                            length: 100,
                        });
                        return game;
                    });
                    return _.reject(games, function (game) {
                        return _.isNull(game);
                    });
                });
            }
            logErrors(query, "No results");
            return [];
        })
        .catch(function (error) {
            logErrors(query, error);
            return [];
        })
        .then(function (games) {
            answerInlineQuery(bot, inlineId, games);
        });
};

const registerHandlers = function (bot, bggClient, settings) {
    bot.hears([/\/start.*/, /\/help.*/], function ({ message }) {
        if (message.from) {
            return bot.api.sendMessage({
                chat_id: message.from.id,
                text: helpText,
            });
        }
    });

    bot.on("inline_query", function ({ inlineQuery }) {
        // Keep polling while BoardGameGeek lookup is in flight.
        handleInlineQuery(bot, bggClient, settings, inlineQuery);
    });
};

module.exports = registerHandlers;
