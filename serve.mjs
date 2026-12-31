import {createServer} from "node:http";
import {createReadStream, statSync} from "node:fs";
import {resolve,sep,extname} from "node:path";
const root = resolve("dist");
const types = {".html":"text/html; charset=utf-8",".css":"text/css",".js":"text/javascript",".svg":"image/svg+xml",".woff2":"font/woff2",".png":"image/png",".mp4":"video/mp4",".mp3":"audio/mpeg",".webp":"image/webp",".txt":"text/plain"};
createServer((req, res) => {
  let file, size;
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    file = resolve(root, path==='/' ? 'index.html' : '.'+path);
    if (!file.startsWith(root+sep)) throw Error();
    const info = statSync(file);
    if(!info.isFile()) throw Error();
    size = info.size;
  } catch {res.writeHead(404).end();return}
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');
  const start = range ? +range[1] : 0, end = range?.[2] ? Math.min(+range[2],size-1) : size-1;
  if (start>end) {res.writeHead(416,{'Content-Range':'bytes */'+size}).end();return}
  if (range) res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);
  res.writeHead(range?206:200,{'Accept-Ranges':'bytes','Content-Type': types[extname(file)],'Content-Length':end-start+1});
  if(req.method==='HEAD') res.end();
  else {
    const stream=createReadStream(file,{start,end});
    res.on('close',()=>stream.destroy());
    stream.pipe(res);
  }
}).listen(Number(process.env.PORT||3000), '0.0.0.0');
