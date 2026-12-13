'use strict';

const NourishShopping = (() => {
  const USDA_LOCATOR='https://www.fna.usda.gov/snap/retailer-locator';
  const USDA_API='https://services1.arcgis.com/RLQu0rK7h4kbsBq5/arcgis/rest/services/snap_retailer_location_data/FeatureServer/0/query';
  const storeZip='30004';
  const KROGER_GUIDE='https://www.kroger.com/i/ways-to-shop/store-mode_02-25';
  const appLinks={
    kroger:[KROGER_GUIDE,'Kroger Store Mode guide'],
    publix:['https://www.publix.com/publix-app/faqs/shopping-list','Publix shopping list aisles'],
    walmart:['https://www.walmart.com/cp/find-an-item-store-maps/6422847','Walmart app aisle & store maps']
  };
  // Template: USDA Food and Nutrition Service SNAP Retailer Locator, queried Dec 13, 2026.
  // Chain location pages cross-checked. The USDA's Publix 556 has a mismatched ZIP;
  // its official page is 30009, so it is not part of the 30004 catalog.
  const stores = [
    ['kroger-windward','Kroger · Windward Commons','12870 Highway 9 N','kroger','https://www.kroger.com/stores/grocery/ga/alpharetta/windward-commons/011/00495'],
    ['kroger-crabapple','Kroger · Crabapple','12460 Crabapple Rd','kroger','https://www.kroger.com/stores/grocery/ga/alpharetta/crabapple/011/00415'],
    ['kroger-grassland','Kroger · Grassland Crossing','5665 Atlanta Hwy','kroger','https://www.kroger.com/stores/grocery/ga/alpharetta/grassland-crossing/011/00444'],
    ['publix-bethany','Publix · Bethany Village','13800 Highway 9 N Ste E','publix','https://www.publix.com/locations/762-bethany-village'],
    ['publix-village','Publix · Village Walk','270 Rucker Rd','publix','https://www.publix.com/locations/1019-village-walk-shopping-center'],
    ['publix-birmingham','Publix · Birmingham Village','980 Birmingham Rd Ste 100','publix','https://www.publix.com/locations/1060-the-marketplace-at-birmingham-village'],
    ['publix-midway','Publix · Midway','4900 Atlanta Hwy','publix','https://www.publix.com/locations/616-midway-shopping-center'],
    ['aldi-milton','ALDI · Milton','12990 Highway 9 N Ste 107','aldi','https://www.aldi.us/store/aldi/pages/locator/l/ga/milton/12990-highway-9n-suite-107/l907','Milton'],
    ['costco-alpharetta','Costco · Alpharetta','2855 Jordan Ct','costco','https://www.costco.com/w/-/ga/alpharetta-alpharetta/743',null,'Warehouse; membership may be required.'],
    ['target-milton','Target Grocery · Milton','13055 Highway 9 N','target','https://www.target.com/sl/milton/2431/grocery','Milton'],
    ['walmart-windward','Walmart Supercenter · Windward','5200 Windward Pkwy','walmart','https://www.walmart.com/store/2941-alpharetta-ga'],
    ['walmart-atlanta','Walmart Supercenter · Atlanta Hwy','5455 Atlanta Hwy','walmart','https://www.walmart.com/store/4436-alpharetta-ga'],
    ['el-torito','Supermercado El Torito','5445 Atlanta Hwy Ste B','independent','https://www.eltoritoalpharetta.com/contact.html',null,'Mexican and Latin American groceries.'],
    ['international-gourmet','International Gourmet Foods','5925 Atlanta Hwy Ste 600','independent',null,null,'Specialty grocery listed by USDA; check assortment before visiting.'],
    ['san-diego-panaderia','San Diego Panadería','6320 Atlanta Hwy Ste 9','independent',null,null,'Bakery and specialty market; check assortment before visiting.']
  ].map(([id,name,street,chain,site,city='Alpharetta',note])=>({
    id,zip:storeZip,name,address:street+', '+(city||'Alpharetta')+', GA '+storeZip,site,note,
    aisles:appLinks[chain]?.[0], aisleLabel:appLinks[chain]?.[1]
  }));
  const fieldList='ObjectId,Store_Name,Store_Street_Address,Additonal_Address,City,State,Zip_Code,Store_Type';
  function directoryURL(zip) {
    if (!/^\d{5}$/.test(zip)) throw new Error('Enter a five-digit ZIP code.');
    const q = new URLSearchParams({
      where: "Zip_Code='"+zip+"' AND Store_Type IN ('Supermarket','Super Store','Grocery Store')",
      outFields:fieldList, returnGeometry:'false', orderByFields:'Store_Name ASC',
      resultRecordCount:'150', f:'json'
    });
    return USDA_API+'?'+q.toString();
  }
  function directoryRows(data,zip) {
    if (!Array.isArray(data?.features) || data.error) throw new Error('Store lookup unavailable.');
    const rows=[], seen=new Set();
    const trim=(x,max)=>typeof x==='string' ? x.trim().slice(0,max) : '';
    for(const feature of data.features) {
      const a=feature?.attributes;
      if (!a || a.Zip_Code!==zip || !['Supermarket','Super Store','Grocery Store'].includes(a.Store_Type)) continue;
      const name=trim(a.Store_Name,80), street=trim(a.Store_Street_Address,100), state=trim(a.State,2);
      if (!name||!street||!/^\d{5}$/.test(zip)||!/^[A-Z]{2}$/.test(state)) continue;
      const address=[street,trim(a.Additonal_Address,40),trim(a.City,40),state+' '+zip].filter(Boolean).join(', ');
      const key=(name+' '+address).toLowerCase();
      if(seen.has(key))continue;
      seen.add(key);
      let hash=0;
      for(const ch of key)hash=(31*hash+ch.charCodeAt(0))>>>0;
      const chain=/\bkroger\b/i.test(name)?'kroger':/\bpublix\b/i.test(name)?'publix':/\bwalmart\b/i.test(name)?'walmart':'';
      rows.push({id:'usda-'+hash.toString(36),zip,name,address,directory:true,note:'USDA directory listing. Check the current address and hours before visiting.',
        aisles:appLinks[chain]?.[0], aisleLabel:appLinks[chain]?.[1]});
    }
    return rows;
  }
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
  function aisleAssistant(store) {
    if(store?.aisles===KROGER_GUIDE) return {
      name:'Kroger Shopping Assistant',url:'https://www.kroger.com/shoppingassistant',
      help:'Open the assistant, sign in if needed, and paste the question yourself.'
    };
    if(store?.aisles===appLinks.walmart[0]) return {
      name:'Walmart Store Maps',url:appLinks.walmart[0],listOnly:true,
      help:'In the Walmart app, select this same branch and look up each item in Store Maps.'
    };
    return null;
  }
  function aisleQuestion(items,store) {
    const list=remaining(items).map(row=>row.amount.trim()).filter(Boolean).join('\n');
    const provider=aisleAssistant(store);
    if(!list || !provider)return {list:'',prompt:''};
    if(provider.listOnly)return {list,prompt:''};
    const branch=[store.name,store.address].filter(Boolean).join(', ');
    return {list,prompt:[
      'At '+branch+', which aisle or store section has each item below?',
      'For each item, give the exact product checked and its aisle or section. Include side or bay only if available.',
      'If you cannot confirm the location at this branch, say "Not confirmed" instead of guessing. Do not add anything to my cart.',
      '',list
    ].join('\n')};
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
  return {stores,department,remaining,shoppingName,plan,buildDraft,mapsURL,directionsURL,directoryURL,directoryRows,USDA_LOCATOR,KROGER_GUIDE,aisleAssistant,aisleQuestion};
})();
if (typeof module !== 'undefined') module.exports = NourishShopping;
