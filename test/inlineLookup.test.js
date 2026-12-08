const assert = require("node:assert/strict");
const test = require("node:test");
const createInlineLookup = require("../src/inlineLookup");

const setupLookup = function ({ searchResult, details = {}, maxResults = 10 }) {
    const searchCalls = [];
    const detailCalls = [];
    const lookup = createInlineLookup({
        bgg: {
            async search(query) {
                searchCalls.push(query);
                if (searchResult instanceof Error) {
                    throw searchResult;
                }
                return searchResult;
            },
            async getGameDetails(id) {
                detailCalls.push(id);
                const detail = details[id];
                if (detail instanceof Error) {
                    throw detail;
                }
                return detail;
            },
        },
        maxResults,
    });
    return { lookup, searchCalls, detailCalls };
};

test("a blank lookup returns no articles without calling BGG", async () => {
    const { lookup, searchCalls, detailCalls } = setupLookup({});

    assert.deepEqual(await lookup(" \t "), []);
    assert.deepEqual(searchCalls, []);
    assert.deepEqual(detailCalls, []);
});

test("lookup normalizes the query and limits the ranked shortlist before requesting details", async () => {
    let finishFirstDetail;
    const firstDetail = new Promise((resolve) => {
        finishFirstDetail = resolve;
    });
    const { lookup, searchCalls, detailCalls } = setupLookup({
        searchResult: {
            item: [
                { id: 28, name: { value: "Mini Azul" } },
                { name: { value: "Azul without an ID" } },
                {
                    id: 42,
                    name: { value: "Azul" },
                    yearpublished: { value: 2017 },
                },
                { id: 57, name: { value: "Double Azul" } },
            ],
        },
        details: { 42: firstDetail, 28: { item: {} } },
        maxResults: 2,
    });

    const pending = lookup("  AZUL  ");
    await new Promise((resolve) => setImmediate(resolve));
    assert.deepEqual(searchCalls, ["azul"]);
    assert.deepEqual(detailCalls, [42, 28]);

    finishFirstDetail({ item: {} });
    const articles = await pending;
    assert.deepEqual(
        articles.map(({ title }) => title),
        ["Azul (2017)", "Mini Azul"]
    );
});

const assertEmptySearch = async function (searchResult, reason) {
    const { lookup, searchCalls, detailCalls } = setupLookup({ searchResult });
    const errors = [];
    const originalConsoleError = console.error;
    console.error = (...args) => errors.push(args);
    try {
        assert.deepEqual(await lookup("  UNKNOWN  "), []);
    } finally {
        console.error = originalConsoleError;
    }

    assert.deepEqual(searchCalls, ["unknown"]);
    assert.deepEqual(detailCalls, []);
    assert.deepEqual(errors, [["Inline Query: unknown"], [reason]]);
};

test("lookup logs missing search results and returns no articles", async () => {
    await assertEmptySearch({}, "No results");
});

test("lookup logs a rejected search and returns no articles", async () => {
    const error = new Error("BGG search unavailable");
    await assertEmptySearch(error, error);
});

test("lookup preserves article formatting and omits only missing or failed details", async () => {
    const { lookup, detailCalls } = setupLookup({
        searchResult: {
            item: [
                { id: 42, name: { value: "Azul &#38; Friends" } },
                { id: 28, name: { value: "Mini Azul" } },
                { id: 57, name: { value: "Double Azul" } },
                { id: 55, name: { value: "Another Azul" } },
            ],
        },
        details: {
            42: {
                item: {
                    name: [
                        { type: "alternate", value: "Alternate title" },
                        { type: "primary", value: "Azul &#38; Friends" },
                    ],
                    link: [
                        {
                            type: "boardgamedesigner",
                            value: "Michael Kiesling",
                        },
                    ],
                    thumbnail:
                        "http:https://example.com/azul&amp;&amp;#35;40;&amp;&amp;#35;41;.png",
                    description: "A".repeat(110),
                    yearpublished: { value: 2017 },
                    minplayers: { value: 2 },
                    maxplayers: { value: 4 },
                    playingtime: { value: 45 },
                    poll: [
                        {
                            name: "suggested_numplayers",
                            totalvotes: 10,
                            results: [
                                {
                                    numplayers: 3,
                                    result: [{ value: "Best", numvotes: 3 }],
                                },
                                {
                                    numplayers: 2,
                                    result: [{ value: "Best", numvotes: 7 }],
                                },
                            ],
                        },
                    ],
                    statistics: {
                        ratings: {
                            average: { value: 7.756 },
                            averageweight: { value: 1.764 },
                            ranks: { rank: { name: "boardgame", value: 78 } },
                        },
                    },
                },
            },
            28: {},
            57: new Error("Game details unavailable"),
            55: { item: {} },
        },
    });

    const articles = await lookup("azul");

    assert.deepEqual(detailCalls, [42, 28, 57, 55]);
    assert.deepEqual(
        articles.map(({ title }) => title),
        ["Azul & Friends", "Another Azul"]
    );
    const [{ id, ...article }, secondArticle] = articles;
    assert.equal(typeof id, "string");
    assert.notEqual(id, "42");
    assert.equal(
        secondArticle.thumbnail_url,
        "https://i.imgur.com/zBdJWnB.pngm"
    );
    assert.deepEqual(article, {
        type: "article",
        originalId: 42,
        title: "Azul & Friends",
        thumbnail_url: "https://example.com/azul().png",
        description: "A".repeat(97) + "...",
        input_message_content: {
            parse_mode: "Markdown",
            disable_web_page_preview: false,
            message_text: [
                "*Azul & Friends*",
                "Designer(s): Michael Kiesling",
                "Rank: 78",
                "Average rating: 7.8",
                "Weight: 1.76",
                "Published in: 2017",
                "Players: 2 - 4 (Best: 2)",
                "Playing time: 45",
                "",
                "[Open in BGG](https://boardgamegeek.com/boardgame/42/)",
            ].join("\n"),
        },
    });
});
