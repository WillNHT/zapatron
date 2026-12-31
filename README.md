# Zapatron label maker

Type a game's title and get all seven labels of its card: cover, banner, back, rating plate, both long sides and the bottom. Change anything you like, see it on the card in 3D, and print it on A4 sticker paper.

**[Open the label maker](https://willnht.github.io/zapatron/)**

It's one web page. Nothing to install, no account, no key, and it works on a phone. To change a picture, press **Change** next to it: you can pick from what these places have, or use your own file.

## Where things come from
Your browser asks these directly when you make labels.

| | |
|---|---|
| **Wikidata** | which games have that title, year, platforms, publisher, developer, genre, rating, players |
| **Steam** | cover, logo, wide art of games sold there |
| **libretro thumbnails** | box art and screenshots of console games |
| **Wikipedia** | a description, and screenshots or a cover when nobody else has one |
| **Wikimedia Commons** | the publisher's logo if it isn't built in, some game logos |

The page contains no game art, and it stores nothing: no games, no keys, no settings, no cookies. Everything you type is only in that browser tab, and gone when you close or reload it. **Export zip** keeps your labels; **Import** opens them again. (Your browser may keep downloaded pictures in its cache, as with any website.)

## Platform styles
Every platform has its real logo and colours, and big makers have the logo from the year the game came out: a 2002 game gets the 2002 one. **Platform style** changes the colours, logo, lettering and pattern for one game, for every game of that platform, or for all games. Your own picture works too. **Change** next to the publisher's or developer's logo searches for another name, year or company.

## No good wide art?
The long sides and the bottom can have a gradient instead: tap one of up to six, in colours taken from the game's cover. A gradient is also a layer you can add to any label. Every layer has its own opacity.

## A game nobody knows
**Fill it in yourself** asks for the words and your own pictures, step by step, and looks nothing up.

## Finish and print
Choose satin, gloss or matte per label, per game or for all games, and see it on the card in 3D, worn if you like. The **Print** tab shows the sheets before you print them; every finish gets its own sheets.

**For a print shop that cuts the labels:** choose *Print shop: artwork and a cut mask*. You get a PDF with the artwork and the cut lines on layers of their own (spot colour `CutContour`), the lines as SVG, a black-and-white mask, and a note for the shop.

## SteamGridDB, with everybody's own key
SteamGridDB has the biggest choice of covers, logos and wide art, but it only answers programs, not web pages. So the page needs a small relay in between: [relay/worker.js](relay/worker.js). It runs in a free Cloudflare account, for everybody who uses the page.

1. [![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/WillNHT/zapatron/tree/master/relay)
2. Put the address it gets, like `https://zapatron-relay.<something>.workers.dev`, in [config.js](config.js).

From then on, everybody can type their own free [SteamGridDB key](https://www.steamgriddb.com/profile/preferences/api) in the window where you choose a picture. The key isn't stored: it's gone when the tab closes. It passes through the relay to SteamGridDB with each question, and the relay stores and logs nothing. There is no shared key.

In a browser, the relay only answers the pages listed at the top of `worker.js`. A program can pretend to be one of them, but all it gets is searches, with a key of its own, and pictures.

## Your own copy
Fork this repository. In the fork, go to **Settings → Pages**, choose **Deploy from a branch**, then **master** and **/ (root)**, and **Save**. A minute or two later it's at `https://<your name>.github.io/zapatron/`. For SteamGridDB you need your own relay, with `https://<your name>.github.io` in the `PAGES` list of `worker.js`.

## Credits
The licences of the code, fonts and textures inside are in [LICENSES.md](LICENSES.md). Platform logos, publisher logos, rating marks and game art belong to their owners. This is an independent hobby project; none of them made it or stand behind it.
