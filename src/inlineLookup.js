// Copyright (c) 2016 Alejandro Blanco <alejandro.b.e@gmail.com>
// MIT License

"use strict";

const _ = require("lodash");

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
    return _.sortBy(games, function (game) {
        const position = game.title.toLowerCase().indexOf(query);
        return position < 0 ? 99999 : position;
    });
};

const decodeHtmlEntities = function (string) {
    return string.replace(/&#(\d+);/g, function (match, dec) {
        return String.fromCharCode(dec);
    });
};

const renderGameArticle = function (game, gameDetails) {
    const url = `https://boardgamegeek.com/boardgame/${game.originalId}/`;

    let name = _.get(gameDetails, "name", []);
    let designers = _.get(gameDetails, "link", []);
    let rank = _.get(gameDetails, "statistics.ratings.ranks.rank", []);
    let average = _.get(gameDetails, "statistics.ratings.average.value", "");
    let weight = _.get(
        gameDetails,
        "statistics.ratings.averageweight.value",
        ""
    );
    const cover = _.get(
        gameDetails,
        "thumbnail",
        "https://i.imgur.com/zBdJWnB.pngm"
    );
    const year = _.get(gameDetails, "yearpublished.value", "");
    const minPlayers = _.get(gameDetails, "minplayers.value", "");
    const maxPlayers = _.get(gameDetails, "maxplayers.value", "");

    const polls = _.get(gameDetails, "poll", []);
    let suggestedPlayers = _.find(polls, function (item) {
        return _.get(item, "name", "") === "suggested_numplayers";
    });
    const totalVotes = parseInt(_.get(suggestedPlayers, "totalvotes", "0"), 10);
    if (totalVotes > 0) {
        suggestedPlayers = _.get(suggestedPlayers, "results", []);
        suggestedPlayers = _.reduce(
            suggestedPlayers,
            function (result, item) {
                const best = _.find(
                    _.get(item, "result", []),
                    function (votes) {
                        return _.get(votes, "value", "") === "Best";
                    }
                );
                const numVotes = parseInt(_.get(best, "numvotes", "0"), 10);
                if (numVotes > result[1]) {
                    return [_.get(item, "numplayers", "unknown"), numVotes];
                }
                return result;
            },
            ["unknown", -1]
        );
    } else {
        suggestedPlayers = ["unknown", -1];
    }

    const playingTime = _.get(gameDetails, "playingtime.value", "");
    const description = _.get(gameDetails, "description", "");

    name = getItemValue(name, function (name) {
        return _.get(name, "type", "") === "primary";
    });

    designers = getItemValue(
        designers,
        function (link) {
            return _.get(link, "type", "") === "boardgamedesigner";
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

    return {
        type: "article",
        id: String(Math.random()).substring(2),
        originalId: game.originalId,
        title: game.title,
        input_message_content: {
            message_text: `*${decodeHtmlEntities(name)}*
Designer(s): ${designers}
Rank: ${rank}
Average rating: ${average}
Weight: ${weight}
Published in: ${year}
Players: ${minPlayers} - ${maxPlayers} (Best: ${suggestedPlayers[0]})
Playing time: ${playingTime}

[Open in BGG](${url})`,
            parse_mode: "Markdown",
            disable_web_page_preview: false,
        },
        thumbnail_url: cover
            .replace("&amp;&amp;#35;40;&amp;&amp;#35;41;", "()")
            .replace("http:https", "https"),
        description: _.truncate(description, { length: 100 }),
    };
};

const getGameArticle = async function (bgg, game) {
    try {
        const response = await bgg.getGameDetails(game.originalId);
        const gameDetails = _.get(response, "item");
        return _.isNil(gameDetails)
            ? null
            : renderGameArticle(game, gameDetails);
    } catch {
        return null;
    }
};

const logErrors = function (query, error) {
    console.error(`Inline Query: ${query}`);
    console.error(error);
};

const createInlineLookup = function ({ bgg, maxResults }) {
    return async function lookup(rawQuery) {
        const query = rawQuery.trim().toLowerCase();
        if (query.length === 0) {
            return [];
        }

        try {
            const response = await bgg.search(query);
            const results = _.get(response, "item");
            if (_.isUndefined(results)) {
                logErrors(query, "No results");
                return [];
            }

            const games = _.map(results, function (game) {
                const originalId = _.get(game, "id", null);
                if (_.isNull(originalId)) {
                    return null;
                }

                const name = decodeHtmlEntities(
                    _.get(game, "name.value", "Unknown")
                );
                const year = _.get(game, "yearpublished.value");
                return {
                    originalId,
                    title: _.isUndefined(year) ? name : `${name} (${year})`,
                };
            });
            const ranked = sortGamesByRelevance(_.compact(games), query);
            const shortlist = _.slice(ranked, 0, maxResults);

            const articles = await Promise.all(
                shortlist.map(function (game) {
                    return getGameArticle(bgg, game);
                })
            );
            return _.compact(articles);
        } catch (error) {
            logErrors(query, error);
            return [];
        }
    };
};

module.exports = createInlineLookup;
