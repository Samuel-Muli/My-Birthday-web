"""Integration checks with the supplied settings. No external server or profile needed."""

import os
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url, disconnect):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
    page.set_default_timeout(10000)
    page.goto(url)
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    el = page.locator
    click = page.click
    key = page.keyboard.press
    cdp = page.context.new_cdp_session(page)
    manifest = cdp.send("Page.getAppManifest")
    assert not manifest["errors"], manifest["errors"]
    issues = cdp.send("Page.getInstallabilityErrors")["installabilityErrors"]
    assert not issues, issues
    print("Manifest and Chromium installability checks passed")
    page.clock.set_fixed_time("2026-03-28T20:59:59Z")
    page.reload()
    expect(el("#clock strong").last).to_have_text("01")
    page.clock.set_fixed_time("2026-03-28T21:00:00Z")
    expect(el("#start")).to_contain_text("Open surprise")
    page.clock.set_fixed_time("2026-12-18T09:00:00Z")
    expect(el("#start")).to_contain_text("Preview surprise")
    for width, height in [
        (320, 568),
        (375, 667),
        (390, 844),
        (768, 1024),
        (844, 390),
        (1280, 720),
        (1440, 900),
        (1920, 1080),
    ]:
        page.set_viewport_size({"width": width, "height": height})
        assert page.evaluate(
            "document.body.scrollWidth <= innerWidth && document.body.scrollHeight <= innerHeight"
        ), width
    page.set_viewport_size({"width": 1100, "height": 720})
    click("#stats")
    expect(el("#statsGrid button")).to_have_count(6)
    click("#statsGrid button:first-child")
    expect(el("#statsGrid button:first-child")).to_contain_text("Months")
    key("Escape")
    if el("#fullscreen").is_visible():
        click("#fullscreen")
        page.wait_for_function("!!document.fullscreenElement")
        key("f")
        page.wait_for_function("!document.fullscreenElement")
    click("#music")
    page.wait_for_function("soundtrack.currentTime > 0.1")
    key("m")
    expect(el("#music")).to_have_attribute("aria-pressed", "false")
    click("#options")
    click("#reduce")
    page.locator("#volume").fill("30")
    assert page.evaluate("soundtrack.volume") == 0.3
    click("#saveMedia")
    expect(el("#offlineState")).to_contain_text("media saved", timeout=90000)
    click("#preferences .close")
    print("Controls, rollover, responsive layout and media download passed")
    page.context.set_offline(True)
    disconnect()
    page.reload()
    page.wait_for_function("!!navigator.serviceWorker.controller")
    assert not errors, errors
    assert (
        page.evaluate("""async () => {
        const range = async bytes => {
            const res = await fetch(BIRTHDAY.video,{headers:{Range:'bytes='+bytes}});
            return [res.status, (await res.blob()).size];
        };
        return JSON.stringify(await Promise.all(['0-1','-4','90000000-'].map(range)));
    }""")
        == "[[206,2],[206,4],[416,0]]"
    )
    # The deliberate unsatisfiable range above produces a console diagnostic.
    assert all("416" in error for error in errors), errors
    errors.clear()
    click("#start")
    page.wait_for_function("soundtrack.currentTime > 0.1")
    expect(el("#reveal")).to_have_text("4")
    key("s")
    expect(el("#reveal")).to_have_text("Happy Birthday")
    click("#skip")
    expect(el("#reveal")).to_have_text("Samuel")
    click("#skip")
    page.wait_for_function("document.querySelector('#picture img')?.naturalWidth")
    click("#pauseSlide")
    photo = el("#picture img").get_attribute("src")
    page.wait_for_timeout(3300)
    assert el("#picture img").get_attribute("src") == photo
    seen = set()
    for i in range(6):
        src = el("#picture img").get_attribute("src")
        seen.add(src)
        click("#nextPhoto")
        page.wait_for_function(
            "s => document.querySelector('#picture img')?.getAttribute('src') !== s", arg=src
        )
    assert len(seen) == 6
    click("#previous")
    key("p")
    page.wait_for_function("document.querySelector('video')?.currentTime > 0.15")
    assert page.evaluate("soundtrack.paused && document.querySelector('video').videoWidth === 1920")
    key("Space")
    page.wait_for_function("document.querySelector('video').paused")
    page.evaluate("document.querySelector('video').currentTime = 180")
    key("Space")
    page.wait_for_function("document.querySelector('video').currentTime > 180.1")
    page.evaluate("document.querySelector('video').currentTime = 197.7")
    expect(el("#finale")).to_be_visible()
    click("#finalStats button:first-child")
    click("#replay")
    expect(el("#reveal")).to_have_text("5")
    for _ in range(5):
        click("#skip")
    expect(el("#finale")).to_be_visible()
    click("#backHome")
    click("#start")
    click("#exit")
    expect(el("#welcome")).to_be_visible()
    click("#options")
    expect(el("#saveMedia")).to_have_text("Remove saved media")
    click("#saveMedia")
    expect(el("#saveMedia")).to_contain_text("Save photos")
    page.context.set_offline(False)
    assert not errors, errors
    print("Offline reload, ranges, six photos, music, video seek/end, replay and skip passed")


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as playwright:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        # Private browser contexts can disallow installation even for a valid site.
        with tempfile.TemporaryDirectory() as data:
            context = playwright.chromium.launch_persistent_context(
                data, executable_path=os.getenv("BROWSER_BIN"), timezone_id="Africa/Nairobi"
            )
            try:
                check(context.pages[0], f"http://127.0.0.1:{server.server_port}/", server.shutdown)
            finally:
                context.close()
                server.shutdown()
