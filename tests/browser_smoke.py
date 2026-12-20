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
                page.goto(f"http://127.0.0.1:{server.server_port}/{ROOT.name}/citizenship-travel-day-example/")
                page.locator("#summary progress").wait_for()
                assert "1,113.5 of 1,095" in page.locator("#summary").inner_text()
                assert not errors, errors
                browser.close()
        finally:
            server.shutdown()


def exercise(page):
    page.click("#example")
    assert "1,113.5 of 1,095" in page.locator("#summary").inner_text()
    assert page.locator(".trip-count").all_text_contents() == [
        "13 full days away in this window", "0 full days away in this window"]
    page.locator(".adjust button").nth(1).click()
    assert page.input_value("#application") == "2026-07-08"
    assert "1,120.5" in page.locator("#summary").inner_text()
    assert "2026-07-08" in page.locator("#print-summary").text_content()
    page.locator(".adjust button").first.click()
    page.click("#add-trip")
    page.get_by_label("Departure date").last.fill("2025-09-05")
    assert "Enter both dates" in page.locator("#status").inner_text()
    page.get_by_label("Return date").last.fill("2025-09-08")
    assert "1,111.5 of 1,095" in page.locator("#summary").inner_text()
    assert page.locator("#print").is_enabled()
    page.locator(".same").last.click()
    assert page.get_by_label("Return date").last.input_value() == "2025-09-05"
    assert "1,113.5" in page.locator("#summary").inner_text()
    page.locator("#trips .remove").first.click()
    assert "1,126.5" in page.locator("#summary").inner_text()
    page.locator(".undo:visible").click()
    assert page.get_by_label("Departure date").first.input_value() == "2025-07-01"
    assert "1,113.5" in page.locator("#summary").inner_text()
    page.locator("#trips .remove").last.click()
    page.once("dialog", lambda d: d.dismiss())
    page.click("#example")
    assert page.locator(".undo:visible").count() == 1
    page.click("#clear")
    assert not page.locator(".undo:visible").count()
    assert not page.locator("#trips input").count()
    assert not page.locator("#print-summary").text_content()
    assert page.locator("#print").is_disabled()


if __name__ == "__main__":
    main()
