import { FilesetResolver,HandLandmarker } from '../vendor/vision.mjs'
import { recognitionFiles } from './resources.js'

// The same-origin model and WASM runtime are part of the offline build.
export async function loadRecognizer(){
  const {fileset,model}=await recognitionFiles(FilesetResolver)
  return await HandLandmarker.createFromOptions(fileset,{
    baseOptions:{...(model instanceof Uint8Array ? {modelAssetBuffer:model} : {modelAssetPath:model}),delegate:'CPU'},runningMode:'VIDEO',
    numHands:2,minHandDetectionConfidence:.58,minHandPresenceConfidence:.56,minTrackingConfidence:.55
  })
}
