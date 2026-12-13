import { cp, mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = path.join(root, 'dist')
const modelFile=path.join(root,'site/models/hand_landmarker.task')
let model
try { model=await readFile(modelFile) }
catch(error){
  if(error.code!=='ENOENT')throw error
  console.log('Fetching the pinned Hand Landmarker task from Google...')
  const response=await fetch('https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',{signal:AbortSignal.timeout(90000)})
  if(!response.ok)throw Error('Hand model download failed: HTTP '+response.status)
  model=Buffer.from(await response.arrayBuffer())
}
const hash = createHash('sha256').update(model).digest('hex')
if (hash !== 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1') {
  throw new Error('The local hand model does not match hand_landmarker/float16/1.')
}
await mkdir(path.dirname(modelFile),{recursive:true})
await writeFile(modelFile,model,{flag:'wx'}).catch(err=>{if(err.code!=='EEXIST')throw err})
const files = [
  ['three/build/three.core.min.js', 'three.core.min.js'],
  ['three/build/three.module.min.js', 'three.module.min.js'],
  ['three/LICENSE', 'licenses/three.txt'],
  ['mediabunny/dist/bundles/mediabunny.min.mjs','mov.mjs'],
  ['mediabunny/LICENSE','licenses/mediabunny.txt'],
  ['@mediapipe/tasks-vision/vision_bundle.mjs', 'vision.mjs'],
  ...['', '_nosimd'].flatMap(tag => ['js','wasm'].map(ext => {
    const file = 'wasm/vision_wasm' + tag + '_internal.' + ext
    return ['@mediapipe/tasks-vision/' + file, file]
  })),
  ['@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2', 'script.woff2'],
  ['@fontsource/great-vibes/LICENSE', 'licenses/great-vibes.txt'],
  ['@fontsource/cormorant-garamond/LICENSE', 'licenses/cormorant-garamond.txt'],
  ['@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff2', 'name.woff2'],
  ['@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff2', 'serif.woff2']
]
await cp(path.join(root,'site'), dist, {recursive:true})
for (const [src,dest] of files) {
  const target = path.join(dist,'vendor',dest)
  await mkdir(path.dirname(target),{recursive:true})
  await copyFile(path.join(root,'node_modules',src),target)
}
const pkg = JSON.parse(await readFile(path.join(root,'package.json'),'utf8'))
await writeFile(path.join(dist,'vendor','versions.json'), JSON.stringify({packages:pkg.dependencies,handModel:hash},null,2))
console.log('NOËL · Built local site in dist, including ' + files.length + ' vendor files and verified hand model.')
