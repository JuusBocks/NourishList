'use strict';

const $ = selector => document.querySelector(selector);
const main = $('#main');
const modal = $('#cook');
const icons = {
  heart: '<path d="M20.5 5.5a5.5 5.5 0 0 0-8 0l-.5.6-.5-.6a5.5 5.5 0 1 0-8 7.6L12 21l8.5-7.9a5.5 5.5 0 0 0 0-7.6Z"/>',
  bag: '<path d="M4 8h16l1 13H3L4 8Zm4 2V7a4 4 0 1 1 8 0v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
  back: '<path d="M21 12H4m6-6-6 6 6 6"/>',
  play: '<path d="m7 4 13 8-13 8Z" fill="currentColor"/>',
  close: '<path d="m6 6 12 12m0-12L6 18"/>',
};
const icon = name => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));

// Recipe text is local data. Queries and saved browser values never become markup.
const oldRecipeIds = new Map([
  ['garlic-chicken-pasta', 'recipe-placeholder-1'],
  ['honey-garlic-salmon', 'recipe-placeholder-2'],
]);
const byId = id => recipes.find(r => r.id === (oldRecipeIds.get(id) ?? id));
// Retain the original storage namespace so saved progress survives the rename.
const key = 'dinner-edit:v1:';
const session = new Map();
function load(id, fallback) {
  if (session.has(id)) return session.get(id);
  try { return JSON.parse(localStorage.getItem(key + id)) ?? fallback; }
  catch { return fallback; }
}
function save(id, value) {
  session.set(id, value);
  try { localStorage.setItem(key + id, JSON.stringify(value)); }
  catch { $('#storage').textContent = 'Storage is unavailable. Progress lasts only until you close or reload this page.'; }
}
const field = (r, type) => r.id + ':' + type;
const has = (r, type) => load(field(r, type), false) === true;
function servings(r) {
  const n = load(field(r, 'servings'), r.servings);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : r.servings;
}
const favorite = r => has(r, 'favorite');
const basket = () => recipes.filter(r => !r.placeholder && has(r, 'basket'));
function setCart() { $('#cart').textContent = basket().length; }
let toastTimer;
function announce(message) {
  clearTimeout(toastTimer);
  $('#status').textContent = message;
  toastTimer = setTimeout(() => { $('#status').textContent = ''; }, 2300);
}
const plural = (n, noun) => n === 1 ? noun : noun + 's';
const fractions = ['', '⅛', '¼', '⅜', '½', '⅝', '¾', '⅞'];
function amount(n) {
  const eighths = Math.round(n * 8);
  return String(Math.floor(eighths / 8) || '') + fractions[eighths % 8];
}
function ingredient(r, index) {
  let [qty, unit, name] = r.ingredients[index];
  if (qty === null) return name;
  const n = qty * servings(r) / r.servings;
  if (unit === 'cup' || unit === 'clove') unit = n > 1 ? plural(n, unit) : unit;
  if (n === 1) name = name.replace(/^(salmon fillet|small chicken breast|medium carrot)s\b/, '$1').replace('medium potatoes','medium potato');
  if (n > 1) name = name.replace('small onion,','small onions,');
  return [amount(n), unit, name].filter(Boolean).join(' ');
}
function heart(r) {
  return `<button class="heart" data-fav="${r.id}" aria-label="Favorite ${r.title}" aria-pressed="${favorite(r)}">${icon('heart')}</button>`;
}
function card(r) {
  return `<li class="card"><a href="#recipe/${r.id}">
    <div class="cover"><img width="600" height="430" alt="${r.alt}" src="${r.image}"></div>
    <div class="line"><span class="label">${r.tag}</span>${r.placeholder ? '' : `<span class="facts">${icon('clock')} ${r.time} min</span>`}</div>
    <h2>${r.title}</h2><p>${r.summary}</p><span class="read">${r.placeholder ? 'View placeholder' : 'View recipe'} ${icon('arrow')}</span></a>${r.placeholder ? '' : heart(r)}</li>`;
}
let query = '', filter = 'All', view = 'recipes', recipe;
function index() {
  const favorites = view === 'favorites';
  const tags = ['All', '30 min or less', ...new Set(recipes.map(r => r.tag))];
  main.innerHTML = `<div class="intro"><div><p class="eyebrow">My personal cookbook</p>
    <h1>${favorites ? 'Your <i>favorites.</i>' : 'I’m <i>Hungry</i>'}</h1>
    ${favorites ? '' : '<p class="intro-note">Recipes I’ve made in my kitchen and want to make again.</p>'}</div>
    <label class="search">${icon('search')}<input type="search" aria-label="Search recipes or ingredients" placeholder="Search recipes or ingredients"></label></div>
    <div class="toolbar"><div class="chips" aria-label="Filter recipes">${tags.map(t => `<button class="pill" data-filter="${t}" aria-pressed="${filter === t}">${t}</button>`).join('')}</div>
    <span class="small" id="count" role="status"></span></div>
    <ul class="cards"></ul><section class="empty" hidden></section>
    ${favorites ? '' : `<section id="to-try" class="inspiration" aria-labelledby="to-try-title">
      <p class="eyebrow">Recipe inspiration</p>
      <h2 id="to-try-title">Recipes from socials</h2>
      <article>
        <p class="label">Instagram · To try</p>
        <h3>Giant Bang-Bang Summer Roll</h3>
        <p>Crispy tofu and crunchy vegetables in one oversized roll, with bang-bang sauce for dipping. By Ma’ayan Moss (@itsvegansis).</p>
        <div class="actions">
          <a class="button primary" href="https://www.instagram.com/reel/DgX7y1TBggZ/">Watch the reel</a>
          <a class="button" href="https://www.provecho.co/platform/recipe/e3BlhY4w6LLxLv1zYfRX">Full recipe (subscription)</a>
        </div>
      </article>
    </section>`}`;
  const search = $('.search input');
  search.value = query;
  search.oninput = () => { query = search.value; results(); };
  results();
}
function results() {
  const matches = recipes.filter(r => {
    if (view === 'favorites' && (r.placeholder || !favorite(r))) return false;
    if (filter === '30 min or less' ? r.placeholder || r.time > 30 : filter !== 'All' && r.tag !== filter) return false;
    const words = [r.title, r.summary, r.equipment, r.tag, ...r.ingredients.map(row => row[2])].join(' ').toLowerCase();
    return query.trim().toLowerCase().split(/\s+/).every(term => words.includes(term));
  });
  const placeholders = matches.filter(r => r.placeholder).length;
  const published = matches.length - placeholders;
  $('#count').textContent = published + ' ' + plural(published, 'recipe')
    + (placeholders ? ' · ' + placeholders + ' ' + plural(placeholders, 'placeholder') : '');
  $('.cards').innerHTML = matches.map(card).join('');
  $('.empty').hidden = matches.length > 0;
  const emptyFavorites = view === 'favorites' && !recipes.some(favorite);
  $('.empty').innerHTML = emptyFavorites
    ? '<h2>Save a dinner for later.</h2><p>Tap the heart on a recipe to keep it here.</p><a class="button primary" href="#recipes">Browse recipes</a>'
    : '<h2>No recipes match.</h2><p>Try a different ingredient or filter.</p><button class="primary" data-action="clear">Clear filters</button>';
}
function checkbox(r, type, i, label) {
  const checked = has(r, type + i);
  return `<label class="check"><input type="checkbox" data-recipe="${r.id}" data-check="${type}${i}" ${checked ? 'checked' : ''}><span>${label}</span></label>`;
}
function ingredientGroups(r) {
  const groups = new Map();
  r.ingredients.forEach((row,i) => {
    const group = row[3];
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(checkbox(r,'prep',i,ingredient(r,i)));
  });
  return [...groups].map(([group,rows]) => `<fieldset><legend>${group}</legend>${rows.join('')}</fieldset>`).join('');
}
const back = '<a class="back" href="#recipes">' + icon('back') + ' All recipes</a>';
function photoCredit(p) {
  if (!p) return '';
  if (p.original) return `<figcaption>From my kitchen${p.caption ? ' · '+p.caption : ''}</figcaption>`;
  return `<figcaption>Serving photo: ${p.caption} · <a href="${p.source}">${p.by}</a> ·
    <a href="${p.terms}">${p.license}</a> · Resized and cropped for display</figcaption>`;
}
function recipeVideo(r) {
  const v = r.video;
  if (!v?.src) return '';
  return `<section class="recipe-video" aria-labelledby="video-title">
    <h2 id="video-title">From my kitchen</h2>
    <video controls playsinline preload="none" aria-label="Cooking video for ${r.title}"${v.poster ? ` poster="${v.poster}"` : ''}>
      <source src="${v.src}" type="${v.type || 'video/mp4'}">
      ${v.captions ? `<track src="${v.captions}" kind="captions" srclang="en" label="English">` : ''}
      Your browser does not support this video. <a href="${v.src}">Open the video file</a>.
    </video>
    ${v.caption ? `<p>${v.caption}</p>` : ''}
  </section>`;
}
function reader(r) {
  if (r.placeholder) {
    main.innerHTML = `<div class="line crumb">${back}</div>
      <article><div class="hero"><div><p class="label eyebrow">${r.tag}</p>
      <h1>${r.title}</h1><p class="summary">${r.summary}</p><p>${r.detail}</p></div>
      <figure class="serving-photo"><img width="600" height="430" src="${r.image}" alt="${r.alt}"></figure></div></article>`;
    return;
  }
  main.innerHTML = `<div class="line crumb">${back}${heart(r)}</div>
    <article><div class="hero"><div><div class="label eyebrow">${r.tag} · ${r.time} min · ${r.equipment}</div>
    <h1>${r.title}</h1><p class="summary">${r.summary}</p>
    <div class="quick"><a href="#recipe/${r.id}/ingredients">Ingredients</a><a href="#recipe/${r.id}/steps">Preparation</a>
    <button class="link" data-action="print">Print</button></div></div>
    <figure class="serving-photo"><img width="600" height="430" src="${r.image}" alt="${r.alt}">
    ${photoCredit(r.photo)}</figure></div>
    <div class="line controls"><div class="stepper"><button aria-label="Fewer servings" data-action="less">−</button>
    <output aria-live="polite"></output><button aria-label="More servings" data-action="more">+</button></div>
    <div class="actions"><button class="soft" data-action="basket"></button>
    <button class="primary" data-action="cook">${icon('play')} Cook mode</button></div></div>
    ${recipeVideo(r)}
    <div class="recipe"><section aria-labelledby="ingredients"><h2 id="ingredients" tabindex="-1">Ingredients</h2>
    <div class="progress"><span class="small" id="prep-progress"></span><button class="link small" data-action="reset">Reset progress</button></div>
    <progress id="prep-bar" aria-label="Ingredients ready"></progress><div id="ingredients-list"></div></section>
    <section aria-labelledby="preparation"><h2 id="preparation" tabindex="-1">Preparation</h2>
    <ol class="steps">${r.steps.map(([title,body],i) => `<li>${checkbox(r,'step',i,`<b>${String(i+1).padStart(2,'0')}</b>${title}`)}<p>${body}</p></li>`).join('')}</ol>
    <p class="tip"><b>Kitchen note.</b> ${r.detail}</p></section></div></article>`;
  updateServings(r);
}
function updateServings(r) {
  const n = servings(r);
  $('output').textContent = n + ' ' + plural(n,'serving');
  $('[data-action="less"]').disabled = n === 1;
  $('[data-action="more"]').disabled = n === 12;
  $('#ingredients-list').innerHTML = ingredientGroups(r);
  $('[data-action="basket"]').innerHTML = icon('bag') + (has(r,'basket') ? 'On grocery list' : 'Add to list');
  updateProgress();
}
function updateProgress() {
  if (view === 'recipe') {
    const total = recipe.ingredients.length;
    const done = recipe.ingredients.filter((_,i) => has(recipe,'prep'+i)).length;
    $('#prep-progress').textContent = done + ' of ' + total + ' ready';
    $('#prep-bar').max = total;
    $('#prep-bar').value = done;
  } else if (view === 'groceries' && basket().length) {
    const total = main.querySelectorAll('input').length;
    const done = main.querySelectorAll('input:checked').length;
    $('#grocery-count').textContent = done + ' of ' + total + ' picked up';
  }
}
function shoppingRows() {
  return basket().flatMap(r => r.ingredients.map((item,i) => ({
    id:r.id + ':' + i, recipe:r.title, recipeId:r.id, index:i,
    name:item[2], amount:ingredient(r,i), checked:has(r,'shop'+i)
  })));
}
function pickShoppingRow(row) {
  const r=byId(row.recipeId);
  if(!r || !Number.isInteger(row.index) || !r.ingredients[row.index]) return;
  save(field(r,'shop'+row.index),true);
  const checkbox=main.querySelector('[data-recipe="'+r.id+'"][data-check="shop'+row.index+'"]');
  if(checkbox)checkbox.checked=true;
  updateProgress();
}
function groceries() {
  const selected = basket();
  main.innerHTML = `<div class="grocery"><div class="crumb">${back}</div><h1>Grocery <i>list.</i></h1>
    ${selected.length ? `<div class="progress"><span id="grocery-count" class="small"></span><button data-action="print" class="link">Print</button></div>
    <aside class="shop-actions" aria-label="Shopping options">
      <div><b>How are you shopping?</b><p class="small">Pick a store for a route, or copy a delivery draft.</p></div>
      <div class="actions"><button class="soft" data-action="plan-shop">Plan a store trip</button>
      <button class="soft" data-action="draft-shop">Draft delivery</button></div>
    </aside>
    ${selected.map(r => `<section><div class="line"><h2><a href="#recipe/${r.id}">${r.title}</a></h2>
    <button class="link small" data-remove="${r.id}">Remove</button></div><p class="small">${servings(r)} ${plural(servings(r),'serving')}</p>
    ${r.ingredients.map((_,i) => checkbox(r,'shop',i,ingredient(r,i))).join('')}</section>`).join('')}
    <div class="actions"><button class="primary" data-action="copy">Copy remaining items</button>
    <button class="link" data-action="uncheck">Uncheck all</button></div>` :
    '<div class="empty" style="margin-top:1.5rem"><h2>Start with a recipe.</h2><p>Choose your servings, then tap “Add to list”.</p><a class="primary button" href="#recipes">Browse recipes</a></div>'}</div>`;
  updateProgress();
}

let step = 0, tick;
function showStep() {
  clearInterval(tick);
  const [title,body] = recipe.steps[step], minutes = recipe.timers?.[step];
  const last = step === recipe.steps.length-1;
  modal.innerHTML = `<div class="line"><div><span class="label">Step ${step+1} of ${recipe.steps.length}</span>
    <span class="small">${recipe.title} · ${servings(recipe)} ${plural(servings(recipe),'serving')}</span></div>
    <button class="close" data-action="close" aria-label="Close cook mode">${icon('close')}</button></div>
    <progress aria-label="Current step" max="${recipe.steps.length}" value="${step+1}"></progress>
    <h2 id="cook-title" tabindex="-1">${title}</h2><p>${body}</p>
    ${minutes ? `<button class="timer soft" data-action="timer"></button>` : ''}
    <details><summary>Ingredient amounts</summary>${ingredientGroups(recipe)}</details>
    <div class="line"><button data-action="previous" ${step ? '' : 'disabled'}>${icon('back')} Back</button>
    <button class="primary" data-action="next">${last ? 'Finish cooking' : 'Next step'} ${icon('arrow')}</button></div>`;
  if (minutes) { paintTimer(); tick = setInterval(paintTimer,500); }
  if (!modal.open) modal.showModal();
  $('#cook-title').focus();
  modal.scrollTop = 0;
}
const timerKey = () => field(recipe,'timer'+step);
function paintTimer() {
  const end = load(timerKey(),0), left = Math.ceil((end-Date.now())/1000);
  const time = Math.floor(left/60) + ':' + String(left%60).padStart(2,'0');
  const text = end ? (left > 0 ? time + ' · Cancel timer' : 'Time to check · Reset') : 'Start ' + recipe.timers[step] + ' min timer';
  if ($('.timer').textContent !== text) $('.timer').textContent = text;
}
modal.addEventListener('close', () => clearInterval(tick));
function clearChecks(r, type, size) {
  for (let i = 0; i < size; i++) save(field(r,type+i),false);
}
document.addEventListener('change', e => {
  const box = e.target;
  if (!box.dataset.check) return;
  const r = byId(box.dataset.recipe);
  save(field(r,box.dataset.check),box.checked);
  for (const other of document.querySelectorAll('[data-check]')) {
    if (other.dataset.recipe === r.id && other.dataset.check === box.dataset.check) other.checked = box.checked;
  }
  updateProgress();
});
document.addEventListener('click', async e => {
  const link = e.target.closest('a');
  if (link && link.hash === location.hash && link.hash === '#recipes') route();
  const button = e.target.closest('button');
  if (!button) return;
  const data = button.dataset;
  if (data.fav) {
    const r = byId(data.fav);
    save(field(r,'favorite'),!favorite(r));
    button.setAttribute('aria-pressed',favorite(r));
    announce(favorite(r) ? 'Added to favorites' : 'Removed from favorites');
    if (view === 'favorites') results();
    return;
  }
  if (data.filter) {
    filter = data.filter;
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', b === button));
    results();
    return;
  }
  if (data.remove) {
    const r = byId(data.remove);
    save(field(r,'basket'),false);
    clearChecks(r,'shop',r.ingredients.length);
    setCart(); groceries();
    return;
  }
  const r = recipe;
  switch (data.action) {
    case 'clear': query = ''; filter = 'All'; index(); $('.search input').focus(); break;
    case 'plan-shop': case 'draft-shop':
      shoppingPanel.open(data.action==='draft-shop'?'delivery':'route',
        {items:shoppingRows,pick:pickShoppingRow,load,save},button);
      break;
    case 'print': window.print(); break;
    case 'more': case 'less':
      save(field(r,'servings'),servings(r)+(data.action==='more'?1:-1));
      updateServings(r);
      break;
    case 'basket':
      if (has(r,'basket')) { location.hash = 'groceries'; break; }
      save(field(r,'basket'),true); setCart(); updateServings(r); announce('Added to your grocery list');
      break;
    case 'uncheck':
      for (const item of basket()) clearChecks(item,'shop',item.ingredients.length);
      groceries(); break;
    case 'copy': {
      const list = basket().map(item => {
        const rows = item.ingredients.map((_,i) => has(item,'shop'+i) ? '' : '• '+ingredient(item,i)).filter(Boolean);
        return rows.length ? [item.title,...rows].join('\n') : '';
      }).filter(Boolean).join('\n\n');
      if (!list) { announce('Everything is checked off.'); break; }
      try { await navigator.clipboard.writeText(list); announce('Remaining items copied'); }
      catch { announce('Copy unavailable. Select the list or print it instead.'); }
      break;
    }
    case 'reset':
      clearChecks(r,'prep',r.ingredients.length); clearChecks(r,'step',r.steps.length);
      r.steps.forEach((_,i) => save(field(r,'timer'+i),0));
      main.querySelectorAll('input').forEach(box => box.checked = false);
      updateProgress(); announce('Cooking progress reset'); break;
    case 'cook':
      step = Math.max(0,r.steps.findIndex((_,i) => !has(r,'step'+i))); showStep(); break;
    case 'previous': step--; showStep(); break;
    case 'close': modal.close(); break;
    case 'timer':
      save(timerKey(),load(timerKey(),0) ? 0 : Date.now()+60000*r.timers[step]); paintTimer(); break;
    case 'next':
      save(field(r,'step'+step),true);
      main.querySelector('[data-check="step'+step+'"]').checked = true;
      if (step === r.steps.length-1) { modal.close(); announce('Dinner is ready.'); }
      else { step++; showStep(); }
      break;
  }
});

function route() {
  if (location.hash === '#main') { main.focus(); return; }
  if (modal.open) modal.close();
  shoppingPanel.close();
  const [page,id,section] = location.hash.slice(1).split('/');
  const legacy = ['ingredients','preparation','steps'].includes(page);
  recipe = legacy ? byId('tofu-coconut-curry') : (page === 'recipe' ? byId(id) : null);
  view = recipe ? 'recipe' : (['groceries','favorites'].includes(page) ? page : 'recipes');
  for (const tab of document.querySelectorAll('nav a')) {
    if (tab.id === 'nav-'+(recipe?'recipes':view)) tab.setAttribute('aria-current','page');
    else tab.removeAttribute('aria-current');
  }
  setCart();
  document.title = (recipe?.title || {recipes:'Recipes',favorites:'Favorites',groceries:'Grocery list'}[view]) + ' · NourishList';
  if (recipe) reader(recipe);
  else if (view === 'groceries') groceries();
  else { query=''; filter='All'; index(); }
  const anchor = legacy ? page : section;
  const target = recipe && ['ingredients','steps','preparation'].includes(anchor) ? $(anchor === 'ingredients'?'#ingredients':'#preparation') : null;
  if (target) { target.focus({preventScroll:true}); target.scrollIntoView(); }
  else { window.scrollTo(0,0); main.focus({preventScroll:true}); }
}
window.addEventListener('hashchange',route);
$('.skip').onclick = e => { e.preventDefault(); main.focus(); };
route();
