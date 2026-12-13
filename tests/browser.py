"""Optional browser smoke checks. Requires Playwright for Python and Google Chrome."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = ROOT / 'docs' / 'screenshots'


class LocalHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, url, width, height):
    mobile = width < 650
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=mobile, has_touch=mobile, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda response: errors.append(response.url) if response.status >= 400 else None)
    page.set_default_timeout(4000)

    def snap(name):
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert page.evaluate('Array.from(document.images).every(img => img.complete && img.naturalWidth > 0)')
        if name and width != 320:
            page.screenshot(path=SHOTS / (name + '.jpg'), quality=88, animations='disabled')

    def click(query):
        target = page.locator(query).first
        if mobile:
            target.tap()
        else:
            target.click()

    page.goto(url)
    expect(page.locator('.card')).to_have_count(3)
    expect(page.locator('.brand')).to_have_text('NourishList')
    expect(page).to_have_title('Recipes · NourishList')
    expect(page.get_by_role('heading', name='I’m Hungry', exact=True)).to_be_visible()
    expect(page.locator('.intro-note')).to_contain_text('made in my kitchen')
    snap('cookbook-mobile' if mobile else 'cookbook-desktop')
    page.get_by_role('searchbox').fill('spinach')
    expect(page.locator('.card')).to_have_count(1)
    expect(page.locator('.card h2')).to_contain_text('chicken')
    page.get_by_role('searchbox').fill('impossible')
    click('[data-action=clear]')
    click('[data-filter="30 min or less"]')
    expect(page.locator('.card')).to_have_count(1)
    click('[data-filter=All]')
    click('[data-fav="honey-garlic-salmon"]')
    click('#nav-favorites')
    expect(page.locator('.card')).to_have_count(1)
    click('.card a')
    expect(page.locator('h1')).to_have_text('Honey garlic salmon')
    expect(page.locator('.serving-photo figcaption')).to_contain_text('Liat Portal')
    expect(page.locator('.serving-photo a').last).to_have_attribute('href','https://creativecommons.org/licenses/by-sa/4.0/')
    click('[data-action=more]')
    expect(page.locator('#ingredients-list')).to_contain_text('3 salmon fillets')
    click('[data-check=prep0]')
    click('[data-action=basket]')
    page.reload()
    expect(page.locator('output')).to_contain_text('3 servings')
    expect(page.locator('[data-check=prep0]')).to_be_checked()
    click('[data-action=cook]')
    expect(page.get_by_role('dialog')).to_be_visible()
    click('[data-action=timer]')
    expect(page.locator('.timer')).to_contain_text('Cancel timer')
    click('[data-action=timer]')
    click('[data-action=next]')
    click('[data-action=close]')
    click('[data-action=cook]')
    expect(page.locator('#cook-title')).to_have_text('Mix the glaze')
    click('[data-action=next]')
    click('[data-action=next]')
    expect(page.get_by_role('dialog')).not_to_be_visible()
    expect(page.locator('.recipe-video')).to_have_count(0)
    # Inject metadata in this temporary browser only; no sample video is shipped.
    page.evaluate("""() => {
      recipe.video = {src:'media/my-take.mp4', caption:'I made this'};
      route();
    }""")
    expect(page.locator('.recipe-video h2')).to_have_text('From my kitchen')
    expect(page.locator('.recipe-video video')).to_have_attribute('preload','none')
    expect(page.locator('.recipe-video source')).to_have_attribute('src','media/my-take.mp4')
    page.evaluate("() => { delete recipe.video; route(); }")
    expect(page.locator('.recipe-video')).to_have_count(0)
    click('#nav-groceries')
    expect(page.locator('.grocery')).to_contain_text('3 salmon fillets')
    click('[data-check=shop0]')
    page.reload()
    expect(page.locator('[data-check=shop0]')).to_be_checked()
    click('[data-remove="honey-garlic-salmon"]')
    expect(page.locator('#cart')).to_have_text('0')
    click('#nav-recipes')
    click('a[href="#recipe/garlic-chicken-pasta"]')
    expect(page.locator('#ingredients-list')).to_contain_text('¾ cup heavy cream')
    click('[data-action=less]')
    expect(page.locator('#ingredients-list')).to_contain_text('⅜ cup heavy cream')
    click('a[href$="/steps"]')
    expect(page.locator('#preparation')).to_be_in_viewport()
    page.goto(url+'#ingredients')
    expect(page.locator('#ingredients')).to_be_in_viewport()
    expect(page.locator('#ingredients-list input')).to_have_count(20)
    click('[data-check=prep0]')
    click('[data-check=prep1]')
    if width == 390:
        snap('recipe-checklist')
    page.goto(url+'#preparation')
    expect(page.locator('#preparation')).to_be_in_viewport()
    if width == 390:
        snap('recipe-steps')
    page.goto(url+'#steps')
    expect(page.locator('#preparation')).to_be_in_viewport()
    expect(page.locator('[data-check=prep0]')).to_be_checked()
    page.goto(url+'#recipe/tofu-coconut-curry')
    page.wait_for_load_state('load')
    expect(page.locator('h1')).to_have_text('Crispy tofu coconut curry')
    page.wait_for_timeout(180)
    snap('recipe-mobile' if mobile else 'recipe-desktop')
    click('[data-action=cook]')
    click('[data-action=next]')
    click('[data-action=next]')
    if mobile:
        snap('cook-mode')
    click('[data-action=close]')
    click('[data-action=reset]')
    expect(page.locator('#prep-progress')).to_contain_text('0 of 20')
    assert not errors, errors
    print('PASS',width,'index, filters, favorite, 3 recipes, serving fractions, progress, groceries, timer, legacy URLs')
    ctx.close()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(LocalHandler, directory=ROOT))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='chrome', headless=True, chromium_sandbox=True)
            for width, height in [(1440, 960), (390, 844), (320, 780)]:
                check(browser, 'http://127.0.0.1:' + str(server.server_port) + '/', width, height)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
