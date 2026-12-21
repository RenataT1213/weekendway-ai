"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>new Intl.NumberFormat("en-PL",{style:"currency",currency:"PLN",maximumFractionDigits:2}).format(n);
const byId=Object.fromEntries(DESTINATIONS.map(c=>[c.id,c]));
const key="weekendway-v1",load=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
let data=load();
let offers=Array.isArray(data.offers)?data.offers.filter(o=>o&&typeof o.name==="string"&&[o.fare,o.bags,o.transfer].every(Travel.validMoney)):[];
let checked=new Set(Array.isArray(data.checked)?data.checked:[]);
let trip={city:"krakow",days:2,interest:"all",pace:"full",...data.trip};
if(!byId[trip.city])trip.city="krakow";
let flight={origin:"WAW",city:"prague",type:"return",outbound:Travel.dateAfter(30),inbound:Travel.dateAfter(33),passengers:1,...data.flight};
if(!byId[flight.city])flight.city="prague";if(!Travel.AIRPORTS[flight.origin])flight.origin="WAW";
let b={people:2,days:2,nights:1,flight:0,room:0,daily:0,extras:0,target:0,...data.budget};
function save(){try{localStorage.setItem(key,JSON.stringify({offers,checked:[...checked],trip,flight,budget:b}));}catch{$("budget-status").textContent="Browser storage unavailable. Changes will not persist after reload.";}}
function cityOptions(){return DESTINATIONS.map(c=>'<option value="'+c.id+'">'+esc(c.city+', '+c.country+' ('+c.airport+')')+'</option>').join("")}
$("flight-city").innerHTML=cityOptions();$("trip-city").innerHTML=cityOptions();
const flightFields={origin:"origin",city:"flight-city",type:"trip-type",outbound:"outbound",inbound:"inbound",passengers:"passengers"};
for(const [k,id] of Object.entries(flightFields))$(id).value=flight[k];
function readFlight(){let f=Object.fromEntries(Object.entries(flightFields).map(([k,id])=>[k,$(id).value]));f.passengers=Number(f.passengers);let city=byId[f.city];return {...f,airport:city?.airport||"",destination:city?.city||""};}
function syncDates(){const one=$("trip-type").value==="oneway";$("return-field").hidden=one;$("inbound").required=!one;$("outbound").min=Travel.localDate();$("inbound").min=$("outbound").value||Travel.localDate();}
$("trip-type").addEventListener("change",syncDates);$("outbound").addEventListener("change",syncDates);syncDates();
$("flight-form").addEventListener("input",()=>{$("flight-links").hidden=true;$("flight-status").textContent="";});
$("flight-form").addEventListener("submit",e=>{e.preventDefault();const f=readFlight(),error=Travel.validation(f);flight=f;save();if(error){$("flight-status").textContent=error;$("flight-links").hidden=true;return;}
 const l=Travel.flightLinks(f);$("flight-status").textContent=Travel.AIRPORTS[f.origin]+" → "+f.destination+" · "+f.outbound+(f.type==="return"?" to "+f.inbound:"")+" · "+f.passengers+" adult(s). Compare live results on providers; no fares are loaded here.";
 $("flight-links").innerHTML='<div class="flight-link"><h3>Google flight search</h3><p>Search your chosen route and dates; use Google Flights to inspect Cheapest, flexible dates and baggage.</p><a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(l.google)+'">Search this route ↗</a><a href="'+l.googleFlights+'" target="_blank" rel="noopener noreferrer">Open Google Flights directly</a></div><div class="flight-link"><h3>Skyscanner</h3><p>Open a route search with your selected dates and adults. Confirm the filters on arrival.</p><a class="btn" target="_blank" rel="noopener noreferrer" href="'+esc(l.skyscanner)+'">Compare on Skyscanner ↗</a><a href="'+l.skyscannerHome+'" target="_blank" rel="noopener noreferrer">If route link fails, open Skyscanner</a></div>';
 $("flight-links").hidden=false;
});
const offerFields=["fare","bags","transfer"];
$("offer-form").addEventListener("submit",e=>{e.preventDefault();const name=$("offer-name").value.trim(),note=$("offer-note").value.trim();const vals=Object.fromEntries(offerFields.map(k=>[k,$(k).value]));if(!name||!Object.values(vals).every(Travel.validMoney)){$("offer-status").textContent="Enter a label and valid non-negative PLN costs.";return;}
 const id=typeof globalThis.crypto?.randomUUID==="function"?globalThis.crypto.randomUUID():Date.now()+"-"+Math.random().toString(36).slice(2);
 offers.push({id,name,note,...Object.fromEntries(Object.entries(vals).map(([k,v])=>[k,Number(v)])),date:Travel.localDate()});$("offer-form").reset();$("offer-status").textContent="Quote added and saved.";renderOffers();save();});
function renderOffers(){const list=Travel.sortedOffers(offers);$("offer-table").innerHTML=list.length?'<table><thead><tr><th>Offer / observed date</th><th>Tickets</th><th>Fees</th><th>Transfers</th><th>Group total</th><th>Actions</th></tr></thead><tbody>'+list.map((o,i)=>'<tr><td><strong>'+esc(o.name)+'</strong><br><span class="hint">'+esc(o.note||"No route note")+' · '+esc(o.date||"")+'</span></td><td>'+money(o.fare)+'</td><td>'+money(o.bags)+'</td><td>'+money(o.transfer)+'</td><td><span class="offer-total">'+money(Travel.offerTotal(o))+'</span>'+(i===0?'<br><span class="pill highlight">Lowest entered total</span>':'')+'</td><td><div class="actions"><button data-use="'+esc(o.id)+'" class="btn small secondary">Use in budget</button><button data-remove="'+esc(o.id)+'" class="btn small danger" aria-label="Remove '+esc(o.name)+'">Remove</button></div></td></tr>').join("")+'</tbody></table><p class="hint">Compare like-for-like routes, dates, inclusions and currencies. Quotes can change.</p>':'<div class="empty">No offers yet. Enter prices from a live provider to compare them here.</div>';}
$("clear-offers").addEventListener("click",()=>{if(!offers.length)return;if(!confirm("Remove all saved flight offers?"))return;offers=[];renderOffers();save();$("offer-status").textContent="Offers cleared.";});
$("offer-table").addEventListener("click",e=>{const rm=e.target.closest("[data-remove]"),use=e.target.closest("[data-use]");if(rm){offers=offers.filter(o=>o.id!==rm.dataset.remove);renderOffers();save();$("offer-status").textContent="Offer removed.";}if(use){const o=offers.find(o=>o.id===use.dataset.use);if(o){$("budget-flight").value=Travel.offerTotal(o);calculateBudget();$("budget").scrollIntoView({behavior:"smooth"});}}});
function renderCities(){const q=$("city-search").value.toLowerCase().trim(),region=$("region").value;
 const list=DESTINATIONS.filter(c=>(region==="all"||c.region===region)&&(!q||[c.city,c.country,c.description,...c.tags,...c.areas.flatMap(a=>a.stops.map(s=>s.name))].join(" ").toLowerCase().includes(q)));
 $("city-count").textContent=list.length+" destinations";
 $("city-grid").innerHTML=list.length?list.map(c=>'<article class="card city-card '+(c.id===trip.city?"selected":"")+'"><div class="city-top"><div><h3>'+esc(c.city)+'</h3><p>'+esc(c.country)+' · '+c.airport+'</p></div><span class="city-flag" aria-hidden="true">'+c.flag+'</span></div><div class="city-body"><p>'+esc(c.description)+'</p><div class="meta">'+c.tags.map(t=>'<span class="pill">'+esc(t)+'</span>').join("")+'</div><div class="actions"><button class="btn small" data-plan="'+c.id+'">Plan city break</button><button class="btn small secondary" data-flight="'+c.id+'">Search flights</button></div></div></article>').join(""):'<div class="empty">No matching cities. Try a different search or region.</div>';
}
$("city-search").addEventListener("input",renderCities);$("region").addEventListener("change",renderCities);
const tripFields={city:"trip-city",days:"days",interest:"interest",pace:"pace"};
for(const [k,id] of Object.entries(tripFields))$(id).value=trip[k];
function readTrip(){return {...Object.fromEntries(Object.entries(tripFields).map(([k,id])=>[k,$(id).value])),days:Number($("days").value)}}
function renderTrip(){const c=byId[trip.city];const days=Travel.itinerary(c,trip.days,trip.interest,trip.pace);$("trip-summary").textContent=c.city+", "+c.country+" · "+days.length+" day"+(days.length===1?"":"s")+" · "+days.reduce((n,d)=>n+d.stops.length,0)+" suggested stops. Groups are approximate, not turn-by-turn directions.";
 $("itinerary").innerHTML=days.map(d=>'<article class="card"><h3>Day '+d.day+' · '+esc(d.area)+'</h3>'+d.stops.map((s,i)=>'<div class="stop"><span class="stop-index">'+(i+1)+'</span><div><h4>'+esc(s.name)+'</h4><p>'+esc(s.description)+'</p><a href="'+esc(Travel.mapLink(s.name,c))+'" target="_blank" rel="noopener noreferrer">View on map ↗</a></div></div>').join("")+'</article>').join("");
}
function generateTrip(){trip=readTrip();renderTrip();renderCities();save();}
$("trip-form").addEventListener("submit",e=>{e.preventDefault();generateTrip();});
$("city-grid").addEventListener("click",e=>{const p=e.target.closest("[data-plan]"),f=e.target.closest("[data-flight]");if(p){$("trip-city").value=p.dataset.plan;generateTrip();$("trip").scrollIntoView({behavior:"smooth"});}if(f){$("flight-city").value=f.dataset.flight;$("flight-links").hidden=true;$("flight-status").textContent="Destination selected. Choose dates and build your flight search.";$("flight").scrollIntoView({behavior:"smooth"});}});
$("print-itinerary").addEventListener("click",()=>window.print());
$("export-trip").addEventListener("click",()=>{const c=byId[trip.city],days=Travel.itinerary(c,trip.days,trip.interest,trip.pace);const text="WEEKENDWAY — "+c.city+", "+c.country+"\n\n"+days.map(d=>"Day "+d.day+" — "+d.area+"\n"+d.stops.map(s=>"- "+s.name+": "+s.description+"\n  "+Travel.mapLink(s.name,c)).join("\n")).join("\n\n")+"\n\nVerify opening times, bookings and routes before travel.";const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="weekendway-"+c.id+"-itinerary.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});
const budgetFields={people:"budget-people",days:"budget-days",nights:"nights",flight:"budget-flight",room:"room",daily:"daily",extras:"extras",target:"target"};
for(const [k,id] of Object.entries(budgetFields))$(id).value=b[k];
function calculateBudget(){if(!$("budget-form").reportValidity())return;const values=Object.fromEntries(Object.entries(budgetFields).map(([k,id])=>[k,Number($(id).value)]));b=values;const result=Travel.budget(b);
 $("budget-result").innerHTML='<div><small>Estimated group total</small><strong>'+money(result.total)+'</strong><small>'+b.people+' traveler'+(b.people===1?'':'s')+' · '+b.days+' day(s) · '+b.nights+' night(s)</small></div><div class="amount"><small>Per traveler</small><strong>'+money(result.perPerson)+'</strong>'+(result.remaining!==null?'<small>'+money(Math.abs(result.remaining))+(result.remaining>=0?" below budget limit":" over budget limit")+'</small>':'<small>Set a limit to compare against your budget.</small>')+'</div>';
 $("budget-status").textContent="Estimate calculated from your inputs. Not a live quote.";save();
}
$("budget-form").addEventListener("submit",e=>{e.preventDefault();calculateBudget();});
function renderChecklist(){$("trip-checklist").innerHTML=Travel.CHECKLIST.map((t,i)=>'<label class="check-row"><input type="checkbox" data-check="'+i+'" '+(checked.has(i)?"checked":"")+'><span>'+esc(t)+'</span></label>').join("");}
$("trip-checklist").addEventListener("change",e=>{if(e.target.matches("[data-check]")){const id=Number(e.target.dataset.check);e.target.checked?checked.add(id):checked.delete(id);save();}});
$("reset-checklist").addEventListener("click",()=>{checked.clear();renderChecklist();save();});
renderOffers();renderCities();renderTrip();renderChecklist();calculateBudget();
