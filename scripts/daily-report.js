"use strict";
const fs=require("node:fs/promises"),path=require("node:path");
const {findDeals,makeClient,getQuota,requestAllowance}=require("../agent.js");
const root=path.join(__dirname,"..");
async function main(){
  try{process.loadEnvFile?.(path.join(root,".env"));}catch(e){if(e.code!=="ENOENT")throw e;}
  const config=JSON.parse(await fs.readFile(path.join(root,"monitor-config.json"),"utf8"));
  const file=path.join(root,"data","daily-deals.json");
  let report;
  if(!process.env.SERPAPI_KEY){
    report={status:"not_configured",generatedAt:null,deals:[],message:"Brak klucza API. Dodaj SERPAPI_KEY do GitHub Secrets."};
  }else{
    try{
      const quota=await getQuota(process.env.SERPAPI_KEY),limit=requestAllowance(quota);
      report=limit>0?await findDeals(config,makeClient(process.env.SERPAPI_KEY,fetch,limit)):
        {status:"error",generatedAt:new Date().toISOString(),deals:[],message:"Bezpłatny limit wyszukiwań wykorzystany. Poczekaj na odnowienie."};
    }catch(e){report={status:"error",generatedAt:new Date().toISOString(),deals:[],message:"Nie udało się sprawdzić limitu dostawcy."};}
  }
  await fs.mkdir(path.dirname(file),{recursive:true});
  await fs.writeFile(file,JSON.stringify(report,null,2)+"\n");
  console.log("Daily report:",report.status,"—",report.deals.length,"deals; API requests:",report.queries||0);
}
main().catch(e=>{console.error("Daily report failed:",e.message);process.exitCode=1;});
