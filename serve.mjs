import { createServer } from 'node:http'
import { createReadStream, existsSync } from 'node:fs'
import { stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { spawn } from 'node:child_process'

const dir = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(dir,'dist')
const port = Number(process.env.NOEL_PORT || 1226)
const open = process.argv.includes('--open')
const dev = process.argv.includes('--dev')
const url = 'http://127.0.0.1:' + port
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png',
  '.svg':'image/svg+xml','.woff2':'font/woff2','.wasm':'application/wasm','.task':'application/octet-stream',
  '.txt':'text/plain;charset=utf-8','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg',
  '.wav':'audio/wav','.mp3':'audio/mpeg'}
if (!existsSync(path.join(dist,'vendor','versions.json'))) {
  if (existsSync(path.join(dir,'node_modules/three'))) await import('./tools/build.mjs')
  else throw new Error('Run npm ci --ignore-scripts and npm run build in the project directory first.')
}

function openLocal() {
  if (!open) return
  const cmd = process.platform==='win32' ? 'explorer.exe' : process.platform==='darwin' ? 'open' : 'xdg-open'
  const child = spawn(cmd,[url+'/'],{windowsHide:true,detached:true,stdio:'ignore'})
  child.on('error',()=>console.log('Open ' + url + ' in your browser.'))
  child.unref()
}

const server=createServer(async (req,res)=>{
  try {
    if (!['127.0.0.1:'+port, 'localhost:'+port].includes(req.headers.host)) return res.writeHead(403).end()
    if (!['GET','HEAD'].includes(req.method)) return res.writeHead(405).end()
    const requested = decodeURIComponent(new URL(req.url,url).pathname)
    const key = requested==='/' ? 'index.html' : requested.slice(1)
    if (!key || key.split('/').some(p=>!p||p.startsWith('.'))||/[\\:\0]/.test(key)) return res.writeHead(400).end()
    if (key==='noel-ready') return res.writeHead(200,{'content-type':'text/plain'}).end('aurora-noel')
    const root = dev && key.startsWith('tests/') ? dir
      : dev && !key.startsWith('vendor/') ? path.join(dir,'site') : dist
    const target = path.resolve(root,key)
    if (!target.startsWith(root+path.sep) || !types[path.extname(key)]) return res.writeHead(404).end()
    const info = await stat(target)
    if (!info.isFile()) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type':types[path.extname(key)], 'Content-Length':info.size,
      'Cache-Control':dev ? 'no-store':'no-cache', 'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(self), microphone=()' })
    if (req.method==='HEAD') return res.end()
    await pipeline(createReadStream(target),res)
  } catch {
    if (!res.headersSent) res.writeHead(404).end()
    else res.destroy()
  }
})
server.on('error', async err=>{
  if (err.code==='EADDRINUSE') {
    try {
      const r=await fetch(url+'/noel-ready',{signal:AbortSignal.timeout(1000),redirect:'error'})
      if (r.ok && await r.text()==='aurora-noel') {
        console.log('NOËL is already available at '+url)
        openLocal()
        return
      }
    } catch {}
  }
  console.error('Cannot start NOËL at '+url+'. '+err.message)
  process.exitCode=1
})
server.listen(port,'127.0.0.1',()=>{console.log('NOËL · '+url+' · Ctrl+C to stop');openLocal()})
