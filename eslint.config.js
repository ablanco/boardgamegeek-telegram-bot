const js = require("@eslint/js");
const prettier = require("eslint-config-prettier/flat");
const globals = require("globals");

module.exports = [
    js.configs.recommended,
    {
        languageOptions: {
            ecmaVersion: 2021,
            sourceType: "commonjs",
            globals: globals.node,
        },
    },
    prettier,
];
