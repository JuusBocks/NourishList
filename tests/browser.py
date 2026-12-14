"""Optional browser smoke checks. Requires Playwright for Python and Google Chrome."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import re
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
    expect(page.locator('#count')).to_have_text('1 recipe · 2 placeholders')
    for slot in (1, 2):
        click(f'a[href="#recipe/recipe-placeholder-{slot}"]')
        expect(page.locator('h1')).to_have_text(f'Lorem ipsum 0{slot}')
        expect(page.locator('.serving-photo img')).to_have_attribute('src','art/recipe-placeholder.svg')
        expect(page.locator('[data-action=basket], [data-action=cook], [data-fav]')).to_have_count(0)
        snap(None)
        click('a.back')
    page.goto(url+'#recipe/honey-garlic-salmon')
    expect(page.locator('h1')).to_have_text('Lorem ipsum 02')
    click('a.back')
    page.get_by_role('searchbox').fill('spinach')
    expect(page.locator('.card')).to_have_count(0)
    page.get_by_role('searchbox').fill('jasmine')
    expect(page.locator('.card')).to_have_count(1)
    expect(page.locator('.card h2')).to_contain_text('coconut curry')
    page.get_by_role('searchbox').fill('impossible')
    click('[data-action=clear]')
    click('[data-filter="30 min or less"]')
    expect(page.locator('.card')).to_have_count(0)
    click('[data-filter=All]')
    click('[data-fav="tofu-coconut-curry"]')
    click('#nav-favorites')
    expect(page.locator('.card')).to_have_count(1)
    click('.card a')
    expect(page.locator('h1')).to_have_text('Crispy tofu coconut curry')
    expect(page.locator('.serving-photo figcaption')).to_contain_text('Anna Korcheva')
    expect(page.locator('.serving-photo a').last).to_have_attribute('href','https://creativecommons.org/licenses/by-sa/4.0/')
    click('[data-action=more]')
    expect(page.locator('#ingredients-list')).to_contain_text('1½ cups uncooked jasmine rice')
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
    expect(page.locator('#cook-title')).to_have_text('Season the tofu')
    for _ in range(5):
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
    expect(page.locator('.grocery')).to_contain_text('1½ cups uncooked jasmine rice')
    click('[data-action=plan-shop]')
    shop=page.get_by_role('dialog',name='Plan a store trip')
    expect(shop).to_be_visible()
    shop.locator('#shop-store').select_option('kroger-windward')
    expect(shop).to_contain_text('12870 Highway 9 N')
    question=shop.get_by_role('textbox',name='Question to paste')
    expect(question).to_have_value(re.compile('Windward Commons.*12870 Highway 9 N'))
    expect(shop.get_by_role('link',name='Open Kroger Shopping Assistant')).to_have_attribute('href','https://www.kroger.com/shoppingassistant')
    page.evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.aisleCopy=text}}})")
    shop.get_by_role('button',name='Copy aisle question').click()
    assert page.evaluate('window.aisleCopy')==question.input_value()
    shop.get_by_role('button',name='Copy grocery list only').click()
    assert '1½ cups uncooked jasmine rice' in page.evaluate('window.aisleCopy')
    assert 'Windward Commons' not in page.evaluate('window.aisleCopy')
    shop.locator('#shop-store').select_option('walmart-windward')
    expect(shop.get_by_role('link',name='Walmart Store Maps guide')).to_have_attribute('href','https://www.walmart.com/cp/find-an-item-store-maps/6422847')
    expect(shop.get_by_role('textbox',name='Unchecked groceries')).to_have_value(re.compile('1½ cups uncooked jasmine rice'))
    expect(shop.get_by_role('button',name='Copy aisle question')).to_have_count(0)
    shop.locator('#shop-store').select_option('kroger-windward')
    expect(shop.get_by_role('link',name='Kroger app for iPhone')).to_have_attribute('href','https://apps.apple.com/us/app/kroger/id403901186')
    expect(shop.get_by_role('link',name='Kroger app for Android')).to_have_attribute('href','https://play.google.com/store/apps/details?id=com.kroger.mobile')
    expect(shop.get_by_role('link',name='Kroger Store Mode guide')).to_have_attribute('href','https://www.kroger.com/i/ways-to-shop/store-mode_02-25')
    expect(shop.locator('#shop-store option')).to_have_count(16)
    expect(shop.get_by_role('link',name='Directions')).to_have_attribute('href',re.compile('https://www.google.com/maps/dir/'))
    expect(shop).to_contain_text('not a floor plan or live aisle data')
    expect(shop.locator('.route-line span').first).to_have_text('Start')
    expect(shop.locator('.route-line span').last).to_have_text('Checkout')
    honey=shop.locator('.route-stops ul > li').filter(has_text='3 tbsp cornstarch').first
    honey.locator('summary').click()
    honey.locator('[data-note]').fill('7')
    honey.locator('[data-shop=save-note]').click()
    expect(shop).to_contain_text('Aisle 7 · Saved by you')
    shop.locator('#shop-store').select_option('publix-bethany')
    expect(shop).to_contain_text('13800 Highway 9 N')
    expect(shop.get_by_text('Aisle 7 · Saved by you')).to_have_count(0)
    shop.locator('#shop-store').select_option('kroger-windward')
    expect(shop.get_by_text('Aisle 7 · Saved by you')).to_be_visible()
    shop.get_by_role('button',name='Mark 1½ cups uncooked jasmine rice picked up',exact=True).click()
    expect(shop.get_by_role('button',name='Mark 1½ cups uncooked jasmine rice picked up',exact=True)).to_have_count(0)
    if mobile:
        snap('shopping-route')
    shop.get_by_role('button',name='Close shopping planner').click()
    expect(page.locator('#grocery-count')).to_have_text('1 of 20 picked up')
    click('[data-action=draft-shop]')
    delivery=page.get_by_role('dialog',name='Draft delivery')
    expect(delivery).to_contain_text('Nothing is sent or ordered')
    value=delivery.locator('#shop-draft').input_value()
    assert '1½ cups uncooked jasmine rice' not in value and '3 tbsp cornstarch' in value,value
    page.evaluate("Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => {window.copiedDraft=text}}, configurable:true})")
    delivery.get_by_role('button',name='Copy draft').click()
    expect(delivery.get_by_role('status')).to_contain_text('No order placed.')
    assert page.evaluate('window.copiedDraft') == value
    expect(delivery.get_by_role('link',name='Open Uber Eats')).to_have_attribute('href','https://www.ubereats.com/near-me/grocery')
    delivery.locator('#shop-provider').select_option('instacart')
    delivery.locator('#shop-replace').select_option('similar')
    expect(delivery.locator('#shop-draft')).to_have_value(re.compile('similar size or brand is OK'))
    if mobile:
        snap('delivery-draft')
    delivery.get_by_role('button',name='Close shopping planner').click()
    page.reload()
    expect(page.locator('#grocery-count')).to_have_text('1 of 20 picked up')
    click('[data-action=plan-shop]')
    expect(shop.locator('#shop-store')).to_have_value('kroger-windward')
    expect(shop.get_by_text('Aisle 7 · Saved by you')).to_be_visible()
    shop.locator('#shop-zip').fill('30350')
    shop.locator('#shop-zip').press('Tab')
    expect(shop.get_by_role('button',name='Look up ZIP')).to_be_visible()
    def store_response(route):
        assert "Zip_Code%3D%2730350%27" in route.request.url, route.request.url
        route.fulfill(json={'features':[{'attributes':{
          'ObjectId':1,'Store_Name':'Fixture Supermarket','Store_Street_Address':'90 Demo Lane',
          'Additonal_Address':'','City':'Atlanta','State':'GA','Zip_Code':'30350','Store_Type':'Supermarket'
        }}]})
    page.route('https://services1.arcgis.com/**',store_response)
    shop.get_by_role('button',name='Look up ZIP').click()
    expect(shop).to_contain_text('1 USDA-listed store for 30350')
    shop.locator('#shop-store').select_option(label='Fixture Supermarket')
    expect(shop).to_contain_text('90 Demo Lane')
    expect(shop).to_contain_text('USDA directory listing')
    shop.get_by_role('button',name='Use another store').click()
    shop.locator('#custom-store-name').fill('Sample grocery')
    shop.locator('#custom-store-address').fill('123 Demo Street')
    shop.get_by_role('button',name='Use this store',exact=True).click()
    expect(shop).to_contain_text('123 Demo Street')
    shop.get_by_role('button',name='Close shopping planner').click()
    click('[data-action=uncheck]')
    click('[data-check=shop0]')
    page.reload()
    expect(page.locator('[data-check=shop0]')).to_be_checked()
    click('[data-remove="tofu-coconut-curry"]')
    expect(page.locator('#cart')).to_have_text('0')
    click('#nav-recipes')
    click('a[href="#recipe/tofu-coconut-curry"]')
    expect(page.locator('#ingredients-list')).to_contain_text('1½ cups uncooked jasmine rice')
    click('[data-action=less]')
    expect(page.locator('#ingredients-list')).to_contain_text('1 cup uncooked jasmine rice')
    click('[data-action=reset]')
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
    print('PASS',width,'recipes, legacy URLs, grocery checklist, store route, saved aisle notes, and delivery draft')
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
