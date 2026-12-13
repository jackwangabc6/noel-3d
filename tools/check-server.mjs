import { strict as assert } from 'node:assert'
import { createHash } from 'node:crypto'
import { readFile,readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const port=Number(process.env.NOEL_PORT||1226)
const base='http://127.0.0.1:'+port
const dir=fileURLToPath(new URL('../dist/',import.meta.url))
const bytes=b=>createHash('sha256').update(b).digest('hex')
const fetchLocal=(name,init={})=>fetch(base+'/'+name,{redirect:'error',signal:AbortSignal.timeout(8000),...init})
const ready=await fetchLocal('noel-ready')
assert.equal(await ready.text(),'aurora-noel')
let count=0
const paths=await readdir(dir,{recursive:true,withFileTypes:true})
for(const entry of paths){
  if(!entry.isFile())continue
  const full=path.join(entry.parentPath,entry.name)
  const name=path.relative(dir,full).split(path.sep).join('/')
  const response=await fetchLocal(name==='index.html'?'':name)
  assert.equal(response.status,200,name)
  assert.equal(bytes(Buffer.from(await response.arrayBuffer())),bytes(await readFile(full)),name)
  assert.equal(response.headers.get('permissions-policy'),'camera=(self), microphone=()')
  if(name.endsWith('.wasm'))assert.match(response.headers.get('content-type'),/application\/wasm/)
  if(name.endsWith('.mjs')||name.endsWith('.js'))assert.match(response.headers.get('content-type'),/javascript/)
  count++
}
assert.equal((await fetchLocal('tests/bench.html')).status,404)
assert.equal((await fetchLocal('package.json')).status,404)
assert.equal((await fetchLocal('',{method:'POST'})).status,405)
console.log('PASS · '+base+' · '+count+' files match local SHA-256 · test files excluded · media uploads disabled')
