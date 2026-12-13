import http from 'node:http';
import {readFile} from 'node:fs/promises';
import compare from './api/compare.js';
const types={'/':'text/html','/app.js':'text/javascript','/ranking.js':'text/javascript','/style.css':'text/css'};
http.createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/api/compare') return compare(req,res);
 if(!Object.hasOwn(types,path)){res.writeHead(404).end();return;}
 try{
  const bytes=await readFile(new URL('./public/'+(path==='/'?'index.html':path.slice(1)),import.meta.url));
  res.writeHead(200,{'Content-Type':types[path]+'; charset=utf-8'}).end(bytes);
 }catch{res.writeHead(500).end();}
}).listen(Number(process.env.PORT||8787));
