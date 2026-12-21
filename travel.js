/* Pure functions for flight links, itinerary organization and budget arithmetic. */
(function(root){
 const AIRPORTS={WAW:"Warsaw Chopin",WMI:"Warsaw Modlin",KRK:"Kraków",GDN:"Gdańsk",WRO:"Wrocław",KTW:"Katowice",POZ:"Poznań",RZE:"Rzeszów", LUZ:"Lublin", LCJ:"Łódź", BZG:"Bydgoszcz", SZZ:"Szczecin", IEG:"Zielona Góra", SZY:"Olsztyn-Mazury", RDO:"Radom"};
 const CHECKLIST=["Check passport / ID and entry requirements","Compare baggage, fees and transfer costs","Confirm flight and accommodation reservations","Check attraction hours and ticket requirements","Check local transport and accessibility","Review travel insurance options","Download offline maps and important bookings","Pack chargers, medication and essentials"];
 function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
 function dateAfter(days){const d=new Date();d.setDate(d.getDate()+days);return localDate(d)}
 function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const d=new Date(value+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value}
 function validation(f,today=localDate()){
   if(!AIRPORTS[f.origin]||!/^[A-Z]{3}$/.test(f.airport))return "Choose valid airports.";
   if(f.origin===f.airport)return "Choose different departure and destination airports.";
   if(!validDate(f.outbound)||f.outbound<today)return "Choose a departure date today or later.";
   if(f.type==="return"&&(!validDate(f.inbound)||f.inbound<f.outbound))return "Choose a return date on or after departure.";
   if(!Number.isInteger(Number(f.passengers))||Number(f.passengers)<1||Number(f.passengers)>6)return "Choose between 1 and 6 adult travelers.";
   return "";
 }
 const encode=encodeURIComponent;
 function googleSearch(query){return "https://www.google.com/search?q="+encode(query)}
 function flightLinks(f){const query="flights from "+f.origin+" ("+AIRPORTS[f.origin]+") to "+f.airport+" ("+f.destination+") on "+f.outbound+(f.type==="return"?" returning "+f.inbound:" one way")+", "+f.passengers+" adult economy";
   const date=d=>d.replaceAll("-","").slice(2);
   const sky="https://www.skyscanner.net/transport/flights/"+f.origin.toLowerCase()+"/"+f.airport.toLowerCase()+"/"+date(f.outbound)+"/"+(f.type==="return"?date(f.inbound)+"/":"")+"?adultsv2="+encode(String(f.passengers))+"&cabinclass=economy&currency=PLN";
   return {google:googleSearch(query),skyscanner:sky,googleFlights:"https://www.google.com/travel/flights",skyscannerHome:"https://www.skyscanner.net/"};
 }
 function itinerary(city,days,interest,pace){
   const count=Math.max(1,Math.min(4,Number(days)||1)),max=pace==="easy"?2:3;
   const scored=city.areas.map((a,i)=>({...a,index:i,score:interest==="all"?0:a.stops.filter(s=>s.tag===interest).length}));
   const chosen=scored.sort((a,b)=>b.score-a.score||a.index-b.index).slice(0,count);
   return chosen.map((a,i)=>({day:i+1,area:a.area,stops:[...a.stops].sort((a,b)=>Number(b.tag===interest)-Number(a.tag===interest)).slice(0,max)}));
 }
 function mapLink(stop,city){return "https://www.google.com/maps/search/?api=1&query="+encode(stop+", "+city.city+", "+city.country)}
 function cents(n){return Math.round(Number(n)*100)}
 function validMoney(n){return String(n).trim()!==""&&Number.isFinite(Number(n))&&Number(n)>=0&&Number(n)<=1000000}
 function offerTotal(o){return (cents(o.fare)+cents(o.bags)+cents(o.transfer))/100}
 function sortedOffers(offers){return [...offers].sort((a,b)=>offerTotal(a)-offerTotal(b))}
 function budget(b){const group=cents(b.flight)+cents(b.room)*Number(b.nights)+cents(b.daily)*Number(b.people)*Number(b.days)+cents(b.extras);return {total:group/100,perPerson:group/100/Number(b.people),remaining:cents(b.target)>0?(cents(b.target)-group)/100:null}}
 const api={AIRPORTS,CHECKLIST,localDate,dateAfter,validDate,validation,googleSearch,flightLinks,itinerary,mapLink,validMoney,offerTotal,sortedOffers,budget};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.Travel=api;
})(typeof globalThis!=="undefined"?globalThis:window);
