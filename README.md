# The Dinner Edit

A small weeknight cookbook hosted on [GitHub Pages](https://juusbocks.github.io/coconut-curry-recipe/). Pick a recipe, change the servings and check off what you need. Each recipe starts at two servings.

[![Recipe index with tofu curry, chicken pasta and glazed salmon](docs/screenshots/cookbook-desktop.jpg)](https://juusbocks.github.io/coconut-curry-recipe/)

| Dinner | Time | Start here |
| --- | --- | --- |
| [Crispy tofu coconut curry](https://juusbocks.github.io/coconut-curry-recipe/#recipe/tofu-coconut-curry) | 40 min | Press the tofu while the rice cooks. |
| [Creamy garlic chicken pasta](https://juusbocks.github.io/coconut-curry-recipe/#recipe/garlic-chicken-pasta) | 25 min | Reserve a mug of pasta water before draining. |
| [Honey garlic salmon](https://juusbocks.github.io/coconut-curry-recipe/#recipe/honey-garlic-salmon) | 35 min | Roast the potatoes first. |

## From grocery store to dinner table

- **Find dinner.** Search by ingredient, filter by category or cooking time, and heart recipes to keep them in Favorites.
- **Shop.** Set the servings (1–12), then tap **Add to list**. Ingredients stay grouped by recipe. Check off purchases or copy just the remaining items. The list tracks serving changes; cooking time and temperature do not scale.
- **Cook.** Check ingredients as you prep. Cook mode opens at the first unfinished step and keeps ingredient amounts handy. Optional countdowns are visual reminders while viewing that step, not alarms or background notifications. Use **Reset progress** to cook again.
- **Save.** Lists, favorites and progress are kept in this browser, not sent to a server or synced across devices. Print a recipe or the grocery list to keep a paper copy.

| On a phone | Recipe reader | Cook mode |
| --- | --- | --- |
| ![Mobile recipe search](docs/screenshots/cookbook-mobile.jpg) | ![Curry serving controls](docs/screenshots/recipe-mobile.jpg) | ![Air fryer step and timer](docs/screenshots/cook-mode.jpg) |

## Add a recipe

Duplicate an entry in [recipes.js](recipes.js). Give it a unique, stable lowercase ID, set the base servings and time in minutes, and add a local image and descriptive alt text. Use a photo or illustration you have permission to publish.

- Each ingredient is an array of quantity, unit, name and group. Use a number for a scalable amount and null for a seasoning added to taste. The display rounds to eighths.
- Each step has a title and instructions. Optional timer keys are zero-based step indexes; values are minutes until the first check.
- Treat recipe entries as trusted source code, not user-submitted HTML. Keep ingredient and step order stable where possible because the browser remembers checkmarks by position.

## Run and test

Open [index.html](index.html) in a modern browser or serve the checkout with `python3 -m http.server 8000 --bind 127.0.0.1` and open [localhost:8000](http://localhost:8000/). No build step, external fonts or API keys. The cookbook uses relative paths so it can be hosted under a repository subdirectory.

Optional browser tests: with Python Playwright and Google Chrome installed, run `python3 tests/browser.py`. The tests exercise desktop and phone layouts, the three recipes, filters, persistence, grocery lists and cook mode. They refresh the screenshots under [docs/screenshots](docs/screenshots/).

The original curry bookmarks [#ingredients](https://juusbocks.github.io/coconut-curry-recipe/#ingredients) and [#preparation](https://juusbocks.github.io/coconut-curry-recipe/#preparation) still open the corresponding sections.
