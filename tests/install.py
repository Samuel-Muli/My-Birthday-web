"""Install the exported app in a temporary full Chrome profile, then remove it."""

import os
import tempfile
import threading
from functools import partial
from http.server import ThreadingHTTPServer

from browser import ROOT, QuietHandler
from playwright.sync_api import expect, sync_playwright


def check(profile, server):
    url = f"http://127.0.0.1:{server.server_port}/dist/"
    page = profile.pages[0]
    page.goto(url)
    page.wait_for_function("!!navigator.serviceWorker.controller")
    client = profile.new_cdp_session(page)
    manifest = client.send("Page.getAppManifest")["manifest"]
    assert manifest["id"] == manifest["scope"] == manifest["startUrl"] == url, manifest
    assert manifest["display"] == "kStandalone", manifest
    assert not client.send("Page.getInstallabilityErrors")["installabilityErrors"]
    browser = profile.browser.new_browser_cdp_session()
    app = {"manifestId": url}
    browser.send("PWA.install", {**app, "installUrlOrBundleUrl": url})
    try:
        browser.send("PWA.getOsAppState", app)
        print("Chrome installed the exported PWA.")
        # No open app tab or HTTP server should be needed for a cold launch.
        page.goto("about:blank")
        server.shutdown()

        def launch():
            with profile.expect_page(timeout=20000) as opened:
                browser.send("PWA.launch", app)
            window = opened.value
            expect(window.locator("#welcome")).to_be_visible()
            return window

        window = launch()
        standalone = "matchMedia('(display-mode: standalone)').matches"
        if window.evaluate(standalone):
            print("Chrome launched standalone by default.")
        else:
            # Chrome's profile can prefer browser tabs regardless of the manifest.
            # Exercise the real app-window preference, without emulating media.
            print("Profile opened a tab. Choosing Open as window and relaunching.")
            window.close()
            browser.send("PWA.changeAppUserSettings", {**app, "displayMode": "standalone"})
            window = launch()
        window.wait_for_function(standalone, timeout=6000)
        window.click("#stats")
        expect(window.locator("#statsGrid button")).to_have_count(6)
        print("Offline standalone launch and age stats passed.")
    finally:
        browser.send("PWA.uninstall", app)


if __name__ == "__main__":
    handler = partial(QuietHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with tempfile.TemporaryDirectory() as data:
            context = pw.chromium.launch_persistent_context(
                data, headless=False, no_viewport=True, executable_path=os.environ["BROWSER_BIN"]
            )
            try:
                check(context, server)
            finally:
                context.close()
                server.shutdown()
