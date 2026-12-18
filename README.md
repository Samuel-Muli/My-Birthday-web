# Birthday Surprise for the web

A personal countdown, photo album and birthday film set against a lantern-lit lake. The page runs on a static host with HTML, CSS and JavaScript. Fonts, artwork and media are local.

![The birthday greeting in Chromium, with the music, exit and skip controls](docs/celebration.jpg)

Use **Preview surprise** to run the full sequence on any date. On the birthday, the countdown becomes **Open surprise**. The show includes a five-second count, a greeting, the recipient’s name, a shuffled album, the film and a confetti finale. The [Tkinter desktop app](https://github.com/Samuel-Muli/Birthday) has its own settings and build.

## Run locally

Clone the repository and start any static server from its root. This example uses Python 3. No package installation or build is required for the app.

```sh
git clone https://github.com/Samuel-Muli/My-Birthday-web.git
cd My-Birthday-web
python -m http.server 8080 --bind 127.0.0.1
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Use `python3` or `py` if that is your Python command. Opening the HTML file directly supports a basic local preview. Use localhost or HTTPS for the service worker.

## Use the show

- **Age stats** displays six live totals. Choose any card to cycle the order. The same cards appear in the finale.
- **Music** toggles the soundtrack. Starting the surprise requests playback unless you have switched the music off. **Settings** includes volume, reduced motion and offline access.
- **Pause** holds the current photo. Move backward or forward without resuming. **Skip** advances one stage. **Exit** returns to the countdown.
- The film uses the browser’s controls. The soundtrack stops before the film. If autoplay is blocked, press play in the video. **Play again** restarts the opening sequence.

| Key | Action |
| --- | --- |
| Tab, Shift+Tab, Enter | Navigate and activate controls |
| M / F | Music / fullscreen when available |
| S / Esc | Skip the stage / close a dialog or return to the start |
| P, Left, Right | Pause or resume photos, previous photo, next photo |
| Space | Play or pause video when a button is not focused |

## Personalize

Edit [settings.js](settings.js). This is a public static application. Anyone with the URL can read the settings and request the media, including original image metadata. Use files you have permission to publish.

| Field | Meaning |
| --- | --- |
| `name`, `dob` | Recipient and local birth date, YYYY-MM-DD. The original web date is March 29. The separate desktop setting is March 25. |
| `message` | Finale text. Use `{name}` for the display name. |
| `photos` | An array of objects with `src`, optional `preview` and descriptive `alt` text. Use local, case-sensitive paths. When changing a photo, also update or remove its preview. |
| `music`, `video` | Paths relative to the project root. An empty string disables that media item. |
| `countdownFrom`, `slideMs`, `textMs` | Count in seconds and photo and greeting durations in milliseconds. |
| `theme` | Light six-digit hex `accent`, `musicVolume` from 0 to 1, and `motion`. The initial motion setting respects the system preference. |

The live clock uses local midnight. Completed years and months and calendar weeks and days are calculated separately from elapsed hours and seconds. As no birth time is provided, elapsed totals assume midnight. February 29 birthdays use March 1 in common years. The preview keeps the current age.

## Hosting, installation and offline use

Publish the repository root on an HTTPS static host such as GitHub Pages, or use the optional export below. Keep paths and filename case intact. The manifest and service worker are relative to the app folder, including when hosted under a subpath. Serve `sw.js` as JavaScript and allow byte ranges for efficient online video seeking.

With Node.js installed, run `node tools/export.mjs` to collect only the app, local fonts and licenses, artwork, and configured media into a new `dist` directory. To avoid mixing releases, the exporter requires an unused destination. For another build, pass a fresh path such as `node tools/export.mjs dist-next`. Upload the **contents** of that directory.

1. Load the site online and check **Settings → Offline access**. The worker caches the small application files first.
2. Choose **Save photos, music & video** while connected. This downloads about 87 MB with the supplied files. Wait for the saved confirmation.
3. Disconnect and reopen the page. Test the slideshow and seek inside the video. **Remove saved media** frees the optional storage.
4. In Android Chrome, use **Install app** in Settings when offered, or the browser’s install menu. See [Android and iPhone installation](ANDROID_SETUP.md) for home-screen setup and optional Android packaging.

For each release, increase `VERSION` in [sw.js](sw.js) and deploy all changes together. Close all app tabs and standalone windows, then reopen online. The new worker cleans up previous caches for this installation. Download media again after an update. Browser storage can also be cleared or evicted independently.

## Files and tests

| Path | Role |
| --- | --- |
| [index.html](index.html), [style.css](style.css) | Semantic screens, responsive layouts and motion preferences |
| [js/time.js](js/time.js), [js/app.js](js/app.js) | Dates, timers, playback, controls and stage transitions |
| [js/effects.js](js/effects.js) | Stars and time-limited confetti |
| [js/offline.js](js/offline.js), [sw.js](sw.js), [manifest.webmanifest](manifest.webmanifest) | Install events, downloads, offline ranges and release updates |
| [assets](assets) | App icons, portrait and wide artwork, photo previews, Playfair Display and DM Sans with OFL licenses |
| [tools/export.mjs](tools/export.mjs), [tests](tests) | Optional staging and regression checks |

The repository includes `aa.jpg`, `bb.jpg`, `cc.jpg`, `dd.jpg`, `ee.jpg`, `ff.jpg`, `Rayvanny_Happy Birthday.mp3` and `Rayvanny_Happy Birthday.mp4`. The three largest photos have lighter WebP previews. Each original remains available as a fallback.

See [the audit and QA guide](docs/QA.md) for the test commands and coverage.

## Troubleshooting

- **No audio** — Use the music button after interacting with the page. Check device volume. Some mobile browsers give the hardware controls priority over software volume.
- **Film unavailable** — Verify MP4 access and H.264/AAC support. Retry, use a compatible browser, or skip to the finale.
- **Offline download fails** — Free storage, verify every configured path and retry while online. An incomplete set can resume from cached files.
- **Old greeting or images** — Check the release version, close every app window and reopen. Update the corresponding preview when replacing an original.
- **Install option missing** — Confirm HTTPS, the manifest and icons. Browser and platform support varies. A shortcut may open in a browser tab.

Personal use. The supplied photos, music and video remain the property of their respective owners.
