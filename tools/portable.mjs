import { build } from 'esbuild'
import { readFile,writeFile,mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const root=path.dirname(fileURLToPath(new URL('../package.json',import.meta.url)))
const folder=path.join(root,'dist')
const read=(file,as)=>readFile(path.join(folder,file),as)
const src=async file=>read(file,'utf8')
const data=async (file,type)=>'data:'+type+';base64,'+(await read(file)).toString('base64')
const escapeEnd=t=>t.replace(/<\/script/ig,'<\\/script')
async function bundle(worker=false,entry=null) {
  const options={
    absWorkingDir:folder,
    ...(entry ? {stdin:{contents:entry,resolveDir:folder,loader:'js'}} :
      {entryPoints:[worker?'src/hand-worker.js':'src/app.js']}),
    format:'iife',target:'es2022',
    minify:true,bundle:true,write:false,legalComments:'inline',
    plugins:[{
      name:'standalone-resources',
      setup(b){
        b.onLoad({filter:/[\\/]src[\\/]resources\.js$/},async ()=>({
          contents:worker?'export const recognitionFiles=async()=>self.standaloneFiles;':await readFile(path.join(root,'tools/portable-resources.js'),'utf8'),
          resolveDir:path.join(root,'tools'),loader:'js'
        }))
      }
    }]
  }
  const result=await build(options)
  return escapeEnd(result.outputFiles[0].text)
}
async function store(id,file,compress=false){
  const body=await read(file)
  const bytes=compress?gzipSync(body,{level:9}):body
  return '<script type="application/octet-stream" id="embedded-'+id+'">'+bytes.toString('base64')+'</script>'
}
const pictures=await Promise.all(['polar-night','polar-mobile','kitten','cocoa','express'].map(id=>store(id,'assets/'+id+'.png')))
pictures.push(await store('ensemble','assets/ensemble.mp3'))
const models=await Promise.all([
  store('model','models/hand_landmarker.task',true),
  ...['js','wasm'].flatMap(ext=>['','_nosimd'].map(tag=>store(ext+(tag?'-compat':''),'vendor/wasm/vision_wasm'+tag+'_internal.'+ext,true)))
])
let html=await src('index.html')
let css=''
for(const link of html.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)">/g))css+=await src(link[1])+'\n'
for(const font of ['serif','name','script']){
  css=css.replaceAll('./vendor/'+font+'.woff2',await data('vendor/'+font+'.woff2','font/woff2'))
}
css=css.replace("url('./assets/polar-night.png')",'radial-gradient(#235364,#092341)')
const mark=await data('assets/north.svg','image/svg+xml')
const [code,worker]=await Promise.all([bundle(false),bundle(true)])
const embedded=models.join('\n')+'\n<script type="text/plain" id="portable-worker">'+worker+'</script>\n'
html=html.replaceAll('./assets/north.svg',mark)
  .replace(/<link rel="(?:preload|stylesheet)"[^>]*>/g,'')
  .replace('<script type="module" src="./src/app.js"></script>',()=>'<style>'+css+'</style>')
  .replace('</body>',()=>pictures.join('\n')+'\n'+embedded+'<script>'+code+'</script>\n</body>')
const dest=path.join(root,'release')
await mkdir(dest,{recursive:true})
const notices=await Promise.all(['three','great-vibes','cormorant-garamond','apache-2.0','mediabunny','versilian','cc0'].map(async n=>await src('vendor/licenses/'+n+'.txt')))
notices.push('Mediabunny 1.66.5, MPL-2.0. Source: https://www.npmjs.com/package/mediabunny/v/1.66.5')
html=html.replace('</body>',()=>'<template id="licenses">'+notices.join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template>\n</body>')
await writeFile(path.join(dest,'Noel.html'),html)
console.log('Portable HTML:',Buffer.byteLength(html),'bytes. No external asset links are required.')
if(process.argv.includes('--test')){
  const tmp=path.join(root,'tests/tmp')
  await mkdir(tmp,{recursive:true})
  const fixture=await readFile(path.join(root,'tests/stream.html'),'utf8')
  const [head,body]=fixture.split('<script type="module">')
  const entry=body.split('</script>')[0].replaceAll("from '/src/","from './src/")
    .replace('const canvas=', ';(async()=>{const canvas=')+'\n})()'
  const testCode=await bundle(false,entry)
  await writeFile(path.join(tmp,'portable-stream.html'),head+'<base href="../">'+embedded+'<script>'+testCode+'</script>')
  console.log('Embedded worker test page is ready.')
}
