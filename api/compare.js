import {discover,measure,validateInput} from '../lib/comix.js';
const inFlight=new Map();
const maxAge=10*60*1000;
const cache=new Map();
export default async function compare(req,res){
 res.setHeader('Cache-Control','no-store');
 const send=(status,body)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(body));};
 if(req.method!=='GET') return send(405,{error:'Use GET.'});
 const params=new URL(req.url,'http://localhost').searchParams;
 const url=params.get('url'),chapter=params.get('chapter'),action=params.get('action');
 if(!['discover','measure'].includes(action)) return send(400,{error:'Unknown action.'});
 try{validateInput(url,chapter,action==='measure');}
 catch{return send(400,{error:'Enter a valid Comix URL and chapter number.'});}
 try{
  const expanded=params.get('expanded')==='1';
  const key=JSON.stringify([action,url,chapter,expanded]);
  const previous=cache.get(key);
  if(previous && previous.expires>Date.now()) return send(200,previous.data);
  if(inFlight.has(key)) return send(200,await inFlight.get(key));
  if(inFlight.size>=1) return send(429,{error:'A comparison is running. Please retry shortly.'});
  const work=action==='discover'?discover(url,chapter):measure(url,chapter,expanded);
  inFlight.set(key,work);
  let data;
  try{data=await work;}finally{inFlight.delete(key);}
  if((action==='discover'&&data.complete)||(action==='measure'&&data.samples.length&&!data.failures.length)){
   if(cache.size>=40) cache.delete(cache.keys().next().value);
   cache.set(key,{expires:Date.now()+maxAge,data});
  }
  send(200,data);
 }catch(e){console.error(e.message.split('\n')[0]);send(502,{error:'Comix data unavailable. Retry this comparison.'});}
}
