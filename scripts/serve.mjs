import { createServer } from 'node:http';
import { stat,readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../',import.meta.url));
const port=Number(process.env.PORT || 4173);
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.jpg':'image/jpeg','.ttf':'font/ttf','.mp4':'video/mp4','.txt':'text/plain; charset=utf-8'};
createServer(async(req,res)=>{
  try{
    let requested=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    // Also preview the GitHub Pages repository subpath locally.
    if(requested.startsWith('/paper-knights-lp/'))requested=requested.slice('/paper-knights-lp'.length);
    if(requested==='/')requested='/index.html';
    // GitHub Pages also serves /terms as terms.html.
    if(!path.extname(requested))requested+='.html';
    const absolute=path.resolve(root,'.'+requested);
    if(!absolute.startsWith(root) || requested.includes('/.git') || requested.includes('/node_modules')){res.writeHead(403);res.end();return;}
    const info=await stat(absolute);if(!info.isFile())throw new Error('Not a file');
    const buffer=await readFile(absolute);
    const headers={'Content-Type':types[path.extname(absolute)] || 'application/octet-stream','Cache-Control':'no-cache','Accept-Ranges':'bytes'};
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    if(range){const start=Number(range[1]);const end=Math.min(range[2]?Number(range[2]):buffer.length-1,buffer.length-1);if(start>end){res.writeHead(416);res.end();return;}res.writeHead(206,{...headers,'Content-Length':end-start+1,'Content-Range':`bytes ${start}-${end}/${buffer.length}`});res.end(buffer.subarray(start,end+1));return;}
    res.writeHead(200,{...headers,'Content-Length':buffer.length});res.end(buffer);
  }catch{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Paper Knights preview: http://127.0.0.1:${port}/`));
