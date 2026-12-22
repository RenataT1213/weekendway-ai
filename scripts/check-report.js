"use strict";
const fs=require('node:fs');
function warsawDay(value){
  const date=new Date(value);
  return Number.isNaN(date.getTime())?null:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Warsaw',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
function isFresh(report,now=new Date()){
  if(!report?.generatedAt||warsawDay(report.generatedAt)!==warsawDay(now))return false;
  return report.status==='ok'||(report.status==='partial'&&Array.isArray(report.deals)&&report.deals.length>0);
}
async function shouldRefresh(event,repository,fetcher=fetch,now=new Date()){
  if(event!=='schedule')return true;
  const localTime=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Warsaw',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now);
  if(localTime<'08:17')return false;
  const [owner,repo]=String(repository||'').split('/');
  if(!owner||!repo)return true;
  try{
    const url=`https://${owner.toLowerCase()}.github.io/${encodeURIComponent(repo)}/data/daily-deals.json?t=${now.getTime()}`;
    const response=await fetcher(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)return true;
    return !isFresh(await response.json(),now);
  }catch{return true;}
}
if(require.main===module)shouldRefresh(process.env.GITHUB_EVENT_NAME,process.env.GITHUB_REPOSITORY).then(refresh=>{
  fs.appendFileSync(process.env.GITHUB_OUTPUT,`refresh=${refresh}\n`);
  console.log(refresh?'Fresh report needed.':'No refresh needed yet; skip API and deployment.');
}).catch(()=>{process.exitCode=1;});
module.exports={isFresh,shouldRefresh};
