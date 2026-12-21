const test=require("node:test");
const assert=require("node:assert/strict");
const A=require("../agent");
const now=new Date("2026-12-21T07:00:00Z");
const base={start:"2027-01-08",end:"2027-01-10",origin:"ALL",adults:1,maxBudget:1500,maxFlight:600,minRating:4};
test("covers all 15 commercial Polish airports in three queries",()=>{
  const g=A.groups("ALL");
  assert.equal(g.length,3);assert.equal(new Set(g.flat()).size,15);assert.equal(g.flat().length,15);
  assert.deepEqual(A.groups("KRK"),[["KRK"]]);
});
test("rejects invalid date order, destination and airport",()=>{
  assert.throws(()=>A.validate({...base,end:"2027-01-07"},"2026-12-21"));
  assert.throws(()=>A.validate({...base,origin:"XXX"},"2026-12-21"));
  assert.throws(()=>A.validate({...base,destination:"Rome"},"2026-12-21"));
});
test("Explore and exact-destination parameters",()=>{
  const c=A.validate(base,"2026-12-21");
  const p=A.flightParams(c,["WAW","WMI"]);
  assert.equal(p.departure_id,"WAW,WMI");assert.equal(p.engine,"google_travel_explore");assert.equal(p.outbound_date,c.start);
  assert.equal(A.flightParams({...c,destination:"FCO"},["WAW"]).engine,"google_flights");
  assert.equal(A.flightParams(A.validate({},"2026-12-21"),["WAW"]).travel_duration,1);
});
const flight={name:"Rome",country:"Italy",destination_airport:{code:"FCO"},start_date:base.start,end_date:base.end,flight_price:180,number_of_stops:0,airline:"Example"};
const hotel={name:"Test Hotel",overall_rating:4.5,total_rate:{extracted_after_taxes_fees:450}};
test("rejects wrong dates and non-direct flight; unknown origin not invented",()=>{
  const c=A.validate(base,"2026-12-21");
  assert.equal(A.normalizedFlights({destinations:[{...flight,end_date:"2027-01-12"}]},c,["WAW"],"2026-12-21").length,0);
  assert.equal(A.normalizedFlights({destinations:[{...flight,number_of_stops:1}]},c,["WAW"],"2026-12-21").length,0);
  assert.equal(A.normalizedFlights({destinations:[flight]},c,["WAW","WMI"],"2026-12-21")[0].origin,null);
});
test("hotel rating and all-stay price; budget with daily expenses",()=>{
  const c=A.validate(base,"2026-12-21");
  const f=A.normalizedFlights({destinations:[flight]},c,["WAW"],"2026-12-21")[0];
  const hotels=A.normalizeHotels({properties:[hotel,{...hotel,overall_rating:3},{...hotel,total_rate:{}}]},c,f);
  assert.equal(hotels.length,1);assert.equal(hotels[0].total,450);
  assert.equal(A.packageDeal(f,hotels,c).estimatedTotal,990);
  assert.equal(A.packageDeal(f,hotels,{...c,adults:2}).estimatedTotal,null);
  assert.equal(A.packageDeal(f,[],c).estimatedTotal,null);
});
test("exact city flight results use actual departure airport and round-trip dates",()=>{
  const c=A.validate({...base,destination:"FCO"},"2026-12-21");
  const raw={best_flights:[{price:210,flights:[{departure_airport:{id:"WAW"},arrival_airport:{id:"FCO",name:"Rome airport"},airline:"Example"}]}]};
  assert.equal(A.normalizedFlights(raw,c,["WAW","WMI"],"2026-12-21")[0].origin,"WAW");
});
test("end-to-end mock search uses no more than 7 calls and deduplicates city dates",async()=>{
  let count=0;const client={get used(){return count;},async search(p){count++;return p.engine==="google_hotels"?{properties:[hotel]}:p.engine==="google_maps"?{local_results:[]}:{destinations:[flight]};}};
  const r=await A.findDeals(base,client,now);
  assert.equal(r.status,"ok");assert.equal(r.searchedAirports.length,15);assert.equal(r.deals.length,1);assert.ok(r.queries<=7);assert.equal(r.deals[0].estimatedTotal,990);
});
test("provider rejection is a real error, not fictional prices",async()=>{
  let count=0;const client={get used(){return count;},async search(){count++;throw Error("Unavailable");}};
  const r=await A.findDeals(base,client,now);
  assert.equal(r.status,"error");assert.equal(r.deals.length,0);assert.equal(r.warnings.length,3);
});
test("daily flexible dates limit and ranking",()=>{
  const c=A.validate({maxNights:2},"2026-12-21");
  assert.equal(A.normalizedFlights({destinations:[{...flight,end_date:"2027-01-15"}]},c,["WAW"],"2026-12-21").length,0);
  assert.equal(A.sortDeals([{flightPrice:10,estimatedTotal:2000,withinBudget:false},{flightPrice:50,estimatedTotal:900,withinBudget:true}])[0].flightPrice,50);
});
test("itinerary covers dates and keeps arrival/departure light",()=>{
  const p=A.makePlan({city:"Rome",country:"Italy",airport:"FCO",start:base.start,end:base.end},"history","full");
  assert.equal(p.length,3);assert.equal(p[0].date,base.start);assert.equal(p.at(-1).date,base.end);
  assert.ok(p[0].stops.length<=1);assert.ok(p.at(-1).stops.length<=1);
});
test("manual searches protect daily quota; no paid quota upgrade initiated",()=>{
  assert.equal(A.requestAllowance({left:250,renewal:"2027-01-21"},true,"2026-12-21"),7);
  assert.equal(A.requestAllowance({left:20,renewal:"2027-01-21"},true,"2027-01-17"),0);
  assert.equal(A.requestAllowance({left:3,renewal:null}),3);
});

test("KRK report retains all flight options and limits hotel lookups",async()=>{
  let count=0,hotelCount=0;const options=[...Array.from({length:6},(_,i)=>({...flight,destination_airport:{code:["FCO","ARN","BLL","OTP","MXP","VIE"][i]},flight_price:100+i*10,name:"Example "+i})),{...flight,flight_price:125,airline:"Other Airline"}];
  const client={get used(){return count;},async search(p){count++;if(p.engine==="google_hotels"){hotelCount++;return {properties:[hotel]};}if(p.engine==="google_maps")return {local_results:[]};return {destinations:options};}};
  const r=await A.findDeals({...base,origin:"KRK"},client,now);
  assert.equal(r.deals.length,3);assert.equal(r.flightOptions.length,7);assert.equal(r.flightOptions[0].flightPrice,100);
  assert.ok(r.flightOptions.every(f=>f.origin==="KRK"&&f.hotelsChecked===false));assert.ok(r.deals.every(f=>f.hotelsChecked===true));
  assert.equal(hotelCount,3);assert.ok(r.queries<=5);assert.deepEqual(r.searchedAirports,["KRK"]);
});
test("explicit mismatched departure airport is not accepted for a Krakow query",()=>{
  assert.equal(A.normalizedFlights({destinations:[{...flight,departure_airport:{code:"WAW"}}]},A.validate({...base,origin:"KRK"},"2026-12-21"),["KRK"],"2026-12-21").length,0);
});
