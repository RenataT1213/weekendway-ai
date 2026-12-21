const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const Travel=require('../travel.js');
const ui=fs.readFileSync(path.join(__dirname,'../agent-ui.js'),'utf8');
test('public report displays flight-only options and filters without API searches',async()=>{
  const nodes=new Map(),requests=[];
  const node=id=>{
    if(!nodes.has(id))nodes.set(id,{value:'',checked:false,hidden:false,innerHTML:'',textContent:'',events:{},addEventListener(type,fn){this.events[type]=fn;}});
    return nodes.get(id);
  };
  const common={origin:'KRK',origins:['KRK'],country:'Italy',airport:'FCO',city:'Rome',start:'2027-01-08',end:'2027-01-10',nights:2,adults:1,airline:'Example Air',stops:0,flightPrice:120,flightUrl:'https://www.google.com/travel',hotels:[],estimatedTotal:null,withinBudget:null,hotelsChecked:false};
  const other={...common,city:'Billund',country:'Denmark',airport:'BLL',flightPrice:110,airline:'Other Air'};
  const doc={getElementById:node};
  vm.runInNewContext(ui,{document:doc,Travel,Date,Intl,URL,localStorage:{getItem:()=>null},fetch:async(url)=>{
    requests.push(url);
    return url.includes('daily-deals')?{ok:true,json:async()=>({deals:[],flightOptions:[common,other]})}:{ok:false};
  }});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(node('daily-flights-section').hidden,false);
  assert.match(node('daily-flight-count').textContent,/2 z 2/);
  assert.match(node('daily-flight-list').innerHTML,/Billund/);
  const before=requests.length;
  node('daily-flight-filter').value='Other Air';node('daily-flight-filter').events.input();
  assert.match(node('daily-flight-count').textContent,/1 z 2/);
  assert.doesNotMatch(node('daily-flight-list').innerHTML,/Rome/);
  assert.equal(requests.length,before);
});
