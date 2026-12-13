function median(values){
 const sorted=values.slice().sort((a,b)=>a-b);
 const mid=Math.floor(sorted.length/2);
 return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
}
function distance(a,b){
 let sum=0;
 for(let i=0;i<a.length;i++) sum+=(a[i]-b[i])**2;
 return sum/a.length;
}
// Require distinct artwork and reciprocal matches so repeating patterns do not dominate.
function pair(left,right){
 const regions=[...new Set(left.samples.map(p=>p.region))];
 const evidence=[];
 for(const region of regions){
  const tiles=samples=>samples.filter(p=>p.region===region).flatMap(p=>p.tiles.map(t=>({...t,page:p.page,width:p.width})));
  const a=tiles(left.samples),b=tiles(right.samples);
  const bestA=new Map(),bestB=new Map();
  for(const x of a) for(const y of b){
   const d=distance(x.key,y.key);
   if(d>55) continue;
   if(!bestA.has(x)||d<bestA.get(x).d) bestA.set(x,{tile:y,d});
   if(!bestB.has(y)||d<bestB.get(y).d) bestB.set(y,{tile:x,d});
  }
  const matches=[];
  for(const [x,{tile:y,d}] of bestA){
   if(bestB.get(y)?.tile!==x || x.detail<=0 || y.detail<=0) continue;
   if(matches.some(m=>m.a===x.page && Math.abs(m.yA-x.y)<x.width/8)) continue;
   matches.push({a:x.page,yA:x.y,b:y.page,yB:y.y,distance:d,ratio:x.detail/y.detail,gridA:x.blockRatio??1,gridB:y.blockRatio??1});
  }
  if(matches.length>=3) evidence.push({region,matches,ratio:median(matches.map(m=>m.ratio)),gridA:median(matches.map(m=>m.gridA)),gridB:median(matches.map(m=>m.gridB))});
 }
 const ratios=evidence.map(item=>item.ratio);
 const cleaner=(a,b)=>evidence.every(e=>e[a]<=Math.max(1.25,e[b]*1.12));
 const gridDamage=(a,b)=>evidence.every(e=>e[b]>Math.max(1.6,e[a]*1.4));
 let direction=0;
 if(ratios.length>=3){
   if(cleaner('gridA','gridB') && (ratios.every(x=>x>1.12)||gridDamage('gridA','gridB'))) direction=1;
   else if(cleaner('gridB','gridA') && (ratios.every(x=>x<1/1.12)||gridDamage('gridB','gridA'))) direction=-1;
 }
 return {direction,evidence};
}
export function decide(list,measurements){
 const comparisons=[];
 const officials=list.releases.filter(r=>r.official);
 const eligible=officials.length?officials:list.releases;
 for(const [index,a] of list.releases.entries()){
  for(const b of list.releases.slice(index+1)){
   const left=measurements[a.id],right=measurements[b.id];
   if(!left?.samples.length || !right?.samples.length) continue;
   comparisons.push({a:a.id,b:b.id,...pair(left,right)});
  }
 }
 const identical=(a,b)=>{
   const x=measurements[a.id],y=measurements[b.id];
   if(!x || !y || x.pageCount!==y.pageCount || !x.pageCount) return false;
   const hashes=new Map(x.samples.map(p=>[p.page,p]));
   const compared=new Map(y.samples.map(p=>[p.page,p]));
   if(hashes.size!==x.pageCount || compared.size!==y.pageCount) return false;
   for(const [page,p] of hashes){
     const q=compared.get(page);
     if(!q || !p.pixelHash || p.pixelHash!==q.pixelHash || p.width!==q.width || p.height!==q.height) return false;
   }
   return true;
 };
 const leads=(r,s)=>comparisons.some(c=>(c.a===r.id&&c.b===s.id&&c.direction===1)||(c.b===r.id&&c.a===s.id&&c.direction===-1));
 const leader=pool=>pool.slice().sort((a,b)=>a.id.localeCompare(b.id)).find(r=>pool.every(s=>r.id===s.id||identical(r,s)||leads(r,s)));
 const usable=r=>!!measurements[r.id]?.samples.length;
 const discoveryOK=list.complete && list.releases.every(r=>typeof r.official==='boolean');
 const eligibleReady=eligible.every(usable);
 const winner=discoveryOK && (eligibleReady || officials.length===1)?leader(eligible):undefined;
 const overall=discoveryOK && list.releases.every(usable)?leader(list.releases):undefined;
 let reason='No clear winner across matched artwork.';
 if(!discoveryOK || !eligibleReady) reason='Comparison incomplete.';
 if(winner && officials.length===1) reason='Only official release. Selected by your official-provider preference.';
 else if(winner && eligible.some(r=>r.id!==winner.id && identical(r,winner))) reason='Identical decoded artwork across the full chapter. Selected by stable release ID.';
 else if(winner && eligible.length===1) reason='Only available release.';
 else if(winner) reason='Consistent detail or compression advantage on matched artwork among eligible releases.';
 return {winner:winner||null,overall:overall||null,reason,comparisons};
}
