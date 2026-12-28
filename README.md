# Zapatron label maker

Type a game's title and get all seven labels of its card: cover, banner, back, rating plate, both long sides and the bottom. Change anything you like, see it on the card in 3D, and print it on A4 sticker paper.

**[Open the label maker](https://willnht.github.io/zapatron/)**

It's one web page. Nothing to install, no account, no key, and it works on a phone.

## Where things come from
Your browser asks these directly when you make labels. No server sits in between.

| | |
|---|---|
| **Wikidata** | which games have that title, year, platforms, publisher, developer, genre, rating, players |
| **Steam** | cover, logo, wide art of games sold there |
| **libretro thumbnails** | box art and screenshots of console games |
| **Wikipedia** | a description, and screenshots or a cover when nobody else has one |
| **Wikimedia Commons** | the publisher's logo, some game logos |

The page contains no game art. Your list stays in your own browser; **Export zip** takes it to another one.

## Your own copy
Fork this repository. In the fork, go to **Settings → Pages**, choose **Deploy from a branch**, then **master** and **/ (root)**, and **Save**. A minute or two later it's at `https://<your name>.github.io/zapatron/`.

## Credits
The licences of the code, fonts and textures inside are in [LICENSES.md](LICENSES.md). Platform logos, publisher logos, rating marks and game art belong to their owners. This is an independent hobby project; none of them made it or stand behind it.
