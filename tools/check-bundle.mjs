import { readFile,readdir } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { strict as assert } from 'node:assert'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root=fileURLToPath(new URL('../',import.meta.url))
const read=(name,encoding)=>readFile(path.join(root,name),encoding)
const hash=x=>createHash('sha256').update(x).digest('hex')
const html=await read('release/Noel.html','utf8')
const source=await readdir(path.join(root,'site'),{recursive:true,withFileTypes:true})
for(const e of source.filter(e=>e.isFile())){
 const name=path.relative(path.join(root,'site'),path.join(e.parentPath,e.name))
 assert.equal(hash(await read('site/'+name)),hash(await read('dist/'+name)),name)
}
const expected={
  'model':'models/hand_landmarker.task',
  'js':'vendor/wasm/vision_wasm_internal.js',
  'js-compat':'vendor/wasm/vision_wasm_nosimd_internal.js',
  'wasm':'vendor/wasm/vision_wasm_internal.wasm',
  'wasm-compat':'vendor/wasm/vision_wasm_nosimd_internal.wasm',
  'ensemble':'assets/ensemble.mp3',
  ...Object.fromEntries(['polar-night','polar-mobile','kitten','express','cocoa'].map(n=>[n,'assets/'+n+'.png']))
}
const found=new Set()
for(const m of html.matchAll(/id="embedded-([^"]+)">([a-z0-9+/=]+)<\/script>/ig)){
 const id=m[1],name=expected[id]
 assert.ok(name&&!found.has(id),id)
 found.add(id)
 const data=Buffer.from(m[2],'base64')
 const raw=name.startsWith('assets/')?data:gunzipSync(data)
 assert.equal(hash(raw),hash(await read('dist/'+name)),name)
}
assert.deepEqual([...found].sort(),Object.keys(expected).sort())
assert.equal(hash(await read('dist/assets/polar-night.png')),'ec4ef34a2ee02fb3aa6d4cfc8093d256105b8bb6ab6c6dbddcd0f0fb20a693e6')
assert.equal(hash(await read('dist/assets/polar-mobile.png')),'652d5edc92e79b736d90f8ad57dbcb6264457d03e0eb2ee917a22eca4aeee454')
assert.equal(hash(await read('dist/assets/ensemble.mp3')),'50372ec99bb2e57b09c8ab3db4a37d15f65e8984d965fedf5325223a9f375584')
assert.equal(hash(await read('dist/models/hand_landmarker.task')),'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1')
for(const font of ['name','script','serif'])assert.ok(html.includes((await read('dist/vendor/'+font+'.woff2')).toString('base64')))
for(const path of ['<script type="module"','<script src="./','<link rel="stylesheet"','src="./assets','url(\'./assets','href="./vendor'])assert.ok(!html.includes(path),path)
assert.ok(html.includes('id="portable-worker"') && html.includes('id="licenses"'))
const licenses=await readdir(path.join(root,'dist/vendor/licenses'))
for(const name of ['three','great-vibes','cormorant-garamond','apache-2.0','mediabunny','cc0','versilian']){
 assert.ok(licenses.includes(name+'.txt'),name)
}
console.log('PASS · site and dist identical, '+found.size+' embedded assets, 3 local fonts, worker, 7 license/credit documents')
console.log('Noel.html SHA-256 '+hash(html))
