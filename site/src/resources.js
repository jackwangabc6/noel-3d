export function picture(name){
  return new URL('../assets/'+name+'.png',import.meta.url).href
}
export function ensembleUrl(){
  return new URL('../assets/ensemble.mp3',import.meta.url).href
}
// Pages uses Google's official model host. Local builds keep the model offline.
const publicModel = false
async function handModel(){
  if(!publicModel)return new URL('../models/hand_landmarker.task',import.meta.url).href
  const response=await fetch('https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',{
    credentials:'omit',referrerPolicy:'no-referrer',
    integrity:'sha256-+8KjAIDDxVcJO13fwzRpgTLrNBBEzO4yLM+LzzYHzeE='
  })
  if(!response.ok)throw Error('Hand model unavailable')
  return new Uint8Array(await response.arrayBuffer())
}
export async function recognitionFiles(resolver){
  const wasm=new URL('../vendor/wasm',import.meta.url).href
  return { fileset:await resolver.forVisionTasks(wasm),
    model:await handModel() }
}
export async function createWorker(){
  return new Worker(new URL('./hand-worker.js',import.meta.url))
}
