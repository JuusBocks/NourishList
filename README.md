# NourishList

My personal collection of meals I’ve made at home, hosted on [GitHub Pages](https://juusbocks.github.io/NourishList/). Pick a recipe, change the servings and check off what you need. Each recipe starts at two servings.

[![Recipe index with tofu curry, chicken pasta and glazed salmon](docs/screenshots/cookbook-desktop.jpg)](https://juusbocks.github.io/NourishList/)

| Dinner | Time | Start here |
| --- | --- | --- |
| [Crispy tofu coconut curry](https://juusbocks.github.io/NourishList/#recipe/tofu-coconut-curry) | 40 min | Press the tofu while the rice cooks. |
| [Creamy garlic chicken pasta](https://juusbocks.github.io/NourishList/#recipe/garlic-chicken-pasta) | 25 min | Reserve a mug of pasta water before draining. |
| [Honey garlic salmon](https://juusbocks.github.io/NourishList/#recipe/honey-garlic-salmon) | 35 min | Roast the potatoes first. |

## From grocery store to dinner table

- **Find dinner.** Search by ingredient, filter by category or cooking time, and heart recipes to keep them in Favorites.
- **Shop.** Set the servings (1–12), then tap **Add to list**. Ingredients stay grouped by recipe. Check off purchases or copy just the remaining items. The list tracks serving changes; cooking time and temperature do not scale.
- **Cook.** Check ingredients as you prep. Cook mode opens at the first unfinished step and keeps ingredient amounts handy. Optional countdowns are visual reminders while viewing that step, not alarms or background notifications. Use **Reset progress** to cook again.
- **Save.** Lists, favorites and progress are kept in this browser, not sent to a server or synced across devices. Print a recipe or the grocery list to keep a paper copy.

| On a phone | Recipe reader | Cook mode |
| --- | --- | --- |
| ![Mobile recipe search](docs/screenshots/cookbook-mobile.jpg) | ![Curry serving controls](docs/screenshots/recipe-mobile.jpg) | ![Air fryer step and timer](docs/screenshots/cook-mode.jpg) |

## Plan a grocery trip

From a recipe, set the servings and tap **Add to list**. On the grocery list, choose **Plan a store trip** or **Draft delivery**.

- **Store trip:** the starter picker lists 15 grocery locations in ZIP 30004. For a different US ZIP, use **Look up ZIP** to query the public [USDA SNAP Retailer Locator](https://www.fna.usda.gov/snap/retailer-locator), or open Maps and save the store you choose. The suggested route groups unchecked items by department, with refrigerated and frozen items near the end. [Route preview](docs/screenshots/shopping-route.jpg) shows a sample shopper-entered aisle note, not a verified aisle. This is not a physical floor plan. Save an aisle note against a specific branch after checking the store’s signs or app. Tap the checkmark to mark an item picked up on the original list as well.
- **Exact aisles:** [Kroger Store Mode](https://www.kroger.com/i/ways-to-shop/store-mode_02-25), [Walmart’s app maps](https://www.walmart.com/cp/find-an-item-store-maps/6422847), and [Publix shopping lists](https://www.publix.com/publix-app/faqs/shopping-list) show item locations for a selected branch. NourishList does not fetch aisle numbers, verify stock, or have a floor plan for these branches. A later verified store layout can define the department order and link to the publisher’s floor plan.
- **Delivery:** copy a draft of unchecked ingredients with scaled quantities and a substitution preference. Open Uber Eats or Instacart yourself and review availability, prices and substitutions before checkout. In the Uber Eats app, [Cart Assistant](https://www.uber.com/us/en/newsroom/the-shortcut-your-grocery-lists-been-waiting-for/) can take a list where available. No order is sent or cart prefilled by NourishList. [See the delivery draft preview](docs/screenshots/delivery-draft.jpg). Its grocery list, store preferences and notes are kept in this browser. Only the entered ZIP is sent to the public USDA service, and only when you explicitly look up a ZIP. USDA data lists participating retailers, not all grocery stores. The 30004 catalog was checked December 13, 2026; it is not live stock or hours data. A full [Instacart list link](https://docs.instacart.com/developer_platform_api/api/products/create_shopping_list_page/) or live [Kroger aisle data](https://www.postman.com/kroger/the-kroger-co-s-public-workspace/http-request/4826685-06dfe544-1c32-4b3f-ab2e-3cda6e249ba9) would require a backend with protected credentials, not API keys in GitHub Pages.

## Photo credits

Serving photos show comparable dishes, not tests of these exact recipes. The published files are resized, stripped of camera metadata, and cropped by the page layout. The Wikimedia images remain CC BY-SA 4.0, including the resized files.

- [Tofu curry with rice](https://commons.wikimedia.org/wiki/File:Tofu_curry_with_rice.jpg) by Anna Korcheva ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- [Creamy pasta with grilled chicken](https://www.pexels.com/photo/cooked-pasta-with-meat-on-white-ceramic-plate-10165859/) by Vladimír Sládek ([Pexels License](https://www.pexels.com/license/)).
- [Oven-baked teriyaki salmon with vegetables](https://commons.wikimedia.org/wiki/File:Liat_Portal_for_Foodie_Disorder_-_Oven-baked_teriyaki_salmon_with_vegetables.jpg) by Liat Portal / HaJunkiyada ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).

## Add a recipe

Duplicate an entry in [recipes.js](recipes.js). Give it a unique, stable lowercase ID, set the base servings and time in minutes, and add a local image and descriptive alt text. Use a photo or illustration you have permission to publish.

- Each ingredient is an array of quantity, unit, name and group. Use a number for a scalable amount and null for a seasoning added to taste. The display rounds to eighths.
- Each step has a title and instructions. Optional timer keys are zero-based step indexes; values are minutes until the first check.
- Treat recipe entries as trusted source code, not user-submitted HTML. Keep ingredient and step order stable where possible because the browser remembers checkmarks by position.

## Add my own photos and videos

For a dish photo, save a web-sized JPG in `art/`, update the recipe’s `image` and `alt`, and set `photo: { original: true, caption: "Fresh from the oven" }`. Leave the current credit in place until its photo is replaced.

A recipe can also have an optional `video` object:

```js
video: {
  src: "media/my-salmon.mp4",
  poster: "art/my-salmon.jpg",
  captions: "media/my-salmon.en.vtt",
  caption: "Glazing the salmon before it goes into the oven."
}
```

Only `src` is required. A small MP4 works with the built-in player; the poster, caption and WebVTT captions are optional. Videos do not autoplay. For larger recordings, keep full-resolution originals outside Git and publish a small web export. Omit the `video` entry until the file is ready.

## Run and test

Open [index.html](index.html) in a modern browser or serve the checkout with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000/). No build step, external fonts or API keys. The cookbook uses relative paths so it can be hosted under a repository subdirectory.

Optional browser tests: with Python Playwright and Google Chrome installed, run `python3 tests/browser.py`. The tests exercise desktop and phone layouts, the three recipes, filters, persistence, grocery lists and cook mode. They refresh the screenshots under [docs/screenshots](docs/screenshots/).

The original curry bookmarks [#ingredients](https://juusbocks.github.io/NourishList/#ingredients) and [#preparation](https://juusbocks.github.io/NourishList/#preparation) still open the corresponding sections.

For Kroger branches, **Plan a store trip → Ask for aisles** lets you copy an
aisle question or just the unchecked grocery list. Open Kroger's web assistant
and paste it yourself. For Walmart, copy the list and use Store Maps in the
Walmart app instead. NourishList does not send questions, fetch answers, or
change your cart.
