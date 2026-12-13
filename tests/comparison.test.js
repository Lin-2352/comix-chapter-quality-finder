import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {describePage} from '../lib/images.js';
import {compareQuality, decide} from '../public/ranking.js';
import {validateInput} from '../lib/comix.js';

function list(flags){
 return {complete:true,qualityModelCalibrated:true,releases:flags.map((official,i)=>({official,id:String(i),name:'Scan '+i}))};
}
function measure(ratio,hash=''){
 return {pageCount:3,failures:[],samples:[1,2,3].map(page=>({page,width:512,height:512,region:page/4,pixelHash:hash,sourceHash:hash,
 tiles:Array.from({length:5},(_,i)=>({y:i*70,key:Array.from({length:32},(_,n)=>(n+i*7)%32),detail:ratio}))}))};
}
test('recommendation respects official preference and keeps overall evidence',()=>{
 const data={0:measure(1),1:measure(2),2:measure(3)};
 for(const [flags,id] of [[[false,false,false],'2'],[[true,false,false],'0'],[[true,true,false],'1']]){
  const releases=list(flags);
  for(const ordered of [releases.releases,releases.releases.toReversed()]){
   const result=decide({...releases,releases:ordered},data);
   assert.equal(result.winner.id,id);assert.equal(result.overall.id,'2');
  }
 }
});
test('incomplete data, unknown badges, close results and exact pixel ties',()=>{
 assert.equal(decide(list([true,true]),{0:measure(1)}).winner,null);
 const unknown=decide(list([null,true]),{0:measure(1),1:measure(2)});
 assert.equal(unknown.winner,null);assert.equal(unknown.reason,'official-label-unknown');
 const onlyUnofficial=decide(list([false]),{});
 assert.equal(onlyUnofficial.status,'single-candidate');assert.equal(onlyUnofficial.winner.id,'0');
 assert.equal(decide(list([true,true]),{0:measure(1),1:measure(1.01)}).winner,null);
 assert.equal(decide(list([true,true]),{0:measure(1,'same'),1:measure(1,'same')}).status,'similar-sampled-quality');
 assert.equal(decide(list([true,false]),{}).winner.id,'0');
});
test('duplicate region samples cannot inflate matched coverage and exact ties retain both choices',()=>{
 const template=measure(1).samples[0];
 const duplicated={samples:[0,1,2].map(()=>({...template,region:.5}))};
 const oneRegion={samples:[{...measure(2).samples[0],region:.5}]};
 const comparison=compareQuality(duplicated,oneRegion);
 assert.equal(comparison.status,'insufficient-match');assert.equal(comparison.matchedRegions,1);
 const releases=[{id:'2',official:true,name:'Two'},{id:'10',official:true,name:'Ten'}];
 const measurements={'2':measure(1,'same'),'10':measure(1,'same')};
 for(const ordered of [releases,releases.toReversed()]){
  const result=decide({complete:true,qualityModelCalibrated:true,releases:ordered},measurements);
  assert.deepEqual(result.choices.map(release=>release.id).sort(),['10','2']);
 }
});
test('a failed sampled page blocks pairwise quality conclusions',()=>{
 const complete=measure(1);
 const failed={...measure(2),failures:[{page:4,reason:'HTTP 403'}]};
 const result=compareQuality(complete,failed);
 assert.equal(result.status,'insufficient-match');
 assert.equal(result.reason,'measurement-incomplete');
});
test('live results stay recommendation-free until quality thresholds are calibrated',()=>{
 const releases=list([false,false]).releases;
 const result=decide({complete:true,qualityModelCalibrated:false,releases},{0:measure(1),1:measure(2)});
 assert.equal(result.status,'uncalibrated');assert.equal(result.winner,null);assert.equal(result.overall,null);
});
test('only supported Comix inputs',()=>{
 for(const u of ['http://127.0.0.1','https://comix.li.evil.test/title/a-b','https://user@comix.li/title/a-b']) assert.throws(()=>validateInput(u,'33'));
});
function artwork(seed){
 const points=Array.from({length:90},(_,i)=>{const x=(i*43+seed*7)%380,y=(i*67+seed*13)%720;return '<path d="M'+x+' '+y+'q9 16 39 12" stroke="#31384b" stroke-width="'+(1+i%6)+'" fill="none"/>';}).join('');
 return Buffer.from('<svg width="400" height="760" xmlns="http://www.w3.org/2000/svg"><rect width="400" height="760" fill="#e8e2dc"/>'+points+'</svg>');
}
test('known blur evaluated on two independently generated drawings',async()=>{
 for(const seed of [1,13]){
  const raw=await sharp(artwork(seed)).png().toBuffer();
  const blurred=await sharp(raw).blur(2.5).png().toBuffer();
  const sample=async bytes=>{const p=await describePage(bytes,1,.1);return {pageCount:4,samples:[.1,.5,.9].map((region,i)=>({...p,page:i+1,region}))};};
  const result=decide(list([false,false]),{0:await sample(raw),1:await sample(blurred)});
  assert.equal(result.winner?.id,'0');
 }
});
test('JPEG grid damage and simple upscaling do not gain a quality win',async()=>{
 const png=await sharp(artwork(37)).png().toBuffer();
 const tiny=await sharp(png).resize(100).png().toBuffer();
 const variants=[await sharp(png).jpeg({quality:7}).toBuffer(),await sharp(tiny).resize(800).png().toBuffer()];
 const clean=await describePage(png,1,.1);
 const asMeasurement=p=>({pageCount:4,samples:[.1,.5,.9].map((region,i)=>({...p,page:i+1,region}))});
 for(const bytes of variants){
  const degraded=await describePage(bytes,1,.1);
  const result=decide(list([false,false]),{0:asMeasurement(clean),1:asMeasurement(degraded)});
  assert.notEqual(result.winner?.id,'1');
 }
});
test('sharpened upscale cannot outrank its source',async()=>{
 const clean=await sharp(artwork(5)).png().toBuffer();
 const small=await sharp(clean).resize(130).png().toBuffer();
 const enlarged=await sharp(small).resize(800).sharpen({sigma:2,m1:2,m2:4}).png().toBuffer();
 const describe=async bytes=>{const p=await describePage(bytes,1,.5);return {pageCount:5,samples:[.15,.55,.85].map((region,i)=>({...p,region,page:i+1}))};};
 const result=decide(list([false,false]),{0:await describe(clean),1:await describe(enlarged)});
 assert.notEqual(result.winner?.id,'1');
});
test('different page splits and inserted credits preserve matched artwork',async()=>{
 const bytes=await sharp(artwork(94)).png().toBuffer();
 const left=[],right=[];
 for(const [region,start] of [[.1,0],[.5,200],[.9,400]]){
   const cut=async(top,height)=>sharp(bytes).extract({left:0,top,width:400,height}).png().toBuffer();
   left.push(await describePage(await cut(start,300),left.length+1,region));
   right.push(await describePage(await cut(start+25,250),right.length+2,region));
 }
 const result=decide(list([false,false]),{0:{pageCount:4,samples:left},1:{pageCount:5,samples:right}});
 assert.equal(result.comparisons[0].evidence.length,3);
 assert.equal(result.winner,null);
});
test('repeated regions on both sides cannot create a false tie', () => {
 const repeated = measure(1,'same');
 for (const sample of repeated.samples) sample.region = 0.5;
 assert.equal(compareQuality(repeated,repeated).status,'insufficient-match');
});
test('unmatched samples cannot establish identical artwork', () => {
 const first = measure(1,'same');
 const second = measure(1,'same');
 second.samples.push({...second.samples[0],page:4,region:0.98,sourceHash:'different'});
 assert.notEqual(compareQuality(first,second).status,'identical-artwork');
});
test('uncalibrated comparisons cannot name an overall winner alongside a policy selection', () => {
 const data = {...list([true,false]),qualityModelCalibrated:false};
 const result = decide(data,{0:measure(1),1:measure(2)});
 assert.equal(result.overall,null);
});
test('even-sized comparisons are symmetric when providers swap sides', () => {
 const a=measure(1), b=measure(1);
 for(const sample of a.samples) {
   sample.tiles.pop();
   sample.tiles.forEach((tile,i)=>tile.detail=i<2 ? 0.5 : 2);
 }
 for(const sample of b.samples) sample.tiles.pop();
 const forward=compareQuality(a,b), reverse=compareQuality(b,a);
 assert.equal(forward.status,'no-clear-difference');
 assert.ok(Math.abs(forward.detailDelta + reverse.detailDelta)<1e-10);
});

function artKey(id){return Array.from({length:32},(_,n)=>(Math.imul(id*977+n*131+7,2654435761)>>>24)%50-25);}
function release(arts,regions,detail,pageCount){
 return {pageCount,failures:[],samples:arts.map((art,i)=>({page:i+1,width:512,height:512,region:regions[i],sourceHash:'h'+art+'-'+detail,
  tiles:Array.from({length:4},(_,t)=>({key:artKey(art*10+t),detail,rect:{x:0,y:t*64,width:512,height:64}}))}))};
}
test('artwork is paired by content when inserted credits shift positions',()=>{
 const arts=[1,2,3,4,5];
 const left=release(arts,[.1,.3,.5,.7,.9],1,5);
 const right=release([99,...arts],[.05,.2,.4,.6,.78,.95],2,6);
 const result=compareQuality(left,right);
 assert.equal(result.matchedRegions,5);
 assert.equal(result.status,'right-higher-measured-detail');
 assert.equal(compareQuality(right,left).status,'left-higher-measured-detail');
});
test('unrelated artwork at identical positions produces no evidence',()=>{
 const left=release([1,2,3,4,5],[.1,.3,.5,.7,.9],1,5);
 const right=release([11,12,13,14,15],[.1,.3,.5,.7,.9],3,5);
 const result=compareQuality(left,right);
 assert.equal(result.matchedRegions,0);assert.equal(result.status,'insufficient-match');
});
test('a neighbouring page at the same position is not paired when its content differs',()=>{
 const left=release([1,2,3,4,5],[.1,.3,.5,.7,.9],1,5);
 const right=release([2,3,4,5,6],[.1,.3,.5,.7,.9],3,5);
 const result=compareQuality(left,right);
 assert.equal(result.matchedRegions,4);
 assert.ok(result.evidence.every(item=>item.detailDelta<0));
});

test('swapping providers never reverses a verdict when alignments tie',()=>{
 const mk=(arts,regions,details)=>({pageCount:5,failures:[],samples:arts.map((art,i)=>({page:i+1,width:512,height:512,region:regions[i],sourceHash:'s'+art,
  tiles:Array.from({length:4},(_,t)=>({key:artKey(art*10+t),detail:details[i],rect:{x:0,y:t*64,width:512,height:64}}))}))});
 const L=mk([1,7,8,5,6],[.1,.3,.4,.6,.7],[1,1,1,1,1]);
 const R=mk([1,8,7,6,5],[.1,.3,.4,.6,.7],[1,2,.5,2,.5]);
 const forward=compareQuality(L,R),reverse=compareQuality(R,L);
 assert.ok(forward.status!=='left-higher-measured-detail'||reverse.status!=='left-higher-measured-detail');
 assert.equal(forward.matchedRegions,reverse.matchedRegions);
});
