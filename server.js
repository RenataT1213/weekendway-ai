"use strict";
const http=require("node:http"),fs=require("node:fs/promises"),path=require("node:path");
const {findDeals,makeClient,makePlan,validate,getQuota,requestAllowance,groups}=require("./agent.js");
try{process.loadEnvFile?.(".env");}catch(e){if(e.code!=="ENOENT")throw e;}
const ROOT=__dirname, MIME={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8"};
const PUBLIC=new Set(["index.html","styles.css","app.js","agent-ui.js","travel.js","destinations.js","data/daily-deals.json"]);
const cache=new Map();
let busy=false,day="",requests=0;
const json=(res,status,value)=>{res.writeHead(status,{"Content-Type":MIME[".json"],"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});res.end(JSON.stringify(value));};
async function body(req){let s="";for await(const chunk of req){s+=chunk;if(s.length>16000)throw new Error("Za duże zapytanie.");}return JSON.parse(s);}
const server=http.createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://localhost");
    if(req.method==="GET"&&url.pathname==="/api/status")return json(res,200,{available:Boolean(process.env.SERPAPI_KEY),mode:"private-server"});
    if(req.method==="POST"&&url.pathname==="/api/search"){
      // Accept only same-origin JSON browser requests. Keep Codespaces port private.
      if(!String(req.headers["content-type"]).startsWith("application/json")||(req.headers["sec-fetch-site"]&&!["same-origin","none"].includes(req.headers["sec-fetch-site"])))return json(res,403,{error:"Niedozwolone zapytanie."});
      if(!process.env.SERPAPI_KEY)return json(res,503,{error:"Brak konfiguracji SERPAPI_KEY."});
      let c;try{c=validate(await body(req));}catch(e){return json(res,400,{error:e.message});}
      const token=JSON.stringify(c),cached=cache.get(token);
      if(cached&&Date.now()-cached.time<3600000)return json(res,200,cached.data);
      const today=new Date().toISOString().slice(0,10);
      if(day!==today){day=today;requests=0;cache.clear();}
      if(busy)return json(res,429,{error:"Trwa wyszukiwanie. Poczekaj chwilę."});
      if(requests>=2)return json(res,429,{error:"Dzienny limit ręcznych zapytań tego serwera (2) wykorzystany. Użyj raportu dziennego lub odśwież później."});
      busy=true;requests++;
      try{
        let quota;try{quota=await getQuota(process.env.SERPAPI_KEY);}catch(e){return json(res,503,{error:e.message});}
        const allowance=requestAllowance(quota,true);
        if(allowance<groups(c.origin,c.destination).length+1)return json(res,429,{error:"Pozostałe kredyty API są zarezerwowane na codzienny monitoring. Zawęź kryteria lub poczekaj na odnowienie limitu."});
        const data=await findDeals(c,makeClient(process.env.SERPAPI_KEY,fetch,allowance));
        cache.set(token,{time:Date.now(),data});return json(res,200,data);
      }
      finally{busy=false;}
    }
    if(req.method==="POST"&&url.pathname==="/api/plan"){
      if(!String(req.headers["content-type"]).startsWith("application/json")||(req.headers["sec-fetch-site"]&&!["same-origin","none"].includes(req.headers["sec-fetch-site"])))return json(res,403,{error:"Niedozwolone zapytanie."});
      const {deal,interest,pace}=await body(req);
      return json(res,200,{days:makePlan(deal,interest,pace)});
    }
    if(req.method!=="GET"&&req.method!=="HEAD")return json(res,405,{error:"Method not allowed"});
    const name=url.pathname==="/"?"index.html":url.pathname.slice(1);
    if(!PUBLIC.has(name))return json(res,404,{error:"Not found"});
    const content=await fs.readFile(path.join(ROOT,name));
    res.writeHead(200,{"Content-Type":MIME[path.extname(name)],"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"});
    res.end(req.method==="HEAD"?undefined:content);
  }catch{if(!res.headersSent)json(res,500,{error:"Nie udało się wykonać operacji."});else res.end();}
});
server.listen(Number(process.env.PORT)||3000,"0.0.0.0",()=>console.log("WeekendWay: http://localhost:"+(process.env.PORT||3000)+" — keep the forwarded port private."));
