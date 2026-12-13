import { cp, mkdir, readFile, writeFile, readdir } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../',import.meta.url))
const out = resolve(root,'pages')
await mkdir(out,{recursive:true})
for(const entry of await readdir(join(root,'dist'))){
  if(entry==='models')continue
  await cp(join(root,'dist',entry),join(out,entry),{recursive:true})
}
for(const name of ['LICENSE','THIRD_PARTY.md','docs/noel.jpg']){
  await cp(join(root,name),join(out,name.split('/').pop()))
}
await writeFile(join(out,'.nojekyll'),'')
const res = join(out,'src/resources.js')
const code = await readFile(res,'utf8')
assert(code.includes('const publicModel = false'))
await writeFile(res,code.replace('const publicModel = false','const publicModel = true'))
const index = join(out,'index.html')
const html = await readFile(index,'utf8')
const base = new URL(process.env.NOEL_URL || 'https://jackwangabc6.github.io/noel-3d/')
assert.equal(base.protocol,'https:')
const image = new URL('noel.jpg',base).href
await writeFile(index,html.replace('<title>',`<meta property="og:title" content="A Christmas wish for you ✨">
  <meta property="og:description" content="Light up the tree, hang your favorite memories, and send a little Christmas magic to a friend.">
  <meta property="og:type" content="website">
  <meta property="og:image" content="${image}">
  <meta property="og:image:alt" content="A silver Christmas tree beneath the northern lights">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
  <title>`))
const hands = join(out,'src/hands.js')
await writeFile(hands,(await readFile(hands,'utf8')).replace('Tracking runs on your device.', 'The hand model loads from Google. Tracking runs on your device.'))
assert(!(await readdir(out,{recursive:true})).some(f=>f.endsWith('.task')))
console.log('Pages build ready in pages/. Model weights excluded.')
