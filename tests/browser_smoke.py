"""Exercise the built tool at its normal project subpath."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / ROOT.name)
        handler = partial(SimpleHTTPRequestHandler, directory=temporary)
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("COOLCODE_TEST_CHROMIUM"))
                page = browser.new_page(viewport={"width": 390, "height": 844})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/{ROOT.name}/")
                page.locator("#calculator").wait_for()
                exercise(page)
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                assert not errors, errors
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                browser.close()
        finally:
            server.shutdown()


def exercise(page):
    page.click("#example")
    assert "1,113.5 of 1,095" in page.locator("#summary").inner_text()
    page.click("#add-trip")
    page.get_by_label("Departure date").last.fill("2025-09-05")
    assert "Enter both dates" in page.locator("#status").inner_text()
    page.get_by_label("Return date").last.fill("2025-09-08")
    assert "1,111.5 of 1,095" in page.locator("#summary").inner_text()
    assert page.locator("#print").is_enabled()
    page.click("#clear")
    assert page.locator("#print").is_disabled()


if __name__ == "__main__":
    main()
