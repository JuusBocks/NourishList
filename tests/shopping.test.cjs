const assert = require('node:assert/strict');
const {test} = require('node:test');
const S = require('../shopping.js');

test('separates real shopping stops from prep water and checked items', () => {
  const rows = [
    {name:'salmon fillets',amount:'2 salmon fillets'},
    {name:'olive oil',amount:'1 tbsp olive oil'},
    {name:'broccoli florets',amount:'2 cups broccoli florets'},
    {name:'frozen peas',amount:'1 bag of peas'},
    {name:'water, for rice',amount:'2 cups water'},
    {name:'potatoes',amount:'4 potatoes',checked:true},
    {name:'fresh ginger',amount:'1 tsp ginger'},
  ];
  const route=S.plan(rows,{'olive oil':'07'});
  assert.deepEqual(route.map(x=>x.zone), ['produce','pantry','meat','frozen']);
  assert.equal(route[1].rows[0].aisle,'Aisle 07');
  assert.equal(route.flatMap(s=>s.rows).length,5);
  assert.equal(S.department('full-fat coconut milk'),'pantry');
  assert.equal(S.department('garlic powder'),'spices');
});

test('saved aisle visit order uses numbers and unknown items stay unknown', () => {
  assert.deepEqual(S.plan([{name:'pasta'},{name:'rice'},{name:'zaatar'}],{pasta:'11',rice:'3'})
    .map(s=>s.rows.map(r=>[r.name,r.aisle])),[[['rice','Aisle 3'],['pasta','Aisle 11']],[['zaatar','']]]);
  assert.equal(S.plan([{name:'rice'},{name:'broccoli'}], {}, {order:['pantry','produce']})[0].zone,'pantry');
});

test('draft preserves quantities and separate recipe groups, with no address requirement', () => {
  const draft=S.buildDraft([
    {name:'broccoli',amount:'3 cups broccoli',recipe:'Salmon'},
    {name:'salmon',amount:'3 fillets',recipe:'Salmon',checked:true},
    {name:'water',amount:'2 cups water',recipe:'Curry'},
    {name:'olive oil',amount:'1 tbsp olive oil',recipe:'Pasta'},
  ],S.stores[0],'ask');
  assert.match(draft,/Preferred store: Kroger · Windward/);
  assert.match(draft,/3 cups broccoli/);
  assert.match(draft,/Pasta\n• 1 tbsp olive oil/);
  assert.doesNotMatch(draft,/3 fillets|2 cups water/);
  assert.match(S.mapsURL('grocery near 30004'),/api=1&query=grocery%20near%2030004/);
});

test('public directory queries accept only five-digit ZIPs and display grocery rows', () => {
  assert.throws(()=>S.directoryURL("30004' OR 1=1"));
  const u=new URL(S.directoryURL('30350'));
  assert.match(u.searchParams.get('where'), /^Zip_Code='30350' AND Store_Type IN/);
  const grocery={Zip_Code:'30350', Store_Type:'Supermarket', Store_Name:'Example Market',
    Store_Street_Address:'13 Example Rd', State:'GA', City:'Atlanta'};
  const results=S.directoryRows({features:[{attributes:grocery},
    {attributes:{...grocery,Zip_Code:'30004'}},
    {attributes:{...grocery,Store_Type:'Convenience Store'}}, {attributes:grocery}]},'30350');
  assert.equal(results.length,1);
  assert.match(results[0].id,/^usda-/);
  assert.match(results[0].address,/13 Example Rd, Atlanta, GA 30350/);
  assert.equal(S.stores.filter(s=>s.zip==='30004').length,15);
});

test('assistant draft includes selected branch and unchecked ingredients only',()=>{
  const kroger = S.stores.find(s=>s.id==='kroger-windward');
  const walmart = S.stores.find(s=>s.id==='walmart-windward');
  const publix = S.stores.find(s=>s.id==='publix-bethany');
  const rows=[
    {name:'milk',amount:'1 gallon whole milk'},
    {name:'lime',amount:'1 lime',checked:true},
    {name:'Water',amount:'2 cups water'}
  ];
  const draft=S.aisleQuestion(rows,kroger);
  assert.match(draft.prompt,/Windward Commons, 12870 Highway 9 N/);
  assert.match(draft.prompt,/Not confirmed/);
  assert.match(draft.prompt,/Do not add anything/);
  assert.equal(draft.list,'1 gallon whole milk');
  assert.doesNotMatch(draft.prompt,/lime|water/i);
  assert.equal(S.aisleAssistant(walmart).name,'Walmart Store Maps');
  assert.deepEqual(S.aisleQuestion(rows,walmart),{list:'1 gallon whole milk',prompt:''});
  assert.equal(S.aisleAssistant(publix),null);
  assert.equal(S.aisleQuestion([],kroger).prompt,'');
});
