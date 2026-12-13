import { Output, Mp4OutputFormat, WebMOutputFormat, BufferTarget, AudioBufferSource,
  CanvasSource, Quality, canEncodeVideo, canEncodeAudio } from '../vendor/mov.mjs'
import { Movie, playScore, LENGTH, FPS, RATE } from './film.js'

export async function formatFor(portrait,withAudio){
  const stereo={numberOfChannels:2,sampleRate:RATE,quality:new Quality(192000)}
  for(const [v,a,ext] of [['avc','aac','mp4'],['vp9','opus','webm'],['vp8','opus','webm']]){
    if(withAudio&&!await canEncodeAudio(a,stereo))continue
    for(const short of [1080,720]){
      const long=short*16/9
      const size={width:portrait?short:long,height:portrait?long:short}
      const quality=new Quality({bitrate:short===1080?15_000_000:8_000_000,bitrateMode:'variable'})
      if(await canEncodeVideo(v,{...size,quality})){
        return {...size,ext,video:{codec:v,quality,keyFrameInterval:2},audio:{codec:a,quality:stereo.quality}}
      }
    }
  }
  return null
}

export async function encode(canvas,format,prefs,album,file,signal,progress){
  const {width,height,ext}=format
  canvas.width=width
  canvas.height=height
  const movie=new Movie(canvas,prefs,album.items.slice())
  const out=new Output({
    target:new BufferTarget(),
    format:ext==='mp4'?new Mp4OutputFormat({fastStart:'in-memory'}):new WebMOutputFormat()
  })
  let failed=false
  try{
    const video=new CanvasSource(canvas,format.video)
    out.addVideoTrack(video,{frameRate:FPS})
    const audio=prefs.fx||prefs.music?new AudioBufferSource(format.audio):null
    if(audio)out.addAudioTrack(audio)
    const [mixdown]=await Promise.all([
      audio?playScore(prefs,movie.cues,file):null,movie.ready()
    ])
    signal.throwIfAborted()
    await out.start()
    async function writeFrames(){
      for(let i=0;i<FPS*LENGTH;i++){
        signal.throwIfAborted()
        if(failed)return
        movie.draw(i/FPS)
        await video.add(i/FPS,1/FPS)
        if(i%4===0){
          progress((i+1)/(FPS*LENGTH))
          // Let the cancel button, modal and texture uploads respond between batches.
          await new Promise(resolve=>setTimeout(resolve,0))
        }
      }
      video.close()
    }
    async function writeMusic(){
      if(!audio)return
      await audio.add(mixdown)
      audio.close()
    }
    await Promise.all([writeFrames(),writeMusic()])
    signal.throwIfAborted()
    await out.finalize()
    signal.throwIfAborted()
    const blob=new Blob([out.target.buffer],{type:'video/'+ext})
    progress(1)
    return blob
  }catch(err){
    failed=true
    if(out.state==='started'||out.state==='pending')await out.cancel().catch(()=>{})
    throw err
  }finally{
    movie.dispose()
  }
}
