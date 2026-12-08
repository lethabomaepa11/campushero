// Open the packaged desk without installing dependencies or contacting a hosted service.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('./public/', import.meta.url))
const port = Number(process.env.DESK_PORT || 3074)
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain'}
const server = createServer(async (req,res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405,{Allow:'GET, HEAD'}).end(); return }
  try {
    const route = decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname)
    const parts = route.split('/').filter(Boolean)
    if (parts.some(p => p==='..' || p==='.' || /[\\:\x00]/.test(p))) {res.writeHead(400).end();return}
    if (route.endsWith('/')) parts.push('index.html')
    const filename=path.join(root,...parts)
    const rel=path.relative(root,filename)
    if(rel.startsWith('..') || path.isAbsolute(rel)){res.writeHead(404).end();return}
    const f=await stat(filename)
    if(!f.isFile()){res.writeHead(404).end();return}
    res.writeHead(200,{'Content-Type':types[path.extname(filename)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Content-Length':f.size})
    if(req.method==='HEAD'){res.end();return}
    createReadStream(filename).on('error',()=>res.destroy()).pipe(res)
  } catch {res.writeHead(404).end()}
})
server.listen(port,'127.0.0.1',()=>console.log('CampusHero desk: http://127.0.0.1:'+server.address().port))
