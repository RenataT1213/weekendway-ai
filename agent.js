"use strict";
const AIRPORTS = {
  WAW:"Warszawa-Chopin", WMI:"Warszawa-Modlin", KRK:"Kraków", KTW:"Katowice",
  GDN:"Gdańsk", WRO:"Wrocław", POZ:"Poznań", RZE:"Rzeszów",
  LUZ:"Lublin", LCJ:"Łódź", BZG:"Bydgoszcz", SZZ:"Szczecin",
  IEG:"Zielona Góra", SZY:"Olsztyn-Mazury", RDO:"Radom"
};
const GROUP_SIZE=5, MAX_HOTEL_SEARCHES=3;
const CATALOG=require("./destinations.js"), Travel=require("./travel.js");
const dates = {
  today: (now=new Date())=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Warsaw",year:"numeric",month:"2-digit",day:"2-digit"}).format(now),
  diff: (a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000),
  add: (a,n)=>new Date(Date.parse(a)+n*86400000).toISOString().slice(0,10)
};
const positive=n=>typeof n==="number"&&Number.isFinite(n)&&n>0;
const number=(v,min,max,def)=>{const n=Number(v??def);if(!Number.isFinite(n)||n<min||n>max)throw new Error("Nieprawidłowa wartość kryterium.");return n;};
function validate(input={},today=dates.today()){
  const origin=input.origin||"ALL";
  if(origin!=="ALL"&&!AIRPORTS[origin])throw new Error("Wybierz polskie lotnisko.");
  const destination=String(input.destination||"").trim().toUpperCase();
  if(destination&&!/^[A-Z]{3}$/.test(destination))throw new Error("Podaj trzyliterowy kod lotniska docelowego, np. FCO.");
  if(destination===origin)throw new Error("Lotniska muszą być różne.");
  const start=String(input.start||""),end=String(input.end||"");
  if(destination&&!start)throw new Error("Dla konkretnego lotniska docelowego wybierz daty.");
  if(start||end){
    if(!Travel.validDate(start)||!Travel.validDate(end)||start<today||end<=start||dates.diff(start,end)>14)throw new Error("Wybierz przyszły termin od 1 do 14 nocy.");
  }
  const adults=number(input.adults,1,6,1);
  if(!Number.isInteger(adults))throw new Error("Nieprawidłowa liczba dorosłych.");
  const maxNights=number(input.maxNights,1,7,3);
  if(!Number.isInteger(maxNights))throw new Error("Nieprawidłowa liczba nocy.");
  return {origin,destination,start,end,adults,maxNights,maxBudget:number(input.maxBudget,0,100000,1500),
    maxFlight:number(input.maxFlight,0,100000,600),minRating:number(input.minRating,0,5,4),
    nonstop:input.nonstop!==false,interest:["all","history","art","nature","food"].includes(input.interest)?input.interest:"all",
    pace:input.pace==="easy"?"easy":"full",dailySpend:number(input.dailySpend,0,10000,120)};
}
function groups(origin, destination=""){
  const codes=(origin==="ALL"?Object.keys(AIRPORTS):[origin]).filter(c=>c!==destination);
  return Array.from({length:Math.ceil(codes.length/GROUP_SIZE)},(_,i)=>codes.slice(i*GROUP_SIZE,(i+1)*GROUP_SIZE));
}
function google(query){return "https://www.google.com/search?q="+encodeURIComponent(query);}
function map(query){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query);}
function publicLink(value, fallback){
  try{const u=new URL(value);return u.protocol==="https:"&&["www.google.com","google.com","www.google.pl","google.pl"].includes(u.hostname)?u.href:fallback;}catch{return fallback;}
}
function flightParams(c,origins){
  if(c.destination&&c.start)return {engine:"google_flights",departure_id:origins.join(","),arrival_id:c.destination,type:1,
    outbound_date:c.start,return_date:c.end,adults:c.adults,stops:c.nonstop?1:0,currency:"PLN",gl:"pl",hl:"en",
    ...(c.maxFlight?{max_price:c.maxFlight}:{}),max_duration:360};
  return {engine:"google_travel_explore",departure_id:origins.join(","),type:1,travel_mode:1,
    ...(c.destination?{arrival_id:c.destination}:{arrival_area_id:"/m/02j9z"}),
    ...(c.start?{outbound_date:c.start,return_date:c.end}:{travel_duration:1,month:0}),adults:c.adults,
    stops:c.nonstop?1:0,currency:"PLN",gl:"pl",hl:"en",...(c.maxFlight?{max_price:c.maxFlight}:{}),max_duration:360};
}
function normalizedFlights(raw,c,origins,today=dates.today()){
  if(c.destination&&c.start) {
    const rows=[...(raw.best_flights||[]),...(raw.other_flights||[])];
    return rows.flatMap(x=>{
      const legs=x.flights||[],first=legs[0],last=legs.at(-1),origin=first?.departure_airport?.id,airport=last?.arrival_airport?.id;
      if(!origins.includes(origin)||airport!==c.destination||!positive(x.price)||(c.maxFlight&&x.price>c.maxFlight)||(c.nonstop&&legs.length!==1))return [];
      const cityInfo=CATALOG.find(d=>d.airport===airport);
      const city=cityInfo?.city||String(last.arrival_airport.name||airport).slice(0,100);
      const country=cityInfo?.country||"";
      return [{airport,city,country,origins,origin,start:c.start,end:c.end,nights:dates.diff(c.start,c.end),flightPrice:x.price,
        airline:[...new Set(legs.map(l=>l.airline).filter(Boolean))].join(" / ").slice(0,100),stops:legs.length-1,duration:x.total_duration||null,
        flightUrl:publicLink(raw.search_metadata?.google_flights_url,google("Google Flights "+origin+" to "+airport+" "+c.start+" "+c.end+" "+c.adults+" adults"))}];
    });
  }
  const rows=Array.isArray(raw.destinations)?raw.destinations:[];
  return rows.flatMap(x=>{
    const airport=x.destination_airport?.code;
    if(!/^[A-Z]{3}$/.test(airport||"")||!positive(x.flight_price)||!Travel.validDate(x.start_date)||!Travel.validDate(x.end_date)||x.start_date<today||x.end_date<=x.start_date)return [];
    const nights=dates.diff(x.start_date,x.end_date);
    if(c.start?(x.start_date!==c.start||x.end_date!==c.end):nights>c.maxNights)return [];
    if(c.destination&&airport!==c.destination)return [];
    if(c.maxFlight&&x.flight_price>c.maxFlight)return [];
    if(c.nonstop&&x.number_of_stops!==0)return [];
    const city=String(x.name||airport).slice(0,100),country=String(x.country||"").slice(0,100);
    const origin=x.departure_airport?.code||x.departure_airport?.id;
    if(origin&&!origins.includes(origin))return [];
    const verifiedOrigin=origins.includes(origin)?origin:origins.length===1?origins[0]:null;
    const search=google("Google Flights "+(verifiedOrigin||origins.join(","))+" to "+airport+" "+x.start_date+" "+x.end_date+" "+c.adults+" adults");
    return [{airport,city,country,origins,origin:verifiedOrigin,start:x.start_date,end:x.end_date,nights,
      flightPrice:x.flight_price,airline:String(x.airline||"").slice(0,100),stops:Number.isInteger(x.number_of_stops)?x.number_of_stops:null,
      duration:positive(x.flight_duration)?x.flight_duration:null,
      flightUrl:publicLink(x.link,search)}];
  });
}
function normalizeHotels(raw,c,f){
  return (Array.isArray(raw.properties)?raw.properties:[]).flatMap(h=>{
    const rate=h.total_rate?.extracted_after_taxes_fees??h.total_rate?.extracted_lowest;
    const rating=h.overall_rating;
    if(!positive(rate)||!h.name||(c.minRating&&(!positive(rating)||rating<c.minRating)))return [];
    return [{name:String(h.name).slice(0,150),total:rate,rating:positive(rating)?rating:null,reviews:positive(h.reviews)?h.reviews:null,
      taxIncluded:positive(h.total_rate?.extracted_after_taxes_fees),
      url:google("Google Hotels "+h.name+" "+f.city+" "+f.country+" "+f.start+" "+f.end+" "+c.adults+" adults")}];
  }).sort((a,b)=>a.total-b.total).slice(0,3);
}
function hotelParams(c,f){
  return {engine:"google_hotels",q:"Hotels in "+f.city+", "+f.country,check_in_date:f.start,check_out_date:f.end,
    adults:c.adults,currency:"PLN",gl:"pl",hl:"en",sort_by:3,...(c.minRating>=3.5?{rating:c.minRating>=4.5?9:c.minRating>=4?8:7}:{})};
}
function packageDeal(f,hotels,c){
  const hotel=hotels[0]||null, daily=c.dailySpend*c.adults*(f.nights+1);
  // Explore may not expose an unambiguous per-person/group unit. Never assume
  // a group fare for multiple passengers: use the displayed amount only as an estimate.
  // For one adult the ambiguity disappears.
  const estimatedTotal=hotel&&c.adults===1?Math.round((f.flightPrice+hotel.total+daily)*100)/100:null;
  return {...f,hotels,estimatedTotal,withinBudget:estimatedTotal!==null&&c.maxBudget>0?estimatedTotal<=c.maxBudget:null,
    adults:c.adults,dailySpend:c.dailySpend,maxBudget:c.maxBudget,interest:c.interest,pace:c.pace};
}
function uniqueCandidates(rows){
  const seen=new Set();
  return [...rows].sort((a,b)=>a.flightPrice-b.flightPrice).filter(f=>{
    const key=[f.airport,f.start,f.end].join("|");
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
}
function uniqueFlightOptions(rows){
  const seen=new Set();
  return [...rows].sort((a,b)=>a.flightPrice-b.flightPrice).filter(f=>{
    const key=[f.origin||f.origins.join(","),f.airport,f.start,f.end,f.airline,f.stops].join("|");
    if(seen.has(key))return false;
    seen.add(key);return true;
  });
}
function sortDeals(deals){
  return [...deals].sort((a,b)=>Number(b.withinBudget===true)-Number(a.withinBudget===true)||
    (a.estimatedTotal??Infinity)-(b.estimatedTotal??Infinity)||a.flightPrice-b.flightPrice);
}
async function getQuota(apiKey,fetchImpl=fetch){
  if(!apiKey)throw new Error("Brak klucza API.");
  const url=new URL("https://serpapi.com/account.json");url.searchParams.set("api_key",apiKey);
  let response;try{response=await fetchImpl(url,{signal:AbortSignal.timeout(15000)});}catch{throw new Error("Nie udało się sprawdzić limitu API.");}
  if(!response.ok)throw new Error("Nie udało się sprawdzić limitu API.");
  const a=await response.json();
  if(!Number.isFinite(a.total_searches_left)||a.total_searches_left<0)throw new Error("Dostawca nie podał dostępnego limitu.");
  // Return only quota numbers, never the API key or account information.
  return {left:a.total_searches_left,renewal:typeof a.plan_renewal_date==="string"?a.plan_renewal_date.slice(0,10):null};
}
function requestAllowance(quota,manual=false,today=dates.today()){
  const days=quota.renewal&&Travel.validDate(quota.renewal)?Math.max(0,Math.min(31,dates.diff(today,quota.renewal))):2;
  const reserve=manual?days*7:0;
  return Math.max(0,Math.min(7,Math.floor(quota.left-reserve)));
}
function makeClient(apiKey,fetchImpl=fetch,limit=7){
  if(!apiKey)throw new Error("Brak klucza SERPAPI_KEY. Skonfiguruj go w środowisku serwera.");
  let used=0;
  return {get used(){return used;},async search(params){
    if(used>=limit)throw new Error("Osiągnięto limit zapytań tego wyszukiwania.");
    used++;
    const url=new URL("https://serpapi.com/search.json");
    for(const [k,v] of Object.entries({...params,api_key:apiKey}))url.searchParams.set(k,String(v));
    let res;
    try{res=await fetchImpl(url,{signal:AbortSignal.timeout(45000)});}catch{throw new Error("Nie udało się połączyć z dostawcą ofert.");}
    if(!res.ok)throw new Error(res.status===429?"Limit API wykorzystany. Spróbuj później.":"Dostawca ofert zwrócił błąd HTTP "+res.status+".");
    const result=await res.json();
    if(result.error||result.search_metadata?.status==="Error")throw new Error("Dostawca nie zwrócił wyników. Sprawdź limit i ustawienia API.");
    return result;
  }};
}
async function findDeals(input,client,now=new Date()){
  const today=dates.today(now),c=validate(input,today),rows=[],warnings=[],searched=[];
  for(const g of groups(c.origin,c.destination)){
    try{
      const raw=await client.search(flightParams(c,g));
      rows.push(...normalizedFlights(raw,c,g,today)); searched.push(...g);
      if(!(Array.isArray(raw.destinations)||Array.isArray(raw.best_flights)||Array.isArray(raw.other_flights)))warnings.push("Wyszukiwanie nie zwróciło listy kierunków dla "+g.join(", ")+".");
    }catch(e){warnings.push("Lotniska "+g.join(", ")+": "+e.message);}
  }
  const candidates=uniqueCandidates(rows),deals=[];
  const flightOptions=uniqueFlightOptions(rows).map(f=>({...packageDeal(f,[],c),hotelsChecked:false}));
  for(const f of candidates.slice(0,MAX_HOTEL_SEARCHES)){
    let hotels=[];
    try{hotels=normalizeHotels(await client.search(hotelParams(c,f)),c,f);}
    catch(e){warnings.push("Hotele — "+f.city+": "+e.message);}
    deals.push({...packageDeal(f,hotels,c),hotelsChecked:true});
  }
  const ranked=sortDeals(deals);
  const first=ranked[0];
  if(first&&!CATALOG.some(x=>x.airport===first.airport||x.city.toLowerCase()===first.city.toLowerCase())){
    const labels={all:"top tourist attractions",history:"historic landmarks and museums",art:"art museums and galleries",nature:"parks and viewpoints",food:"food markets and local restaurants"};
    try{
      const data=await client.search({engine:"google_maps",type:"search",q:labels[c.interest]+" in "+first.city+", "+first.country,hl:"en",gl:"pl"});
      first.attractions=normalizeAttractions(data,first);
    }catch{warnings.push("Nie udało się pobrać dodatkowych atrakcji; plan będzie zawierał propozycje map.");}
  }
  return {status:searched.length===0?"error":warnings.length?"partial":"ok",generatedAt:now.toISOString(),
    criteria:c,searchedAirports:searched,queries:client.used,warnings,deals:ranked,flightOptions,flightCandidates:flightOptions.length,
    message:searched.length===0?"Nie udało się pobrać ofert.":deals.length?"Znalezione propozycje — sprawdź ostateczne ceny przed rezerwacją.":"Brak ofert spełniających kryteria."};
}
function normalizeAttractions(raw,f){
  const list=Array.isArray(raw.local_results)?raw.local_results:[];
  const seen=new Set();
  return list.flatMap(place=>{
    const title=String(place.title||"").trim().slice(0,120),address=String(place.address||"").slice(0,160);
    if(!title||seen.has(title.toLowerCase()))return [];
    seen.add(title.toLowerCase());
    return [{name:title,description:address||"Miejsce z wyników Google Maps; sprawdź dostępność.",url:map(title+", "+f.city+", "+f.country),verified:false}];
  }).slice(0,24);
}
const topics={all:["centrum miasta i zabytki","lokalne atrakcje i kawiarnie","park lub punkt widokowy"],history:["zabytki i stare miasto","muzeum historyczne","architektura i lokalna historia"],art:["muzea sztuki","galerie sztuki","dzielnica kulturalna"],nature:["parki miejskie","punkty widokowe","ogrody i tereny spacerowe"],food:["targ lokalny","restauracje regionalne","kawiarnie i okolice centrum"]};
function makePlan(deal,interest="all",pace="full"){
  const loc=deal.city+", "+deal.country,days=dates.diff(deal.start,deal.end)+1;
  if(!Number.isInteger(days)||days<2||days>15)throw new Error("Nieprawidłowy termin planu.");
  const city=CATALOG.find(x=>x.airport===deal.airport||x.city.toLowerCase()===deal.city.toLowerCase());
  const plan=city?Travel.itinerary(city,Math.min(days,4),interest,pace):[];
  return Array.from({length:days},(_,i)=>{
    const date=dates.add(deal.start,i);
    const available=i===0||i===days-1?1:pace==="easy"?2:3;
    const curated=plan[i]?.stops.slice(0,available).map(s=>({name:s.name,description:s.description,url:map(s.name+", "+loc),verified:false}));
    const generic=(topics[interest]||topics.all).slice(0,available).map((topic,j)=>({name:topic,description:"Wybierz miejsce na mapie i sprawdź godziny otwarcia.",url:map(topic+" "+loc),verified:false}));
    return {date,note:i===0?"Przylot, transfer i zameldowanie; zwiedzanie tylko jeśli pozwoli na to godzina lotu.":i===days-1?"Wymeldowanie, transfer i zapas czasu na odprawę.":"Elastyczny dzień zwiedzania.",stops:curated?.length?curated:generic};
  });
}
module.exports={AIRPORTS,dates,validate,groups,flightParams,normalizedFlights,normalizeHotels,hotelParams,packageDeal,sortDeals,makeClient,getQuota,requestAllowance,findDeals,makePlan,normalizeAttractions};
