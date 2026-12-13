// Bundled only in the standalone build. Read bytes from inert script tags,
// instantiate expensive vision assets only on explicit user request.
const urls=new Map()
let ready
function decode(id){
  const node=document.getElementById('embedded-'+id)
  const value=atob(node.textContent.trim())
  node.remove()
  const bytes=new Uint8Array(value.length)
  for(let j=0;j<bytes.length;j++)bytes[j]=value.charCodeAt(j)
  return bytes
}
function objectUrl(bytes,type){
  return URL.createObjectURL(new Blob([bytes],{type}))
}
export function picture(name){
  if(!urls.has(name))urls.set(name,objectUrl(decode(name),'image/png'))
  return urls.get(name)
}
export function ensembleUrl(){
  if(!urls.has('music'))urls.set('music',objectUrl(decode('ensemble'),'audio/mpeg'))
  return urls.get('music')
}
async function expand(id,type){
  const source=new Blob([decode(id)])
  const data=await new Response(source.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return objectUrl(data,type)
}
async function config(){
  const {FilesetResolver}=await import('../dist/vendor/vision.mjs')
  const suffix=await FilesetResolver.isSimdSupported()?'':'-compat'
  const [wasmLoaderPath,wasmBinaryPath,model]=await Promise.all([
    expand('js'+suffix,'application/javascript'),
    expand('wasm'+suffix,'application/wasm'),
    expand('model','application/octet-stream')
  ])
  return {fileset:{wasmLoaderPath,wasmBinaryPath},model}
}
export function recognitionFiles(){
  return ready??=config()
}
let workerUrl
export async function createWorker(){
  if(!workerUrl){
    const resources=await recognitionFiles()
    const start='self.standaloneFiles='+JSON.stringify(resources)+';'
    const content=document.getElementById('portable-worker').textContent
    workerUrl=objectUrl(start+content,'text/javascript')
  }
  return new Worker(workerUrl)
}
