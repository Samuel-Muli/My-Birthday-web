# Web audit and release checks

The original page evaluated the date only at startup, had no manifest or worker, and left a slide timeout running when paused. Inactive screens could still receive keyboard focus. A rejected video play request advanced past the film.

The current build uses a live local calendar, hidden inactive sections, native dialogs, a single cancellable stage deadline, explicit retry controls, and separate shell and media caches. Animation respects reduced motion. The gallery uses previews for the large originals.

## Run the checks

Run from the project root. The browser checks need Python 3, Playwright and a Chromium build with MP3 and H.264/AAC support. They start their own loopback servers and disposable browser contexts. Set `BROWSER_BIN` to the path of a compatible Chromium or Chrome executable to use an existing installation.

```sh
node --test tests/time.test.js
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/resilience.py
```

- **Calendar** covers invalid dates, leap days, birthday rollover, elapsed units and cancellation. Run with a timezone such as America/New_York to include daylight saving transitions.
- **Browser** checks eight viewport sizes, keyboard and pointer controls, midnight rollover, the manifest, browser installability diagnostics and offline download. It stops the test server before reloading, checks partial responses, shows all six photos and exercises music, film seeking and completion, skip, replay and removal of saved files.
- **Resilience** checks touch events, reduced motion, missing files, retry and service worker replacement under a subfolder. The install prompt events are simulated. The test confirms that an unrelated cache survives the upgrade.

Use the supplied settings and original media for the automated checks. The tests expect their names, dates, lengths and dimensions. A deliberate invalid byte range should return HTTP 416. A separate failure test deliberately requests absent files.

The manifest intentionally uses the start URL as its default identity. An explicit relative ID can resolve to the origin root and collide with other apps hosted under different paths. The subdirectory tests check the computed ID, scope and launch URL together.

## Device checks

Follow [the installation guide](../ANDROID_SETUP.md) on a physical Android device and iPhone. Verify the actual installation sheet, standalone launch, offline cold start, speaker output, rotation, large text and any APK build. Headless browser tests cannot verify those OS interactions.

## Installed desktop Chrome

The [browser workflow](../.github/workflows/browser.yml) also runs `node tools/export.mjs` and `python tests/install.py` in a graphical environment. The installation test needs a full Chrome executable in `BROWSER_BIN` with the DevTools PWA domain. It uses a temporary browser profile, installs the exported subdirectory, stops the server, launches the app in standalone mode, checks the age controls and removes the test installation.
