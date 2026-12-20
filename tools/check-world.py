"""Exercise the built /world/ page offline with Python Playwright and Chromium."""

import functools
import http.server
import os
import threading
from datetime import datetime, timezone
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

DIST = Path(__file__).resolve().parents[1] / "dist"


class Static(http.server.SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionResetError, BrokenPipeError):
            # Navigating away cancels outstanding image requests.
            pass

    def log_message(self, *args):
        pass


def expect_painting(page, name):
    page.wait_for_function("""name => getComputedStyle(document.querySelector('.paper'))
        .backgroundImage.includes('/world/' + name + '.')""", arg=name, timeout=5000)


def exercise(browser, base, width, height):
    page = browser.new_page(
        viewport={"width": width, "height": height},
        has_touch=width < 1000,
        timezone_id="Asia/Shanghai",
        reduced_motion="reduce",
    )
    errors = []
    weather = []
    paintings = set()
    page.on("request", lambda req: paintings.add(req.url) if "/world/seasons/" in req.url else None)
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("https://**", lambda route: route.abort())

    def forecast(route):
        weather.append(route.request.url)
        if width < 500:
            route.abort()
        else:
            route.fulfill(json={"current": {"weather_code": 71}},
                          headers={"Access-Control-Allow-Origin": "*"})

    page.route("https://api.open-meteo.com/**", forecast)
    page.clock.set_fixed_time(datetime(2027, 4, 5, 2, tzinfo=timezone.utc))
    page.goto(base + "/world/", wait_until="domcontentloaded")
    select = page.locator
    world = select(".world")

    def expect_map(season, light):
        key = f"{season}-{light}"
        expect(world).to_have_attribute("data-light", light)
        expect(world).to_have_attribute("data-season", season)
        expect_painting(page, "seasons/" + key)

    expect_map("spring", "day")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not weather
    assert len(paintings) == 1, paintings
    assert select(".paper").evaluate("""paper => {
        const {width, height} = paper.getBoundingClientRect();
        return width > 0 && Math.abs(width * 800 / 1223 - height) < 1;
    }""")

    rooms = select(".room")
    expect(rooms).to_have_count(8)
    expect(select(".room span").first).to_have_css("opacity", "1")
    assert rooms.evaluate_all("""links => links.every(link => {
        const r = document.querySelector('.paper').getBoundingClientRect();
        const get = k => parseFloat(link.style.getPropertyValue('--' + k));
        const x = r.x + r.width * (get('x') + get('w') / 2) / 100;
        const y = r.y + r.height * (get('map-y') + get('map-h') / 2) / 100;
        return document.elementFromPoint(x, y)?.closest('a') === link;
    })""")

    select(".dial").click()
    for light in ("day", "night"):
        select(f'input[value="{light}"]').check()
        for season in ("spring", "summer", "autumn", "winter"):
            select(f'input[value="{season}"]').check()
            expect_map(season, light)
            description = select(".paper").get_attribute("aria-label")
            assert ("夜鹭" in description) == ((season, light) != ("winter", "night"))
    assert len(paintings) == 8, paintings
    select('input[value="suzhou"]').check()
    expect(select(".forecast output")).to_contain_text("模拟" if width < 500 else "有雪")
    assert len(weather) == 1
    select('input[value="off"]').check()
    select('#garden-settings [popovertargetaction="hide"]').click()
    expect(select(".room span").first).to_have_css("opacity", "1")

    select(".pond summary").click()
    page.wait_for_function('document.querySelector(".reflection img").naturalWidth > 0')
    first = select(".reading a").get_attribute("href")
    select('[data-step="1"]').click()
    assert first != select(".reading a").get_attribute("href")
    page.keyboard.press("Escape")
    expect(select(".reading")).to_be_hidden()

    if width >= 1000:
        select(".hide-labels input").check()
        expect(select(".room span").first).to_have_css("opacity", "0")
        select(".hide-labels input").uncheck()
        select(".garden-dog").click()
    else:
        select(".trail-toggle").click()
        select("[data-fetch]").click()
    article = select("[data-pick]")
    first = article.get_attribute("href")
    select("[data-fetch]").click()
    assert first != article.get_attribute("href")
    href = article.get_attribute("href")
    article.click()
    page.wait_for_selector("#content[data-reading-id]")
    page.wait_for_function('localStorage.getItem("garden.read.v1") !== null')
    page.go_back(wait_until="domcontentloaded")
    expect(world).to_have_attribute("data-motion", "off")
    expect_map("winter", "night")
    select(".trail-toggle").click()
    expect(select("#garden-trail ol a").first).to_have_attribute("href", href)
    select("[data-pause]").click()
    select("[data-clear]").click()
    assert page.evaluate('localStorage.getItem("garden.read.v1")') is None
    page.keyboard.press("Escape")
    if width >= 1000:
        # Model a fresh discussion timestamp without writing to GitHub.
        page.evaluate("""() => {
            const lamp = document.querySelector('.lantern');
            lamp.dataset.last = new Date(Date.now() - 1000).toISOString();
            document.dispatchEvent(new Event('astro:page-load'));
        }""")
        expect(select(".lantern")).to_be_visible()
        select(".room[href='/backyard/']").click()
        page.wait_for_function('localStorage.getItem("garden.parlor") !== null')
        page.go_back(wait_until="domcontentloaded")
        page.wait_for_selector(".world[data-season]")
        page.evaluate("""() => {
            const lamp = document.querySelector('.lantern');
            lamp.dataset.last = new Date(Date.now() - 1000).toISOString();
            document.dispatchEvent(new Event('astro:page-load'));
        }""")
        expect(select(".lantern")).to_be_hidden()
    assert not errors, errors
    page.close()
    print(f"PASS {width}x{height}")


def check_loading(browser, base):
    page = browser.new_page(timezone_id="Asia/Shanghai")
    page.route("https://**", lambda route: route.abort())
    page.clock.set_fixed_time(datetime(2027, 4, 5, 2, tzinfo=timezone.utc))
    page.goto(base + "/world/", wait_until="domcontentloaded")

    expect_painting(page, "seasons/spring-day")
    page.locator(".dial").click()
    # A late response must not replace the visitor's more recent choice.
    pending = []
    page.route("**/seasons/summer-day.*", lambda route: pending.append(route))
    with page.expect_request("**/seasons/summer-day.*"):
        page.locator('input[value="summer"]').check()
    expect_painting(page, "seasons/spring-day")
    page.locator('input[value="autumn"]').check()
    expect_painting(page, "seasons/autumn-day")
    with page.expect_event("requestfinished", predicate=lambda req: "summer-day." in req.url):
        pending[0].continue_()
    page.wait_for_load_state("networkidle")
    expect_painting(page, "seasons/autumn-day")

    page.route("**/seasons/winter-day.*", lambda route: route.abort())
    page.locator('input[value="winter"]').check()
    expect_painting(page, "estate-scroll-day")
    page.locator('input[value="night"]').check()
    expect_painting(page, "seasons/winter-night")
    page.close()
    print("PASS late response, missing map and recovery")


if __name__ == "__main__":
    assert (DIST / "world/index.html").exists(), "Run the Astro build first"
    handler = functools.partial(Static, directory=str(DIST))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=os.getenv("BROWSER_CHANNEL"))
            for size in [(1280, 800), (390, 844), (844, 390)]:
                exercise(browser, f"http://127.0.0.1:{server.server_port}", *size)
            check_loading(browser, f"http://127.0.0.1:{server.server_port}")
            browser.close()
        server.shutdown()
