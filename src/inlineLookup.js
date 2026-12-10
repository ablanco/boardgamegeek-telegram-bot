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

const renderGameDetails = function (originalId, gameDetails) {
    const url = `https://boardgamegeek.com/boardgame/${originalId}/`;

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
    const playerCountPoll = _.find(polls, function (item) {
        return _.get(item, "name", "") === "suggested_numplayers";
    });
    const totalVotes = parseInt(_.get(playerCountPoll, "totalvotes", "0"), 10);
    const pollRows =
        totalVotes > 0 ? _.get(playerCountPoll, "results", []) : [];
    const bestPlayerSuggestion = _.reduce(
        pollRows,
        function (bestSuggestion, pollRow) {
            const bestVote = _.find(
                _.get(pollRow, "result", []),
                function (vote) {
                    return _.get(vote, "value", "") === "Best";
                }
            );
            const voteCount = parseInt(_.get(bestVote, "numvotes", "0"), 10);
            if (voteCount > bestSuggestion.voteCount) {
                return {
                    playerCount: _.get(pollRow, "numplayers", "unknown"),
                    voteCount,
                };
            }
            return bestSuggestion;
        },
        { playerCount: "unknown", voteCount: -1 }
    );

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
        messageText: `*${decodeHtmlEntities(name)}*
Designer(s): ${designers}
Rank: ${rank}
Average rating: ${average}
Weight: ${weight}
Published in: ${year}
Players: ${minPlayers} - ${maxPlayers} (Best: ${bestPlayerSuggestion.playerCount})
Playing time: ${playingTime}

[Open in BGG](${url})`,
        thumbnailUrl: cover
            .replace("&amp;&amp;#35;40;&amp;&amp;#35;41;", "()")
            .replace("http:https", "https"),
        description: _.truncate(description, { length: 100 }),
    };
};

const getRenderedGameDetails = async function (bgg, originalId) {
    try {
        const response = await bgg.getGameDetails(originalId);
        const gameDetails = _.get(response, "item");
        return _.isNil(gameDetails)
            ? null
            : renderGameDetails(originalId, gameDetails);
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

            const games = _.castArray(results).map(function (game) {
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

            const shortlistDetails = await Promise.all(
                shortlist.map(function (game) {
                    return getRenderedGameDetails(bgg, game.originalId);
                })
            );
            const firstDetailsById = new Map();
            shortlistDetails.forEach(function (details, index) {
                const { originalId } = shortlist[index];
                if (details && !firstDetailsById.has(originalId)) {
                    firstDetailsById.set(originalId, details);
                }
            });

            const articles = shortlist.map(function ({ originalId, title }) {
                const details = firstDetailsById.get(originalId);
                if (!details) {
                    return null;
                }
                return {
                    type: "article",
                    id: String(Math.random()).substring(2),
                    originalId,
                    title,
                    input_message_content: {
                        message_text: details.messageText,
                        parse_mode: "Markdown",
                        disable_web_page_preview: false,
                    },
                    thumbnail_url: details.thumbnailUrl,
                    description: details.description,
                };
            });
            return _.compact(articles);
        } catch (error) {
            logErrors(query, error);
            return [];
        }
    };
};

module.exports = createInlineLookup;
