import http from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const mime = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.woff2':'font/woff2', '.webp':'image/webp', '.svg':'image/svg+xml', '.txt':'text/plain'}
const port = Number(process.env.PORT || 8080)
const host = process.env.HOST || '127.0.0.1'
http.createServer(async (req,res)=>{
  let path = req.url.split('?')[0]
  if(path==='/') path='/index.html'
  try {
    if(!/^\/(?:art\/|fonts\/)?[\w-]+\.[a-z0-9]+$/i.test(path) || !mime[extname(path)]) throw Error()
    const file = await readFile(new URL('./public'+path,import.meta.url))
    res.writeHead(200,{'Content-Type':mime[extname(path)],'Cache-Control':'no-cache'})
    res.end(file)
  } catch {
    res.writeHead(404).end('Not found')
  }
}).listen(port,host,()=>console.log('Into Nowhere at http://'+host+':'+port))
