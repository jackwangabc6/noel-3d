# NOËL · A Wish in the Snow

**A Christmas wish for you ✨** Light up the tree, hang your favorite memories, and send a little Christmas magic to a friend.

[**🎄 Light up the tree**](https://awishinthesnow.vercel.app/)　·　[Alternate link](https://jackwangabc6.github.io/noel-3d/)　·　[Make a card](#make-a-card-for-a-friend)　·　[Run locally](#run-locally)　·　[Share feedback](https://github.com/jackwangabc6/noel-3d/issues/new/choose)

[![A silver Christmas tree bursts into a cloud of stars, carrying three framed winter photos under the aurora. Click to play.](docs/stardust.webp)](https://awishinthesnow.vercel.app/)

**Try this first.** After the fireworks, drag up halfway and let go. Now drag sideways. Watch the photos drift past each other at different depths. Drag down to bring the stars home.

## Make a card for a friend

1. Tap **Your Name** and write a greeting. A little detail like *For the one who always steals my scarf* makes it yours.
2. Open **Photos**. Hang up to ten pictures, or try the three winter samples. Choose **Silver** for icy starlight or **Joy** for warm gold and evergreen.
3. Press **Light Up the Tree**. A music box plays as one star rises. When the tree blooms, tap the sky to set off your own fireworks.
4. Open **Save Card**. Send the PNG or a 24-second portrait or landscape film. Video export uses WebCodecs and depends on browser and device support.

**Sharing the [live link](https://awishinthesnow.vercel.app/) gives your friend a fresh tree.** Send the exported file if you want them to see your photos and message.

## Move the stars

| Action | Mouse or touch | Optional camera |
| --- | --- | --- |
| Scatter and gather | Drag up or down | Open or close your hand slowly |
| Turn the tree | Drag sideways | Move your palm sideways |
| Zoom | Scroll or pinch | Move two hands apart or together |
| Hold a photo | Tap to open, tap again to return | Pinch thumb and index finger, then release |

You can hold any point between a tree and a cloud of stars. **Settings** has separate sliders for rotation and spread. Press **H** to hide controls, **Space** to light or scatter, and the **arrow keys** to rotate.

### Choose your preview

Open **Settings → Preview** or **Gestures → Preview**. **Show camera** is the default and shows a mirrored live view. **Show gestures** displays only the hand outlines and fingertips. You can choose before enabling the camera or switch during tracking. Your browser remembers the choice. The preview stays out of saved cards and films.

## Behind the lights

- [Three.js and WebGL](site/src/stage.js) render the scene in real time. [Particle positions](site/src/particles.js) and [motion](site/src/motion.js) give the stars depth as they move.
- [MediaPipe](site/src/recognizer.js) tracks your hands on your device. Camera access is optional. The demo requests the model from Google when you enable gestures. Camera frames stay on your device.
- [Web Audio](site/src/scores.js) plays a score built from sampled instruments and synthesizers. Choose a built-in arrangement or import a track you have permission to use. The original commercial recordings open on Apple Music.
- [Film export](site/src/film.js) runs locally. Your photos, edits and imported music stay in your browser. Clear site data to erase saved preferences and media.

## Run locally

Use Node.js 22 or newer and a browser with WebGL 2.

```sh
git clone https://github.com/jackwangabc6/noel-3d.git
cd noel-3d
npm ci --ignore-scripts
npm run build
npm start
```

Open [localhost](http://127.0.0.1:1226/). The first build downloads and verifies the hand model. After that, the local scene works offline. Windows users can also launch a built copy with `Start-Noel.cmd`.

| Command | What it does |
| --- | --- |
| `npm test` | Build and run the Node test suite |
| `npm run dev` | Serve the built app with browser test pages |
| `npm run portable` then `npm run check:bundle` | Make and verify a local single-file edition |
| `npm run pages` | Prepare a static site in `pages/` with on-demand model loading |

To host a fork, set `NOEL_URL` to your public HTTPS URL with a trailing slash before running the Pages build. Publish the contents of `pages/` at that URL. The main branch contains source and the [gh-pages branch](https://github.com/jackwangabc6/noel-3d/tree/gh-pages) contains the demo.

## Help shape the next Christmas

Which moment made you smile? Where did you get stuck? [Open an issue](https://github.com/jackwangabc6/noel-3d/issues/new/choose) with your device and browser. Please keep personal photos out of public reports. Pull requests are welcome. Include test results and a short clip for visual changes.

[MIT license](LICENSE) · [Third-party credits and model terms](THIRD_PARTY.md) · [Release notes](https://github.com/jackwangabc6/noel-3d/releases)
