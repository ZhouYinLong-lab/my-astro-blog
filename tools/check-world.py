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
    assert rooms.evaluate_all("""links => {
        const map = document.querySelector('.paper').getBoundingClientRect();
        return links.every(link => {
            const box = link.getBoundingClientRect();
            return box.top >= map.top && box.bottom <= map.bottom
                && getComputedStyle(link.querySelector('span')).opacity === '0';
        });
    }""")
    rooms.first.focus()
    expect(select(".room span").first).to_have_css("opacity", "1")
    rooms.first.blur()
    if page.evaluate("matchMedia('(any-hover: hover)').matches"):
        for room in rooms.all():
            room.hover()
            expect(room.locator("span")).to_have_css("opacity", "1")
            page.mouse.move(1, 1)
            expect(room.locator("span")).to_have_css("opacity", "0")
    # Use landmarks on the supplied map, independently of the CSS hit boxes.
    assert select(".paper").evaluate("""paper => {
        const r = paper.getBoundingClientRect();
        const spots = [
            [281, 650, '/'], [710, 245, '/blog/'], [257, 387, '/chores/making/'],
            [359, 262, '/chores/garden/'], [955, 507, '/backyard/'],
            [203, 651, '/friend/'], [999, 280, '/about/'], [222, 465, '/chores/']
        ];
        return spots.every(([x, y, href]) => {
            const element = document.elementFromPoint(r.x + r.width*x/1223, r.y + r.height*y/800);
            return element?.closest('a')?.getAttribute('href') === href;
        });
    }""")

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

    pond = select(".pond")
    expect(pond).to_have_attribute("data-astro-prefetch", "false")
    assert rooms.evaluate_all("links => links.every(a => a.dataset.astroPrefetch === 'false')")
    assert pond.locator("image").get_attribute("href") is None
    title = pond.locator("strong")
    expect(title).to_have_css("opacity", "0")
    bounds = select(".paper").bounding_box()

    def point(x, y):
        return (bounds["x"] + bounds["width"] * x / 1223,
                bounds["y"] + bounds["height"] * y / 800)

    touch = width < 1000
    preview = page.touchscreen.tap if touch else page.mouse.move
    preview(*point(610, 534))
    expect(title).to_have_css("opacity", "1")
    expect(pond.locator("image")).to_have_attribute("data-loaded", "")
    first = pond.get_attribute("href")
    assert pond.evaluate("""pond => {
        const current = JSON.parse(pond.dataset.scenes).find(s => s.href === pond.getAttribute('href'));
        return current.image.startsWith('/world/previews/')
            && current.title === pond.querySelector('strong').textContent
            && current.image === pond.querySelector('image').getAttribute('href');
    }""")
    if not touch:
        # Moving within the water holds the same article. The bridge ends the preview.
        page.mouse.move(*point(666, 572))
        expect(pond).to_have_attribute("href", first)
    preview(*point(764, 428))
    expect(title).to_have_css("opacity", "0")
    preview(*point(854, 390))
    expect(title).to_have_css("opacity", "1")
    expect(pond).not_to_have_attribute("href", first)
    page.keyboard.press("Escape")
    expect(title).to_have_css("opacity", "0")

    page.mouse.move(2, 2)
    rooms.last.focus()
    page.keyboard.press("Tab")
    expect(pond).to_be_focused()
    expect(title).to_have_css("opacity", "1")
    previous = pond.get_attribute("href")
    page.keyboard.press("ArrowRight")
    expect(pond).not_to_have_attribute("href", previous)
    page.keyboard.press("Escape")
    expect(title).to_have_css("opacity", "0")
    page.keyboard.press("Enter")
    expect(title).to_have_css("opacity", "1")
    page.mouse.click(2, 2)
    expect(title).to_have_css("opacity", "0")

    select(".trail-toggle").click()
    expect(select(".shortcuts a")).to_have_count(3)
    expect(select("[data-daily]")).to_be_visible()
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
    # Chromium can cancel the stale image before the delayed response is released.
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


def check_effects(browser, base):
    page = browser.new_page(viewport={"width": 1600, "height": 1000}, device_scale_factor=1.5,
                            reduced_motion="no-preference")
    page.route("https://**", lambda route: route.abort())
    page.add_init_script("""localStorage.setItem('garden.season', 'summer');
        localStorage.setItem('garden.light', 'night');
        localStorage.setItem('garden.weather', 'clear')""")
    requests = []
    page.on("request", lambda req: requests.append(req.url))
    page.goto(base + "/world/", wait_until="domcontentloaded")
    expect_painting(page, "seasons/summer-night")
    canvas = page.locator("garden-air canvas")
    page.wait_for_function("document.querySelector('garden-air canvas').width > 300")

    def pixels():
        return canvas.evaluate("el => el.width * el.height")

    summer = pixels()
    assert summer < 500_000
    # A quick crossing should not request a preview or a full article.
    page.locator(".pond").evaluate("""el => {
        for (let i = 0; i < 12; ++i) {
            el.dispatchEvent(new PointerEvent("pointerenter", { pointerType: "mouse" }));
            el.dispatchEvent(new PointerEvent("pointerleave", { pointerType: "mouse" }));
        }
    }""")
    page.wait_for_timeout(150)
    assert not any("/world/previews/" in url or "/blog/" in url for url in requests)
    page.locator(".dial").click()
    page.locator('input[value="winter"]').check()
    expect_painting(page, "seasons/winter-night")
    winter = pixels()
    assert 0 < winter < summer
    page.locator('input[value="snow"]').check()
    page.wait_for_function("document.querySelector('garden-air canvas').width >= 1000")
    assert summer < pixels() < 800_000
    page.locator('input[value="off"]').check()
    page.wait_for_function("""() => {
        const c = document.querySelector("garden-air canvas");
        return !c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some(v => v);
    }""")
    page.close()
    print("PASS canvas bounds, motion switch and transient hovers")


if __name__ == "__main__":
    assert (DIST / "world/index.html").exists(), "Run the Astro build first"
    handler = functools.partial(Static, directory=str(DIST))
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel=os.getenv("BROWSER_CHANNEL"))
            for size in [(1280, 800), (390, 844), (844, 390), (1105, 1280)]:
                exercise(browser, f"http://127.0.0.1:{server.server_port}", *size)
            check_loading(browser, f"http://127.0.0.1:{server.server_port}")
            check_effects(browser, f"http://127.0.0.1:{server.server_port}")
            browser.close()
        server.shutdown()
