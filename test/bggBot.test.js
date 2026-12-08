const assert = require("node:assert/strict");
const test = require("node:test");
const registerHandlers = require("../src/bggBot");

const setupBot = function (
    bggClient = {},
    settings = { bggClient: {}, maxResults: 10 }
) {
    const messages = [];
    const commands = [];
    const handlers = new Map();
    const bot = {
        api: {
            async sendMessage(message) {
                messages.push(message);
            },
        },
        hears(patterns, handler) {
            commands.push({ patterns: [].concat(patterns), handler });
        },
        on(event, handler) {
            handlers.set(event, handler);
        },
    };
    registerHandlers(bot, bggClient, settings);

    return {
        messages,
        async sendCommand(text) {
            const command = commands.find(({ patterns }) =>
                patterns.some((pattern) => pattern.test(text))
            );
            assert.ok(command, `No handler matched ${text}`);
            await command.handler({ message: { from: { id: 21 }, text } });
        },
        queryInline(query) {
            return new Promise((resolve) => {
                bot.api.answerInlineQuery = async function (answer) {
                    resolve(answer);
                };
                handlers.get("inline_query")({
                    inlineQuery: { id: "query-1", query },
                });
            });
        },
    };
};

for (const command of ["/start", "/help"]) {
    test(`${command} sends inline usage instructions to the sender`, async () => {
        const { sendCommand, messages } = setupBot();

        await sendCommand(command);

        assert.equal(messages.length, 1);
        assert.equal(messages[0].chat_id, 21);
        assert.match(messages[0].text, /inline mode.*@the_bgg_bot/);
    });
}

test("a blank inline query skips BGG and returns no articles", async () => {
    const { queryInline } = setupBot({
        getBggSearch() {
            assert.fail("A blank query should not search BGG");
        },
    });

    assert.deepEqual(await queryInline(" \t "), {
        inline_query_id: "query-1",
        results: [],
    });
});

test("inline search normalizes the query, ranks titles, and limits detail requests", async () => {
    const searchCalls = [];
    const detailCalls = [];
    const bggOptions = { authorizationKey: "test-key" };
    const { queryInline } = setupBot(
        {
            async getBggSearch(params, options) {
                searchCalls.push({ params, options });
                return {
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
                };
            },
            async getBggThing({ id, stats }, options) {
                detailCalls.push({ id, stats, options });
                return {
                    item: { name: { type: "primary", value: `Game ${id}` } },
                };
            },
        },
        { bggClient: bggOptions, maxResults: 2 }
    );

    const answer = await queryInline("  AZUL  ");

    assert.equal(answer.inline_query_id, "query-1");
    assert.deepEqual(searchCalls, [
        {
            params: {
                query: "azul",
                type: ["boardgame", "boardgameexpansion"],
            },
            options: bggOptions,
        },
    ]);
    assert.deepEqual(detailCalls, [
        { id: 42, stats: 1, options: bggOptions },
        { id: 28, stats: 1, options: bggOptions },
    ]);
    assert.deepEqual(
        answer.results.map(({ title }) => title),
        ["Azul (2017)", "Mini Azul"]
    );
});

test("inline results render game details and omit missing or failed detail responses", async () => {
    const { queryInline } = setupBot({
        async getBggSearch() {
            return {
                item: [
                    { id: 42, name: { value: "Azul" } },
                    { id: 28, name: { value: "Mini Azul" } },
                    { id: 57, name: { value: "Double Azul" } },
                ],
            };
        },
        async getBggThing({ id }) {
            if (id === 28) {
                return {};
            }
            if (id === 57) {
                throw new Error("Game details unavailable");
            }
            return {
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
                    thumbnail: "http:https://example.com/azul.png",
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
            };
        },
    });

    const { results } = await queryInline("azul");

    assert.equal(results.length, 1);
    const [article] = results;
    assert.equal(article.type, "article");
    assert.equal(article.title, "Azul");
    assert.equal(article.thumbnail_url, "https://example.com/azul.png");
    assert.equal(article.description, "A".repeat(97) + "...");
    assert.equal(article.input_message_content.parse_mode, "Markdown");
    assert.equal(
        article.input_message_content.message_text,
        [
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
        ].join("\n")
    );
});

test("inline search returns no articles when BGG search finds no games", async () => {
    const { queryInline } = setupBot({
        async getBggSearch() {
            return {};
        },
    });

    assert.deepEqual((await queryInline("unknown")).results, []);
});

test("inline search returns no articles when BGG search fails", async () => {
    const { queryInline } = setupBot({
        async getBggSearch() {
            throw new Error("BGG search unavailable");
        },
    });

    assert.deepEqual((await queryInline("azul")).results, []);
});
