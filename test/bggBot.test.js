const assert = require("node:assert/strict");
const test = require("node:test");
const registerHandlers = require("../src/bggBot");

const setupBot = function (lookup) {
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
    registerHandlers(bot, lookup);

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
            let receiveAnswer;
            const answer = new Promise((resolve) => {
                receiveAnswer = resolve;
            });
            bot.api.answerInlineQuery = async function (reply) {
                receiveAnswer(reply);
            };
            const handled = handlers.get("inline_query")({
                inlineQuery: { id: "query-1", query },
            });
            return { answer, handled };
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

test("the inline handler keeps polling detached and delivers the lookup articles", async () => {
    let finishLookup;
    const pending = new Promise((resolve) => {
        finishLookup = resolve;
    });
    const queries = [];
    const { queryInline } = setupBot((query) => {
        queries.push(query);
        return pending;
    });
    const articles = [{ type: "article", id: "1", title: "Azul" }];

    const { answer, handled } = queryInline("  AZUL  ");

    assert.equal(handled, undefined);
    assert.deepEqual(queries, ["  AZUL  "]);

    finishLookup(articles);
    assert.deepEqual(await answer, {
        inline_query_id: "query-1",
        results: articles,
    });
});

test("the inline handler answers with no articles when the lookup rejects", async () => {
    const error = new Error("Lookup failed");
    const { queryInline } = setupBot(async () => {
        throw error;
    });
    const originalConsoleError = console.error;
    const errors = [];
    console.error = (...args) => errors.push(args);

    try {
        const { answer } = queryInline("azul");
        assert.deepEqual(await answer, {
            inline_query_id: "query-1",
            results: [],
        });
        assert.deepEqual(errors, [
            ["Could not look up inline query query-1:", error],
        ]);
    } finally {
        console.error = originalConsoleError;
    }
});
