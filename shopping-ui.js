'use strict';

const shoppingPanel = (() => {
  const dialog = document.getElementById('shop-planner');
  const storeKey = 'shopping:store';
  const noteKey = id => 'shopping:aisles:'+id;
  const S = NourishShopping;
  const escape = value => String(value).replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[c]);
  const providers = {
    uber:{ label:'Uber Eats', url:'https://www.ubereats.com/near-me/grocery',
      help:'In the Uber Eats app, select an available grocery store. If you see Cart Assistant, paste the ingredient list there, then review the cart yourself.' },
    instacart:{ label:'Instacart', url:'https://www.instacart.com/store',
      help:'Choose an available store on Instacart and use the draft to find items. No cart is prefilled.' }
  };
  let hooks, mode, trigger, zip = '30004', store = null, replacement='ask', provider='uber';
  let activeLookup=null, lookupNote='';
  const directory=new Map();
  const optionsForZip=()=>[...S.stores.filter(s=>s.zip===zip),...(directory.get(zip)||[])];

  const closeButton = '<button type="button" class="link" data-shop="close" aria-label="Close shopping planner">Close</button>';
  function selectStore() {
    const places = optionsForZip();
    const options = places.map(s=>'<option value="'+s.id+'"'+(store?.id===s.id?' selected':'')+'>'+escape(s.name)+'</option>').join('');
    const saved = !!store && !places.some(s=>s.id===store.id);
    const list = options + (saved ? '<option value="saved" selected>'+escape(store.name)+'</option>' : '');
    return '<div class="shop-area"><label for="shop-zip">Shopping ZIP</label>'+
      '<input id="shop-zip" inputmode="numeric" autocomplete="postal-code" maxlength="5" value="'+escape(zip)+'">'+
      '<label for="shop-store">Supermarket</label><select id="shop-store">'+
      '<option value="">Choose a location</option>'+list+'</select></div>'+
      (zip!=='30004' ? '<p class="shop-note">Look up grocery stores by ZIP using the public USDA directory. It does not include every retailer or any aisle data.</p>' :
        '<p class="shop-note">15 listed locations near 30004, checked against <a href="'+S.USDA_LOCATOR+'" target="_blank" rel="noopener noreferrer">USDA’s directory ↗</a> and available store pages.</p>')+
      '<div class="shop-links">'+(zip!=='30004' ? '<button data-shop="lookup" class="soft"'+(activeLookup?' disabled':'')+'>Look up ZIP</button>' : '')+
      '<a href="'+S.mapsURL('grocery supermarkets near '+zip)+'" target="_blank" rel="noopener noreferrer">Find stores on Maps ↗</a>'+
      '<button data-shop="custom" class="link">Use another store</button></div>'+
      (lookupNote ? '<p class="shop-note" role="status">'+escape(lookupNote)+'</p>' : '');

  }
  function storeLinks() {
    if (!store) return '';
    const external = (url,label) => '<a href="'+escape(url)+'" target="_blank" rel="noopener noreferrer">'+escape(label)+' ↗</a>';
    const kroger=store.aisles===S.KROGER_GUIDE;
    const storeMode=kroger ?
      external('https://apps.apple.com/us/app/kroger/id403901186','Kroger app for iPhone')+
      external('https://play.google.com/store/apps/details?id=com.kroger.mobile','Kroger app for Android')+
      external(S.KROGER_GUIDE,'Kroger Store Mode guide') :
      (store.aisles && !(mode==='route'&&S.aisleAssistant(store)?.listOnly&&S.remaining(hooks.items()).length) ? external(store.aisles,store.aisleLabel) : '');
    return '<p class="shop-address">'+escape(store.address || store.name)+'</p><div class="shop-links">'+
      external(S.directionsURL(store.name+' '+(store.address || zip)), 'Directions')+
      (store.site ? external(store.site,'Official store page') : '')+
      storeMode+
      (store.layout?.floorPlan ? external(store.layout.floorPlan,'Store’s floor plan') : '')+
      '</div>'+(kroger ? '<p class="shop-note">Already have the app? Open Kroger on your phone when you’re at this store. Enable location access for Kroger, enter Store Mode, and search for the product. The links don’t open a live aisle view.</p>' : '')+(store.note ? '<p class="shop-note">'+escape(store.note)+'</p>' : '');
  }
  function assistant() {
    const provider=S.aisleAssistant(store), draft=S.aisleQuestion(hooks.items(),store);
    if(!provider||!draft.list)return '';
    if(provider.listOnly) return '<section class="delivery aisle-question" aria-labelledby="aisle-question-title">'+
      '<h3 id="aisle-question-title">Find items at Walmart</h3><p class="shop-note">'+escape(provider.help)+'</p>'+
      '<label for="shop-aisle-question">Unchecked groceries</label><textarea id="shop-aisle-question" rows="5" readonly>'+escape(draft.list)+'</textarea>'+
      '<div class="shop-links"><button type="button" class="primary" data-shop="copy-aisle-list">Copy grocery list</button>'+
      '<a href="'+escape(provider.url)+'" target="_blank" rel="noopener noreferrer">Walmart Store Maps guide ↗</a></div>'+
      '<p id="aisle-copy-status" role="status" class="shop-note"></p></section>';
    return '<section class="delivery aisle-question" aria-labelledby="aisle-question-title">'+
      '<h3 id="aisle-question-title">Ask for aisles</h3>'+
      '<p class="shop-note">Copy a question for this branch and paste it into the store’s assistant. Only unchecked groceries are included. Nothing is sent automatically.</p>'+
      '<label for="shop-aisle-question">Question to paste</label>'+
      '<textarea id="shop-aisle-question" rows="7" readonly>'+escape(draft.prompt)+'</textarea>'+
      '<div class="shop-links"><button type="button" class="primary" data-shop="copy-aisle-question">Copy aisle question</button>'+
      '<button type="button" class="soft" data-shop="copy-aisle-list">Copy grocery list only</button>'+
      '<a href="'+escape(provider.url)+'" target="_blank" rel="noopener noreferrer">'+
      'Open Kroger Shopping Assistant ↗</a></div>'+
      '<p class="shop-note">'+escape(provider.help)+' Verify any answer before relying on it.</p>'+
      '<p id="aisle-copy-status" role="status" class="shop-note"></p></section>';
  }
  function route() {
    const items = hooks.items();
    if (!store) return '<p class="shop-note">Pick a branch to save aisle notes separately for each store.</p>';
    const notes = hooks.load(noteKey(store.id),{});
    const sections = S.plan(items,notes,store.layout);
    if (!sections.length) return '<p class="shop-note">Everything on this trip is checked off.</p>';
    return '<section class="trip" aria-label="Shopping route"><h3>Suggested route</h3>'+
      '<p class="shop-note">'+(store.layout ? 'Ordered by the store layout; availability can change.' :
      'Department estimates, not a floor plan or live aisle data. Grab chilled and frozen items last.')+'</p>'+
      '<div class="route-line" aria-hidden="true"><span>Start</span>'+sections.map(s=>'<span>'+s.title+'</span>').join('')+
      '<span>Checkout</span></div><ol class="route-stops">'+sections.map(section =>
        '<li><h4>'+section.title+'</h4><ul>'+section.rows.map(row =>
          '<li><div class="route-item"><button type="button" class="shop-tick" data-shop="picked" data-row="'+row.id+
          '" aria-label="Mark '+escape(row.amount)+' picked up">✓</button>'+
          '<div><b>'+escape(row.amount)+'</b><span class="shop-note">'+escape(row.recipe)+'</span>'+
          (row.aisle ? '<span class="aisle-pin">'+escape(row.aisle)+' · Saved by you</span>' : '')+'</div></div>'+
          '<details class="aisle-edit"><summary>'+(row.aisle?'Edit aisle note':'Add aisle note')+'</summary>'+
          '<label>Aisle or area <input type="text" maxlength="42" data-note="'+row.id+'" value="'+escape(notes[S.shoppingName(row.name)]||'')+
          '" placeholder="e.g. 7 or produce wall"></label><button class="soft" data-shop="save-note" data-row="'+row.id+'">Save</button></details></li>'
        ).join('')+'</ul></li>').join('')+'</ol></section>';
  }
  function draft() {
    const draftText=S.buildDraft(hooks.items(),store,replacement);
    const p=providers[provider];
    return '<section class="delivery" aria-label="Delivery draft"><h3>Delivery draft</h3>'+
      '<p class="shop-note">Only unchecked items. Nothing is sent or ordered from NourishList.</p>'+
      '<div class="shop-area"><label for="shop-provider">Delivery service</label>'+
      '<select id="shop-provider"><option value="uber"'+(provider==='uber'?' selected':'')+'>Uber Eats</option>'+
      '<option value="instacart"'+(provider==='instacart'?' selected':'')+'>Instacart</option></select>'+
      '<label for="shop-replace">Substitutions</label><select id="shop-replace">'+
      '<option value="ask"'+(replacement==='ask'?' selected':'')+'>Ask first</option>'+
      '<option value="similar"'+(replacement==='similar'?' selected':'')+'>Similar size or brand is OK</option></select></div>'+
      (draftText ? '<label for="shop-draft">List to review and copy</label>'+
        '<textarea id="shop-draft" rows="8" readonly>'+escape(draftText)+'</textarea>'+
        '<div class="shop-links"><button class="primary" data-shop="copy">Copy draft</button>'+
        '<a href="'+p.url+'" target="_blank" rel="noopener noreferrer">Open '+p.label+' ↗</a></div>'+
        '<p class="shop-note">'+p.help+' Availability, prices, and checkout are confirmed by the provider.</p>' :
        '<p class="shop-note">There are no unchecked grocery items to put in a draft.</p>')+'</section>';
  }
  function render(focus) {
    const previousScroll=dialog.scrollTop;
    const title = mode==='delivery'?'Draft delivery':'Plan a store trip';
    dialog.innerHTML='<div class="shop-top"><h2 id="shop-title" tabindex="-1">'+title+'</h2>'+closeButton+'</div>'+
      '<p class="shop-note">Your list and aisle notes stay in this browser.</p>'+
      selectStore()+
      '<form id="shop-custom" hidden><label for="custom-store-name">Store and branch name</label>'+
      '<input id="custom-store-name" maxlength="65" required placeholder="e.g. Your local supermarket">'+
      '<label for="custom-store-address">Public store address (optional)</label>'+
      '<input id="custom-store-address" maxlength="110" placeholder="Street address or neighborhood">'+
      '<button class="soft" type="submit">Use this store</button></form>'+
      storeLinks()+(mode==='delivery'?draft():assistant()+route())+
      '<p role="status" id="shop-message" class="shop-note"></p>';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=focus?0:previousScroll;
    const next=focus ? dialog.querySelector('#shop-title') : null;
    if (next) next.focus({preventScroll:true});
  }
  function message(text) {dialog.querySelector('#shop-message').textContent=text;}
  function saveStore(next) {store=next;hooks.save(storeKey,next);}
  function open(type, callbacks, button) {
    hooks=callbacks;trigger=button;mode=type;
    const previous=hooks.load(storeKey,null);
    store=S.stores.find(s=>s.id===previous?.id) ||
      ((previous?.custom || previous?.directory) && typeof previous.name==='string' && /^(custom|usda)-[a-z0-9]+$/.test(previous.id)?previous:null);
    zip=store?.zip||hooks.load('shopping:zip','30004');
    if (!/^\d{5}$/.test(zip)) zip='30004';
    render(true);
  }
  dialog.addEventListener('change',e=>{
    const field=e.target;
    if (field.id==='shop-zip') {
      if (!/^\d{5}$/.test(field.value)) {
        field.setCustomValidity('Enter a five-digit US ZIP code.');
        field.reportValidity();
        return;
      }
      activeLookup?.abort();activeLookup=null;lookupNote='';
      zip=field.value;
      hooks.save('shopping:zip',zip);
      if (store?.zip!==zip) saveStore(null);
      render(false);
      dialog.querySelector('#shop-store').focus();
    } else if (field.id==='shop-store') {
      if (field.value==='saved') return;
      saveStore(optionsForZip().find(s=>s.id===field.value)||null);
      render(false);
      dialog.querySelector('#shop-store').focus();
    } else if (field.id==='shop-provider' || field.id==='shop-replace') {
      if (field.id==='shop-provider') provider=Object.hasOwn(providers,field.value)?field.value:'uber';
      else replacement=field.value==='similar'?'similar':'ask';
      render(false);
      dialog.querySelector('#'+field.id).focus();
    }
  });
  dialog.addEventListener('input',e=>{if(e.target.id==='shop-zip')e.target.setCustomValidity('');});
  dialog.addEventListener('submit',e=>{
    if(e.target.id!=='shop-custom') return;
    e.preventDefault();
    const name=dialog.querySelector('#custom-store-name').value.trim();
    const address=dialog.querySelector('#custom-store-address').value.trim();
    if (!name) return;
    const text=(zip+' '+name+' '+address).toLowerCase();
    let hash=0;
    for (const char of text) hash=(hash*31+char.charCodeAt(0))>>>0;
    saveStore({custom:true,id:'custom-'+hash.toString(36),name,address,zip});
    render(false);message('Store saved on this device.');
    dialog.querySelector('#shop-store').focus();
  });
  dialog.addEventListener('click',async e=>{
    const target=e.target.closest('[data-shop]');
    if (!target) return;
    const action=target.dataset.shop;
    if (action==='close') {dialog.close();return;}
    if (action==='lookup') {
      const requestedZip=zip;
      const controller=new AbortController();
      activeLookup=controller;
      lookupNote='Checking the USDA store directory…';render(false);
      const timeout=setTimeout(()=>controller.abort(),8000);
      try {
        const response=await fetch(S.directoryURL(requestedZip),{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if(!response.ok)throw new Error('Directory unreachable');
        const data=await response.json();
        const places=S.directoryRows(data,requestedZip);
        if(activeLookup!==controller)return;
        directory.set(requestedZip,places);
        lookupNote=places.length?places.length+' USDA-listed '+(places.length===1?'store':'stores')+' for '+requestedZip+'.'+
          (data.exceededTransferLimit?' The result is limited; look in Maps for more.':''):
          'No matching grocery stores in this directory. Try Maps or enter a store manually.';
      }catch {
        if(activeLookup===controller)lookupNote='The directory is unavailable. Use Maps or enter a store manually.';
      }finally {
        clearTimeout(timeout);
        if(activeLookup===controller){activeLookup=null;render(false);dialog.querySelector('#shop-store').focus();}
      }
      return;
    }
    if (action==='custom') {
      const form=dialog.querySelector('#shop-custom');
      form.hidden=!form.hidden;
      if(!form.hidden)form.querySelector('input').focus();
      return;
    }
    if(action==='copy-aisle-question' || action==='copy-aisle-list') {
      const field=dialog.querySelector('#shop-aisle-question');
      const draft=S.aisleQuestion(hooks.items(),store);
      const listOnly=action==='copy-aisle-list';
      const status=dialog.querySelector('#aisle-copy-status');
      const value=listOnly?draft.list:draft.prompt;
      try {
        await navigator.clipboard.writeText(value);
        status.textContent=listOnly?'Grocery list copied.':'Aisle question copied. Open the assistant and paste it there.';
      } catch {
        field.value=value;
        field.focus();field.select();field.setSelectionRange(0,field.value.length);
        status.textContent='Copy the selected text, then paste it into the assistant.';
        field.addEventListener('blur',()=>{field.value=draft.prompt||draft.list;},{once:true});
      }
      return;
    }
    if(action==='copy') {
      const field=dialog.querySelector('#shop-draft');
      try {await navigator.clipboard.writeText(field.value);message('Delivery draft copied. No order placed.');}
      catch {field.focus();field.select();message('Copy the selected text. No order placed.');}
      return;
    }
    const row=hooks.items().find(item=>item.id===target.dataset.row);
    if(!row || !store)return;
    if(action==='picked') {
      hooks.pick(row);
      render(false);
      message(row.amount+' marked as picked up.');
      (dialog.querySelector('.shop-tick') || dialog.querySelector('[data-shop="close"]')).focus({preventScroll:true});
    } else if(action==='save-note') {
      const notes={...hooks.load(noteKey(store.id),{})};
      const key=S.shoppingName(row.name);
      const value=target.closest('details').querySelector('input').value.trim().slice(0,42);
      if(value) notes[key]=value; else delete notes[key];
      hooks.save(noteKey(store.id),notes);
      render(false);message(value?'Aisle note saved for this branch.':'Aisle note removed.');
      dialog.querySelector('#shop-store').focus({preventScroll:true});
    }
  });
  dialog.addEventListener('close',()=>{if(!dialog.open){activeLookup?.abort();activeLookup=null;lookupNote='';} if(trigger?.isConnected)trigger.focus({preventScroll:true});});
  return {open, close:()=>{if(dialog.open)dialog.close();}};
})();
