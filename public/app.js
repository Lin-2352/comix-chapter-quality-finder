import {decide} from './ranking.js';
const form=document.querySelector('form'), field=document.querySelector('#url'),chapter=document.querySelector('#chapter');
const status=document.querySelector('#status'),result=document.querySelector('#result');
const params=new URLSearchParams(location.search);
field.value=params.get('url')||'';chapter.value=params.get('chapter')||'';
async function api(action,url,n,expanded=false){
 const search=new URLSearchParams({action,url,chapter:n,expanded:expanded?'1':'0'});
 let response;
 for(let attempt=0;attempt<6;attempt++){
  response=await fetch('/api/compare?'+search);
  if(response.status!==429 || attempt===5) break;
  await new Promise(resolve=>setTimeout(resolve,2000*(attempt+1)));
 }
 const body=await response.json();
 if(!response.ok) throw Error(body.error||'Request failed.');
 return body;
}
function append(parent,tag,text){const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;}
form.onsubmit=async event=>{
 event.preventDefault();
 result.replaceChildren();form.querySelector('button').disabled=true;
 try{
  const n=chapter.value;
  status.textContent='Finding releases…';
  const list=await api('discover',field.value,n);
  const measurements={};
  async function sample(expanded){
   for(const r of list.releases){
    status.textContent=(expanded?'Checking more panels from ':'Reading ')+r.name+'…';
    try{
     const data=await api('measure',r.url,n,expanded);
     if(expanded && measurements[r.id]){measurements[r.id].samples.push(...data.samples);measurements[r.id].failures.push(...data.failures);}
     else measurements[r.id]=data;
    }catch(e){measurements[r.id]??={samples:[],failures:[{reason:e.message}]};}
   }
  }
  await sample(false);
  let decision=decide(list,measurements);
  if(!decision.winner && list.complete && list.releases.length>1){await sample(true);decision=decide(list,measurements);}
  status.textContent=list.title+' · Chapter '+n;
  append(result,'h2',decision.winner?'Recommended release':'Comparison result');
  if(decision.winner) append(result,'a',decision.winner.name+' · Open chapter').href=decision.winner.url;
  append(result,'p',decision.reason);
  if(!decision.winner) for(const r of list.releases.filter(r=>r.official)) {const line=append(result,'p','');append(line,'a','Open '+r.name).href=r.url;}
  if(decision.overall && decision.winner?.id!==decision.overall.id) append(result,'p','Best measured overall: '+decision.overall.name);
  const details=append(result,'details','');append(details,'summary','Comparison evidence');
  for(const r of list.releases){
   const m=measurements[r.id];append(details,'p',r.name+(r.official?' ✓':'')+' · '+m.samples.length+' pages sampled · '+m.failures.length+' retrieval issues');
  }
  for(const c of decision.comparisons){
   const name=id=>list.releases.find(r=>r.id===id).name;
   append(details,'p',name(c.a)+' / '+name(c.b)+' · '+c.evidence.length+' matched regions');
  }
 }catch(e){status.textContent=e.message;}finally{form.querySelector('button').disabled=false;}
};
if(params.get('start')==='1' && form.checkValidity()) form.requestSubmit();
