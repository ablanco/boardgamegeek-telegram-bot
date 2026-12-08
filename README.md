# boardgamegeek-telegram-bot

[![Maintainability](https://api.codeclimate.com/v1/badges/36c939290fced6604834/maintainability)](https://codeclimate.com/github/ablanco/boardgamegeek-telegram-bot/maintainability)

A Telegram bot for the BoardGameGeek.

It works in inline mode. Write `@the_bgg_bot <game_name>` in any Telegram chat
and you'll get a menu where you can choose the game you want to share.

This bot makes use of the BGG's
[xmlapi2](https://boardgamegeek.com/using_the_xml_api).

![Example of bot usage](http://i.imgur.com/17EBjFn.gif)

[![Powered by BGG](https://raw.githubusercontent.com/ablanco/boardgamegeek-telegram-bot/refs/heads/master/powered_by_BGG_01_SM.png)](https://boardgamegeek.com/)

## Development

Install dependencies with `npm ci` and run the unit tests with `npm test`.
The tests run offline and require no Telegram or BoardGameGeek credentials.

## Boring Legal Stuff

MIT License

Copyright (c) 2016 Alejandro Blanco

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
