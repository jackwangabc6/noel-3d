import { loadRecognizer } from './recognizer.js'
import { createWorker } from './resources.js'

// Keep at most one bitmap and one inference in flight. A slow device discards
// intervening frames rather than letting stale gestures queue up.
export class VideoReader {
  constructor(onHands,onError,onFrame){
    this.onFrame=onFrame
    this.onHands=onHands
    this.onError=onError
    this.video=document.createElement('video')
    this.video.muted=true
    this.video.playsInline=true
    this.worker=null
    this.tracker=null
    this.last=-Infinity
    this.frameTime=-1
    this.busy=false
    this.closed=false
    this.frames=0
    this.timer=0
    this.timeout=0
  }
  async initWorker(){
    if(!window.Worker||!window.createImageBitmap||!window.OffscreenCanvas)return false
    const w=await createWorker()
    if(this.closed){w.terminate();return false}
    return new Promise(resolve=>{
      this.worker=w
      let ready=false
      const expire=setTimeout(()=>error('Hand model timed out.'),14500)
      const error=why=>{
        clearTimeout(expire)
        if(ready){this.onError(why);return}
        w.terminate()
        this.worker=null
        resolve(false)
      }
      this.cancelWorker=()=>{clearTimeout(expire);resolve(false)}
      w.onerror=e=>{e.preventDefault();error(e.message)}
      w.onmessage=({data})=>{
        if(this.closed)return
        if(data.kind==='ready'){
          clearTimeout(expire)
          ready=true
          resolve(true)
        }else if(data.kind==='hands')this.receive(data.landmarks,data.at)
        else if(data.kind==='failed')error(data.message)
      }
      w.postMessage({command:'open'})
    })
  }
  async connect(stream){
    if(this.closed){stream.getTracks().forEach(t=>t.stop());return}
    this.stream=stream
    for(const track of stream.getVideoTracks())track.onended=()=>{if(!this.closed)this.onError('Camera disconnected.')}
    this.video.srcObject=stream
    await this.video.play()
    if(this.closed)return
    let worker=false
    try{worker=await this.initWorker()}catch{worker=false}
    if(this.closed)return
    if(!worker) {
      const tracker=await loadRecognizer()
      if(this.closed){tracker.close();return}
      this.tracker=tracker
    }
    this.loop=now=>{
      if(this.closed)return
      this.timer=requestAnimationFrame(this.loop)
      if(this.video.readyState<2)return
      // Keep the picture live even while inference is busy.
      if(this.onFrame&&this.video.currentTime!==this.previewTime){
        this.previewTime=this.video.currentTime
        this.onFrame()
      }
      if(this.busy||this.video.currentTime===this.frameTime)return
      const interval=this.worker?47:86
      if(now-this.last<interval)return
      this.last=now
      this.frameTime=this.video.currentTime
      this.infer(now)
    }
    this.timer=requestAnimationFrame(this.loop)
  }
  receive(hands,at){
    if(this.closed)return
    this.busy=false
    clearTimeout(this.timeout)
    this.frames++
    this.onHands(hands,at,this.video.videoWidth/this.video.videoHeight)
  }
  async infer(at){
    this.busy=true
    this.timeout=setTimeout(()=>{if(!this.closed)this.onError('Gesture tracking timed out.')},3500)
    try{
      if(this.worker){
        const frame=await createImageBitmap(this.video)
        if(this.closed){frame.close();return}
        this.worker.postMessage({command:'frame',frame,at},[frame])
      }else{
        const result=this.tracker.detectForVideo(this.video,at)
        this.receive(result.landmarks,at)
      }
    }catch(err){if(!this.closed)this.onError(err.message)}
  }
  stop(){
    if(this.closed)return
    this.closed=true
    cancelAnimationFrame(this.timer)
    clearTimeout(this.timeout)
    this.stream?.getTracks().forEach(t=>{t.onended=null;t.stop()})
    this.video.pause()
    this.video.srcObject=null
    this.cancelWorker?.()
    this.worker?.terminate()
    this.tracker?.close()
    this.worker=null
    this.tracker=null
  }
}
