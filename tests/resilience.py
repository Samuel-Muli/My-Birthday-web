"""Failure, upgrade, prompt wiring and touch tests in an isolated site copy."""

import os
import shutil
import tempfile
import threading
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path

from browser import ROOT, QuietHandler
from playwright.sync_api import expect, sync_playwright


def check(browser, root, base):
    context = browser.new_context(
        viewport={"width": 360, "height": 640},
        is_mobile=True,
        has_touch=True,
        reduced_motion="reduce",
        timezone_id="Africa/Nairobi",
    )
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.set_default_timeout(9000)
    page.goto(base)
    page.wait_for_function("!!navigator.serviceWorker.controller")
    metadata = context.new_cdp_session(page).send("Page.getAppManifest")["manifest"]
    assert metadata["startUrl"] == metadata["scope"] == metadata["id"] == base, metadata
    assert page.evaluate("document.body.classList.contains('reduced')")
    page.tap("#options")
    # Headless Chromium cannot present a real OS install sheet. Exercise just
    # the browser-event contract, including dismissal and a later installation.
    page.evaluate("""() => {
      const event = new Event('beforeinstallprompt', {cancelable:true});
      event.prompt = async () => { window.prompted = true; };
      event.userChoice = Promise.resolve({outcome:'dismissed'});
      window.dispatchEvent(event);
    }""")
    page.tap("#install")
    assert page.evaluate("window.prompted")
    page.evaluate("window.dispatchEvent(new Event('appinstalled'))")
    expect(page.locator("#installHelp")).to_contain_text("installed")
    page.tap("#preferences .close")
    page.tap("#start")
    page.tap("#skip")
    page.tap("#skip")
    page.tap("#skip")
    page.tap("#pauseSlide")
    page.tap("#nextPhoto")
    page.tap("#skip")
    page.wait_for_function("document.querySelector('video')?.currentTime > 0.05")
    page.tap("#skip")
    assert page.evaluate("document.querySelector('#confetti').width === 0")
    page.tap("#backHome")
    print("Touch navigation, reduced motion and simulated install events passed")

    old_shell = page.evaluate(
        "(async () => (await caches.keys()).find(key => key.includes(':shell-')))()"
    )
    page.evaluate("caches.open('unrelated-site').then(() => true)")
    worker = root / "sw.js"
    worker.write_text(worker.read_text().replace("const VERSION =", 'const VERSION = "test-" +'))
    page.evaluate("navigator.serviceWorker.ready.then(r => r.update()).then(() => true)")
    page.wait_for_function("async () => !!(await navigator.serviceWorker.ready).waiting")
    assert old_shell in page.evaluate("caches.keys()")
    page.close()
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.wait_for_function("async key => !(await caches.keys()).includes(key)", arg=old_shell)
    assert "unrelated-site" in page.evaluate("caches.keys()")
    print("Service worker upgrade under a subpath and cache isolation passed")
    context.close()

    context = browser.new_context(service_workers="block")
    page = context.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    page.evaluate("""() => {
        BIRTHDAY.photos = [{src:'absent.jpg'}];
        BIRTHDAY.video = 'absent.mp4';
        BIRTHDAY.music = 'absent.mp3';
        BIRTHDAY.countdownFrom = 1;
        BIRTHDAY.textMs = 150;
    }""")
    page.click("#start")
    expect(page.locator("#notice")).to_contain_text("Music unavailable")
    expect(page.locator("#picture")).to_have_text("Photo unavailable")
    expect(page.locator("#retry")).to_be_visible()
    page.click("#retry")
    expect(page.locator("#retry")).to_be_visible()
    page.click("#skip")
    expect(page.locator("#finale")).to_be_visible()
    page.click("#replay")
    page.click("#exit")
    page.wait_for_timeout(1300)
    expect(page.locator("#welcome")).to_be_visible()
    assert not errors, errors
    print("Automatic transitions, missing media, retry, exit and stale timer cancellation passed")
    context.close()


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
        site = Path(tmp) / "birthday"
        shutil.copytree(
            ROOT, site, ignore=shutil.ignore_patterns(".git", "dist", "tests", "node_modules")
        )
        handler = partial(QuietHandler, directory=tmp)
        with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            browser = pw.chromium.launch(executable_path=os.getenv("BROWSER_BIN"))
            try:
                check(browser, site, f"http://127.0.0.1:{server.server_port}/birthday/")
            finally:
                browser.close()
                server.shutdown()
