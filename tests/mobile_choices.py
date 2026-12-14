"""Run with Python Playwright and Chromium against the built local preview on port 3000."""
from shutil import which

from playwright.sync_api import sync_playwright


def check_visible(page, selector):
    # A Playwright click alone can scroll a clipped button into view.
    assert page.locator(selector).evaluate("""button => {
        const r = button.getBoundingClientRect();
        return [r.left + 6, r.right - 6].every(x =>
            [r.top + 6, r.bottom - 6].every(y => button.contains(document.elementFromPoint(x, y))));
    }"""), selector


def check_choices(page):
    page.set_default_timeout(6000)
    page.goto("http://127.0.0.1:3000/")
    page.locator('[data-action="practice"]').tap()
    page.wait_for_selector(".hand")
    original = page.evaluate("sessionStorage.getItem('tabletop-practice-state')")

    # Restore after navigation so an outgoing bot poll cannot overwrite the fixture.
    page.add_init_script("""
        const fixture = sessionStorage.getItem('test-choice');
        if (fixture) sessionStorage.setItem('tabletop-practice-state', fixture);
    """)

    def prompt(kind, layout="classic2"):
        page.evaluate("""([original,kind,layout]) => {
            const data = JSON.parse(original), room = data.room;
            const other = room.players[1].id;
            room.turn = room.host;
            const giving = ['favor','contribute'].includes(kind);
            room.pending = {
                kind, actor: giving ? other : room.host, target: giving ? room.host : other,
                destination: 'deck', cards: room.deck.slice(0,3), card: room.deck[0],
                kitten: room.deck[0], bury: true, expires: Date.now()+90000
            };
            if (kind === 'revive') room.players[1].alive = false;
            sessionStorage.setItem('test-choice', JSON.stringify(data));
            localStorage.setItem('tabletop-layout',layout);
        }""", [original, kind, layout])
        page.reload()
        page.wait_for_function("typeof window.__gameCleanup === 'function'")
        page.wait_for_selector(".reaction-banner")
        page.evaluate("document.fonts.ready")

    for width, height in [(320, 568), (568, 320), (390, 844)]:
        page.set_viewport_size({"width": width, "height": height})
        for layout in ["classic2", "social"]:
            prompt("alter", layout)
            save = '[data-action="reorder"]'
            move = '[data-move="0"][data-direction="1"]'
            check_visible(page, move)
            check_visible(page, save)
            page.locator(move).tap()
            check_visible(page, save)
            page.locator(save).tap()
            page.wait_for_selector(".phone-choice", state="detached")
            assert page.evaluate("""original => {
                const before = JSON.parse(original).room.deck;
                const after = JSON.parse(sessionStorage.getItem('tabletop-practice-state')).room;
                return !after.pending && [1,0,2].every((j,i) => after.deck[i].id === before[j].id);
            }""", original)

        for kind, selector in [
            ("dig", "[data-action=dig-next]"), ("reinsert", "#reinsert-form button"),
            ("survive", "[data-action=zombie-die]"), ("revive", "#revive-form button"),
            ("favor", "[data-action=give]"), ("contribute", "[data-action=give]"),
        ]:
            prompt(kind)
            check_visible(page, selector)
        print(f"{width}x{height} passed")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=which("chromium"))
        check_choices(browser.new_page(is_mobile=True, has_touch=True))
        browser.close()
