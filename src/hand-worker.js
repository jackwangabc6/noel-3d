// A classic worker allows the MediaPipe loader to call importScripts(). Dynamic
// import keeps the worker and main-thread fallback on the exact same model.
let recognizer
self.onmessage=async ({data})=>{
  const {command,frame,at}=data
  try {
    if(command==='open'){
      const {loadRecognizer}=await import('./recognizer.js')
      recognizer=await loadRecognizer()
      self.postMessage({kind:'ready'})
    }else if(command==='frame'){
      const {landmarks}=recognizer.detectForVideo(frame,at)
      self.postMessage({kind:'hands',landmarks,at})
    }else if(command==='stop'){
      recognizer?.close()
      self.close()
    }
  }catch(error){ self.postMessage({kind:'failed',message:String(error)}) }
  finally{frame?.close()}
}
