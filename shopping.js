'use strict';

const NourishShopping = (() => {
  const stores = [
    { id:'kroger-windward', zip:'30004', name:'Kroger · Windward Commons', address:'12870 Highway 9 N, Alpharetta, GA 30004',
      site:'https://www.kroger.com/stores/grocery/ga/alpharetta/windward-commons/011/00495',
      aisles:'https://www.kroger.com/i/ways-to-shop/store-mode_02-25', aisleLabel:'Kroger Store Mode' },
    { id:'kroger-crabapple', zip:'30004', name:'Kroger · Crabapple', address:'12460 Crabapple Rd, Alpharetta, GA 30004',
      site:'https://www.kroger.com/stores/grocery/ga/alpharetta/crabapple/011/00415',
      aisles:'https://www.kroger.com/i/ways-to-shop/store-mode_02-25', aisleLabel:'Kroger Store Mode' },
    { id:'publix-bethany', zip:'30004', name:'Publix · Bethany Village', address:'13800 Highway 9 N Ste E, Alpharetta, GA 30004',
      site:'https://www.publix.com/locations/762-bethany-village',
      aisles:'https://www.publix.com/publix-app/faqs/shopping-list', aisleLabel:'Publix shopping list aisles' },
  ];
  const titleFor = {
    produce:'Produce', pantry:'Pantry aisles', spices:'Spices & seasoning', ask:'Check with store staff',
    deli:'Deli & refrigerated foods', dairy:'Dairy', meat:'Meat & seafood', frozen:'Frozen foods'
  };
  const departmentOrder = Object.keys(titleFor);
  const shoppingName = name => name.trim().toLowerCase().replace(/,.*$/,'');
  function department(name) {
    const item = shoppingName(name);
    // Preparation words and mixed ingredient alternatives are not UPCs.
    if (/\b(?:frozen|ice cream)\b/.test(item)) return 'frozen';
    if (/\b(?:salmon|chicken breasts?|beef|pork|shrimp|fish)\b/.test(item)) return 'meat';
    if (/\b(?:cream|parmesan|butter|yogurt|cheese|eggs?)\b/.test(item) && !item.includes('coconut')) return 'dairy';
    if (/\btofu\b/.test(item)) return 'deli';
    if (/\b(?:powder|paprika|turmeric|salt|chili flakes|black pepper)\b/.test(item)) return 'spices';
    if (/\b(?:onions?|carrots?|garlic|ginger|spinach|lime|lemon|cilantro|potato(?:es)?|broccoli|fresh)\b/.test(item)) return 'produce';
    if (/\b(?:rice|pasta|oil|cornstarch|coconut milk|honey|soy sauce|oats|flour)\b/.test(item)) return 'pantry';
    return 'ask';
  }
  function remaining(items) {
    // Recipe water is a preparation instruction, not a supermarket item.
    return items.filter(row => !row.checked && !/^water(?:\b|,)/i.test(row.name));
  }
  function aisleDisplay(note) {
    const value = typeof note === 'string' ? note.trim().slice(0,42) : '';
    if (!value) return '';
    return /^\d+[a-z]?$/i.test(value) ? 'Aisle '+value : value;
  }
  function plan(items, notes = {}, verifiedLayout = null) {
    const order = verifiedLayout?.order ?? departmentOrder;
    const sections = new Map();
    for (const row of remaining(items)) {
      const zone = department(row.name);
      const aisle = aisleDisplay(notes[shoppingName(row.name)]);
      if (!sections.has(zone)) sections.set(zone, []);
      sections.get(zone).push({...row, aisle});
    }
    return [...sections.entries()]
      .sort(([a],[b]) => {
        const rank = z => {const i = order.indexOf(z); return i >= 0 ? i : order.length + departmentOrder.indexOf(z);};
        return rank(a)-rank(b);
      }).map(([zone, rows]) => ({ zone, title:titleFor[zone], rows:rows.sort((a,b) => {
        if (Boolean(a.aisle) !== Boolean(b.aisle)) return a.aisle ? -1 : 1;
        return a.aisle.localeCompare(b.aisle, 'en', {numeric:true});
      }) }));
  }
  function buildDraft(items, store, replacements) {
    const rows = remaining(items);
    if (!rows.length) return '';
    const groups = new Map();
    for (const row of rows) {
      if (!groups.has(row.recipe)) groups.set(row.recipe, []);
      groups.get(row.recipe).push('• '+row.amount);
    }
    return [
      'NourishList grocery draft',
      store ? 'Preferred store: '+store.name : 'Choose a store that delivers to my address.',
      replacements==='similar' ? 'Substitutions: similar size or brand is OK; review any price changes.' :
        'Substitutions: ask before replacing anything.',
      ...[...groups.entries()].map(([recipe, amounts]) => recipe+'\n'+amounts.join('\n'))
    ].join('\n\n');
  }
  const mapsURL = q => 'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
  const directionsURL = q => 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(q);
  return {stores,department,remaining,shoppingName,plan,buildDraft,mapsURL,directionsURL};
})();
if (typeof module !== 'undefined') module.exports = NourishShopping;
