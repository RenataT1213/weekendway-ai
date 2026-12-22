"use strict";
(()=>{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=>new Intl.NumberFormat("pl-PL",{style:"currency",currency:"PLN",maximumFractionDigits:0}).format(n);
const airports={WAW:"Warszawa-Chopin",WMI:"Warszawa-Modlin",KRK:"Kraków",KTW:"Katowice",GDN:"Gdańsk",WRO:"Wrocław",POZ:"Poznań",RZE:"Rzeszów",LUZ:"Lublin",LCJ:"Łódź",BZG:"Bydgoszcz",SZZ:"Szczecin",IEG:"Zielona Góra",SZY:"Olsztyn-Mazury",RDO:"Radom"};
const fmtDate=d=>new Date(d+"T12:00:00Z").toLocaleDateString("pl-PL",{timeZone:"Europe/Warsaw",day:"numeric",month:"short",year:"numeric"});
function link(url){try{const u=new URL(url);if(u.protocol==="https:"&&["www.google.com","google.com","google.pl","www.google.pl"].includes(u.hostname))return esc(u.href);}catch{}return "https://www.google.com/travel";}
const allOrigins='<option value="ALL">Wszystkie lotniska w Polsce</option>'+Object.entries(airports).map(([k,v])=>'<option value="'+k+'">'+esc(v+" ("+k+")")+'</option>').join("");
$("smart-origin").innerHTML=allOrigins;$("smart-origin").value="KRK";
$("smart-start").min=Travel.localDate();$("smart-start").value=Travel.dateAfter(30);$("smart-end").value=Travel.dateAfter(33);
function dateMin(){$("smart-end").min=$("smart-start").value;}
$("smart-start").addEventListener("change",dateMin);dateMin();
const ids={origin:"smart-origin",destination:"smart-dest",start:"smart-start",end:"smart-end",adults:"smart-adults",maxBudget:"smart-budget",maxFlight:"smart-flight",minRating:"smart-rating",dailySpend:"smart-daily",interest:"smart-interest",pace:"smart-pace",nonstop:"smart-nonstop"};
try{
  const c=JSON.parse(localStorage.getItem("weekendway-agent-v2")||"{}");
  for(const [k,id] of Object.entries(ids))if(c[k]!==undefined){if(k==="nonstop")$(id).checked=c[k];else if(!["start","end"].includes(k)||c[k]>=Travel.localDate())$(id).value=c[k];}
  dateMin();
}catch{}
let daily=[],dailyFlights=[],results=[],currentPlan=null,server=false;
function statusText(report){
  let s=report.message||"";
  if(report.generatedAt){
    const stamp=new Date(report.generatedAt);
    s+=" Ostatnie wyszukiwanie: "+stamp.toLocaleString("pl-PL",{timeZone:"Europe/Warsaw"});
    const localDay=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"});
    if(Number.isFinite(stamp.getTime())&&localDay.format(stamp)!==localDay.format(new Date()))s+=" — UWAGA: brak raportu na dziś; wyświetlamy ostatnie zapisane wyniki.";
  }
  if(report.criteria){const c=report.criteria;s+=" Kryteria raportu: "+c.adults+" dor., "+(c.start?c.start+" – "+c.end:"elastyczny weekend")+", ocena hotelu ≥ "+c.minRating+"/5, budżet "+(c.maxBudget?money(c.maxBudget):"bez limitu")+". ";}
  if(report.searchedAirports?.length)s+=" Sprawdzone lotniska: "+report.searchedAirports.join(", ")+".";
  if(report.warnings?.length)s+=" "+report.warnings.join(" ");
  return s;
}
function render(container,deals,mode){
  container.innerHTML=deals.map((d,i)=>{
    const from=originLabel(d);
    const price=d.estimatedTotal!==null&&Number.isFinite(d.estimatedTotal)?money(d.estimatedTotal):"Do potwierdzenia";
    const flag=d.withinBudget===true?"W szacowanym budżecie":d.withinBudget===false?"Powyżej budżetu":"Koszt do weryfikacji";
    return '<article class="deal-card"><div><h3>'+esc(d.city)+(d.country?", "+esc(d.country):"")+'</h3><p class="deal-route">'+esc(from)+" → "+esc(d.airport)+'</p><p class="deal-route">'+esc(fmtDate(d.start)+" – "+fmtDate(d.end)+" · "+d.nights+" nocy · "+d.adults+" dor.")+'</p></div><div><div class="deal-price">'+money(d.flightPrice)+'</div><p class="hint">Cena połączenia z wyszukiwarki · '+esc(d.airline||"linie do potwierdzenia")+(d.stops!==null?" · "+(d.stops===0?"bez przesiadek":d.stops+" przesiadek na znalezionym locie"):"")+'</p></div><div class="deal-cost"><div><small>Hotel za pobyt</small><strong>'+(d.hotels?.length?money(d.hotels[0].total):d.hotelsChecked===false?"Nie sprawdzano":"Brak wyniku")+'</strong></div><div><small>Szac. wyjazd*</small><strong>'+esc(price)+'</strong></div></div><span class="pill">'+esc(flag)+'</span>'+(d.hotels?.length?'<ul class="deal-hotels">'+d.hotels.map(h=>'<li><span><a target="_blank" rel="noopener noreferrer" href="'+link(h.url)+'">'+esc(h.name)+'</a><br><span class="hint">'+(h.rating?esc(h.rating)+" / 5":"Ocena niedostępna")+(h.taxIncluded?" · podatki wg źródła":" · sprawdź podatki")+'</span></span><strong>'+money(h.total)+'</strong></li>').join("")+'</ul>':('<p class="hint">'+(d.hotelsChecked===false?'Nocleg nie był wyszukiwany dla tej oferty.':'Nie znaleziono hotelu spełniającego kryteria.')+'</p>'))+'<p class="hint">* Szacunek dla 1 dorosłego: lot + najtańszy hotel + deklarowane wydatki dzienne; bez dodatkowych opłat. Dla grup potwierdź jednostkę ceny lotu.</p><div class="actions"><a class="btn small secondary" target="_blank" rel="noopener noreferrer" href="'+link(d.flightUrl)+'">Sprawdź lot ↗</a><button type="button" class="btn small" data-deal="'+i+'" data-mode="'+mode+'">Ułóż plan</button></div></article>';
  }).join("");
}
function originLabel(d){
  return d.origin?(airports[d.origin]||d.origin)+" ("+d.origin+")":(d.origins||[]).join(", ")+" (potwierdź lotnisko)";
}
function optionKey(d){return [d.origin||(d.origins||[]).join(","),d.airport,d.start,d.end,d.airline,d.stops].join("|");}
function allOptions(deals,flights){
  const matched=new Map(flights.map(d=>[optionKey(d),d]));
  for(const d of deals)matched.set(optionKey(d),d);
  return [...matched.values()].sort((a,b)=>a.flightPrice-b.flightPrice);
}
function renderFlightList(){
  const section=$("daily-flights-section");section.hidden=dailyFlights.length===0;
  const filter=$("daily-flight-filter").value.trim().toLocaleLowerCase("pl");
  const visible=dailyFlights.filter(d=>[d.city,d.country,d.airport,originLabel(d),d.airline].join(" ").toLocaleLowerCase("pl").includes(filter));
  $("daily-flight-count").textContent=visible.length+" z "+dailyFlights.length+" znalezionych opcji · cena lotu z wyszukiwarki, dostępność do potwierdzenia.";
  $("daily-flight-list").innerHTML=visible.map(d=>'<article class="flight-list-row"><div><strong>'+esc(d.city)+', '+esc(d.country)+'</strong><p class="deal-route">'+esc(originLabel(d))+" → "+esc(d.airport)+'</p><p class="hint">'+esc(fmtDate(d.start)+" – "+fmtDate(d.end)+" · "+d.nights+" nocy · "+(d.airline||"linia do potwierdzenia")+(d.stops===0?" · bez przesiadek":""))+'</p></div><div class="flight-list-price"><strong>'+money(d.flightPrice)+'</strong><a class="btn small secondary" target="_blank" rel="noopener noreferrer" href="'+link(d.flightUrl)+'">Sprawdź lot ↗</a></div></article>').join("");
}
$("daily-flight-filter").addEventListener("input",renderFlightList);
async function loadDaily(){
  $("daily-refresh").disabled=true;
  $("daily-status").textContent="Pobieranie raportu…";
  try{
    const r=await fetch("./data/daily-deals.json",{cache:"no-store"});
    if(!r.ok)throw Error();
    const d=await r.json();daily=Array.isArray(d.deals)?d.deals:[];dailyFlights=allOptions(daily,Array.isArray(d.flightOptions)?d.flightOptions:[]);renderFlightList();$("daily-status").textContent=statusText(d);render($("daily-results"),daily,"daily");
  }catch{$("daily-status").textContent="Raport niedostępny. Uruchom serwer lub opublikuj aplikację przez GitHub Actions.";daily=[];dailyFlights=[];renderFlightList();render($("daily-results"),daily,"daily");}
  finally{$("daily-refresh").disabled=false;}
}
async function testConnection(){
  try{const r=await fetch("./api/status",{cache:"no-store"});server=r.ok&&(await r.json()).available===true;}catch{}
  $("agent-connection").textContent=server?"Wyszukiwarka połączona.":"Tryb raportu: bieżące wyszukiwanie wymaga uruchomienia prywatnego serwera z kluczem API. Na tej stronie możesz przeszukiwać pobrany raport oraz tworzyć plany.";
}
function criteria(){
  const o={};for(const [k,id] of Object.entries(ids))o[k]=$(id).type==="checkbox"?$(id).checked:$(id).value;
  for(const k of ["adults","maxBudget","maxFlight","minRating","dailySpend"])o[k]=Number(o[k]);
  o.destination=o.destination.toUpperCase().trim();
  return o;
}
function matches(d,c){
  if(d.start!==c.start||d.end!==c.end||d.adults!==c.adults)return false;
  if(c.destination&&d.airport!==c.destination)return false;
  if(c.origin!=="ALL"&&d.origin!==c.origin)return false;
  if(c.nonstop&&d.stops!==0)return false;
  if(c.maxFlight&&d.flightPrice>c.maxFlight)return false;
  return true;
}
$("smart-form").addEventListener("submit",async e=>{
  e.preventDefault();const c=criteria();
  if(c.start<Travel.localDate()||c.end<=c.start||(Date.parse(c.end)-Date.parse(c.start))/86400000>14||c.destination&&!/^[A-Z]{3}$/.test(c.destination)){$("smart-status").textContent="Wybierz przyszły termin 1–14 nocy i poprawny kod lotniska.";return;}
  try{localStorage.setItem("weekendway-agent-v2",JSON.stringify(c));}catch{}
  $("smart-submit").disabled=true;$("smart-results").innerHTML="";$("smart-status").textContent="Wyszukiwanie…";
  try{
    if(server){
      const r=await fetch("./api/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(c)});
      const d=await r.json();if(!r.ok)throw Error(d.error||"Błąd wyszukiwania.");
      results=allOptions(d.deals||[],d.flightOptions||[]);$("smart-status").textContent=statusText(d);
    }else{
      results=dailyFlights.filter(d=>matches(d,c)).map(d=>{
        const hotels=(d.hotels||[]).filter(h=>!c.minRating||h.rating>=c.minRating);
        const estimate=c.adults===1&&hotels.length?d.flightPrice+hotels[0].total+c.dailySpend*(d.nights+1):null;
        return {...d,hotels,estimatedTotal:estimate,withinBudget:estimate!==null&&c.maxBudget>0?estimate<=c.maxBudget:null,interest:c.interest,pace:c.pace,dailySpend:c.dailySpend};
      });
      $("smart-status").textContent=results.length?"Dopasowania z raportu dziennego (nie nowe wyszukiwanie).":"Raport nie zawiera ofert w tym terminie. Uruchom prywatny serwer, by wyszukać aktualne ceny dla dowolnych dat.";
    }
    render($("smart-results"),results,"search");
  }catch(err){$("smart-status").textContent=err.message;results=[];}
  finally{$("smart-submit").disabled=false;}
});
const interests={all:["centrum miasta i zabytki","lokalne atrakcje i kawiarnie","park lub punkt widokowy"],history:["zabytki i stare miasto","muzeum historyczne","architektura"],art:["muzea sztuki","galerie sztuki","dzielnica kulturalna"],nature:["parki miejskie","punkty widokowe","ogrody"],food:["targ lokalny","restauracje regionalne","kawiarnie"]};
function plan(d){
  const n=d.nights+1,interest=d.interest||"all",pace=d.pace||"full",city=DESTINATIONS.find(c=>c.airport===d.airport||c.city.toLowerCase()===d.city.toLowerCase()),curated=city?Travel.itinerary(city,Math.min(n,4),interest,pace):[],loc=d.city+", "+d.country;
  const map=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
  let attractionIndex=0;
  const items=Array.from({length:Math.min(15,n)},(_,i)=>{
    const date=new Date(Date.parse(d.start)+i*86400000).toISOString().slice(0,10),limit=i===0||i===n-1?1:pace==="easy"?2:3;
    const live=(d.attractions||[]).slice(attractionIndex,attractionIndex+limit);attractionIndex+=live.length;
    const stops=(live.length?live:curated[i]?.stops.slice(0,limit).map(s=>({name:s.name,url:map(s.name+", "+loc),description:s.description}))||interests[interest].slice(0,limit).map(t=>({name:t,url:map(t+" "+loc),description:"Wybierz miejsce na mapie i sprawdź godziny."})));
    const note=i===0?"Przylot, transfer i zameldowanie. Zwiedzaj tylko, jeśli pozwala na to godzina lotu.":i===n-1?"Wymeldowanie i transfer na lotnisko. Zostaw zapas na odprawę.":"Elastyczny dzień zwiedzania.";
    return {date,note,stops};
  });
  return {d,items};
}
function showPlan(d){
  currentPlan=plan(d);$("agent-plan-section").hidden=false;
  $("agent-plan-summary").textContent=d.city+" · "+fmtDate(d.start)+" – "+fmtDate(d.end)+" · "+d.adults+" dor. · "+(d.hotels?.[0]?.name||"Hotel do wyboru")+". Godziny lotów, otwarcie atrakcji i przejazdy wymagają weryfikacji.";
  $("agent-plan").innerHTML=currentPlan.items.map((item,i)=>'<article class="card"><h3>Dzień '+(i+1)+' · '+esc(fmtDate(item.date))+'</h3><p class="agent-plan-note">'+esc(item.note)+'</p>'+item.stops.map(s=>'<div class="stop"><div><h4>'+esc(s.name)+'</h4><p>'+esc(s.description)+'</p><a target="_blank" rel="noopener noreferrer" href="'+link(s.url)+'">Sprawdź mapę ↗</a></div></div>').join("")+'</article>').join("");
  $("agent-plan-section").scrollIntoView({behavior:"smooth"});
}
for(const id of ["daily-results","smart-results"])$(id).addEventListener("click",e=>{const b=e.target.closest("[data-deal]");if(b){const d=(b.dataset.mode==="daily"?daily:results)[Number(b.dataset.deal)];if(d)showPlan(d);}});
$("agent-plan-export").addEventListener("click",()=>{
  if(!currentPlan)return;const {d,items}=currentPlan;
  const content="WeekendWay | "+d.city+"\n"+d.start+" – "+d.end+"\nLot: "+money(d.flightPrice)+"\nHotel: "+(d.hotels?.[0]?.name||"do potwierdzenia")+"\nSprawdź dostępność i ceny przed zakupem.\n\n"+items.map(i=>i.date+"\n"+i.note+"\n"+i.stops.map(s=>"- "+s.name+" ("+s.url+")").join("\n")).join("\n\n");
  const url=URL.createObjectURL(new Blob([content],{type:"text/plain;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download="weekendway-plan.txt";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
});
$("daily-refresh").addEventListener("click",loadDaily);loadDaily();testConnection();
})();
