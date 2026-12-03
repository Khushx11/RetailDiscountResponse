"""Check the aggregate dashboard and, when configured, the archived checkpoints."""
import os
from pathlib import Path
import subprocess
import sys

from playwright.sync_api import expect, sync_playwright


root = Path(__file__).resolve().parents[1]
command = [sys.executable, str(root / "portfolio_demo.py"), "--port", "0"]
evidence = os.environ.get("RETAIL_EVIDENCE")
if evidence:
    command.extend(["--evidence", evidence])

with subprocess.Popen(command, stdout=subprocess.PIPE, text=True) as server:
    try:
        address = server.stdout.readline().strip().removeprefix("Open ")
        assert address.startswith("http://127.0.0.1:"), address
        with sync_playwright() as browser_tools:
            executable = os.environ.get("RETAIL_CHROMIUM")
            browser = browser_tools.chromium.launch(**(
                {"executable_path": executable} if executable else {"channel": "chrome"}
            ))
            page = browser.new_page(viewport={"width": 1280, "height": 900}, reduced_motion="reduce")
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(address)
            expect(page.get_by_role("heading", name="Retail Discount Response")).to_be_visible()
            page.keyboard.press("Tab")
            expect(page.get_by_role("link", name="Skip to analysis")).to_be_focused()
            page.keyboard.press("Enter")
            expect(page.locator("#performance")).to_be_focused()
            expect(page.locator("#metrics")).to_contain_text("405,992")
            expect(page.get_by_text("405,992", exact=True)).to_have_count(1)
            expect(page.locator(".study-strip")).to_contain_text("578,053")
            expect(page.locator(".study-strip")).to_contain_text("191,305")
            expect(page.locator(".photo-label")).to_have_text("Forecast weeks · Dec 2016 to Mar 2020")
            for label in ("67.48%", "69.50%", "72.92%", "97.31%"):
                expect(page.locator("#models").get_by_text(label, exact=True)).to_be_visible()
            expect(page.locator("#models .fill").first).to_have_css("animation-name", "none")

            result = page.locator("#support-value")
            picker = page.get_by_label("Tested markdown")
            expect(picker.locator("option")).to_have_count(7)
            for discount, share in [
                ("60", "81.29%"), ("50", "19.78%"), ("40", "43.07%"),
                ("30", "13.61%"), ("20", "16.49%"), ("10", "21.85%"), ("0", "11.95%"),
            ]:
                picker.select_option(discount)
                expect(result).to_have_text(share)

            if evidence:
                expect(page.locator(".nav > .mode")).to_have_text("Local checkpoint replay")
                expect(page.locator("#context")).to_contain_text("Forecast week")
                expect(page.locator("#context")).to_contain_text("Product")
                slider = page.get_by_role("slider")
                expect(slider).to_have_value("30")
                slider.focus()
                page.keyboard.press("ArrowRight")
                expect(slider).to_have_value("31")
                expect(page.locator("#replay-announcement")).to_contain_text("31% off")
                expect(page.locator("#replay-announcement")).to_contain_text("LightGBM Tweedie")
                expect(page.locator("#curve")).to_be_visible()
                page.get_by_text("View all 61 forecast values as a table").click()
                expect(page.locator("#forecast-table tr")).to_have_count(61)
                expect(page.locator("#forecast-table [aria-current]")).to_contain_text("31%")
                page.get_by_text("View all 61 forecast values as a table").click()
            else:
                expect(page.get_by_text("Local evidence archive required")).to_be_visible()
                expect(page.get_by_role("slider")).to_have_count(0)
                expect(page.locator(".nav > .mode")).to_have_text("Historical evaluation")
            assert page.locator("#lookbook-image").evaluate("img => img.naturalWidth > 0")

            shots = os.environ.get("RETAIL_SCREENSHOTS")
            for width in (1280, 800, 480, 390):
                page.set_viewport_size({"width": width, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), width
                if shots and width in (1280, 390):
                    page.evaluate("window.scrollTo(0, 0)")
                    page.screenshot(path=Path(shots) / f"retail-{width}.png", full_page=False)
            page.get_by_text("Menu", exact=True).click()
            page.get_by_role("navigation", name="Mobile study sections").get_by_text("Historical coverage").click()
            expect(page.locator("#support")).to_be_focused()
            picker.focus()
            expect(picker).to_be_focused()
            if not evidence:
                page.route("**/api/study", lambda route: route.fulfill(status=503))
                page.route("**/lookbook.webp", lambda route: route.fulfill(status=404))
                page.reload()
                expect(page.get_by_role("alert")).to_have_text("Study data unavailable · Check the local server.")
                expect(page.locator("#analysis")).to_be_hidden()
                expect(page.locator("#lookbook-image")).to_be_hidden()
                expect(page.get_by_text("Illustrative clothing display")).to_be_visible()
            assert not errors, errors
    finally:
        server.terminate()
