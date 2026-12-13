import { Stage } from './stage.js'
import { Fireworks } from './fireworks.js'
import { planPrints,fittedBox } from './layout.js'
import { composite,paintPhoto } from './card.js'
import { SHOW_SECONDS, mix, smooth } from './motion.js'
import { scores } from './scores.js'
import { alignCues } from './pulse.js'
import { Orchestra,loadEnsemble } from './instruments.js'

export const FPS=30, LENGTH=24, RATE=48000
const marks={spread:12.08,photo:14.25,release:17.3,gather:18.48}

export function spotlightPose(time){
  const {spread,photo,release,gather}=marks
  const amount=smooth(spread,spread+1.66,time)-smooth(gather,gather+1.77,time)
  const focus=smooth(photo,photo+.89,time)-smooth(release,release+.864,time)
  return {amount,focus,drift:smooth(photo,release+.8,time)}
}

// The music and particles use exactly the same timestamps. These are offsets
// in beats from the arrival of the main melody, not machine-dependent timers.
export function program(prefs,portrait){
  const beat=scores[prefs.track]?.beat??scores.wish.beat
  const plan=[
    [1,.228,.669,0,.197],[1.56,.766,.713,1,.174],[4.6,.851,.559,2,.121],
    [6,.315,.747,3,.14],[9,.754,.65,4,.204],[9.55,.191,.606,0,.168],
    [12,.263,.717,1,.177],[15.33,.694,.651,0,.201],[16.2,.81,.548,3,.148],
    [18,.236,.599,2,.166],[20.63,.747,.724,1,.154],[21,.248,.689,0,.211],
    [21.75,.827,.574,3,.129]
  ]
  if(!prefs.fireworks)return []
  const rate=prefs.track==='silent'?beat*.67:beat
  return plan.map(([offset,x,y,id,r])=>({
    at:SHOW_SECONDS+rate*offset,
    x:portrait?(x<.5?x*.647:1-(1-x)*.647):x,y,id,r
  })).filter((e,i)=>e.at<LENGTH-1.56&&(!prefs.reduced||i%5===0)
    &&(!prefs.spotlight||e.at<marks.spread||e.at>marks.gather+1.7))
}

export async function playScore(settings,cues,file){
  await loadEnsemble()
  const ctx=new OfflineAudioContext(2,RATE*LENGTH,RATE)
  const band=new Orchestra(ctx)
  band.music.gain.value=settings.music?settings.volume:0
  band.fx.gain.value=settings.fx?.49:0
  const bus=(envelope)=>{
    const ch=ctx.createGain()
    ch.connect(band.music)
    ch.gain.setValueAtTime(0,0)
    for(const [t,v] of envelope)ch.gain.linearRampToValueAtTime(v,t)
    return ch
  }
  const prelude=bus([[.75,.39],[3.2,.42],[6.4,.55],[9.35,.65],[10.68,0]])
  const song=bus([[9.42,0],[10.39,settings.track==='local'?.87:.59],[20.96,settings.track==='local'?.87:.59],[23.51,0]])
  const score=(part,gain,start,stop)=>{
    for(const e of part.events){
      const t=start+e.time
      if(t>=stop)break
      band.play(gain,e.voice,e.key,t,e.len,e.gain,e.pan)
    }
  }
  if(settings.music){
    score(scores.dawn,prelude,0,9.58)
    if(settings.track==='local'){
      if(!file)throw Error('Choose the local track again or select a built-in song in Music.')
      let buffer
      try{buffer=await ctx.decodeAudioData(await file.arrayBuffer())}
      catch{throw Error('Could not decode this track. Try another song.')}
      alignCues(cues,buffer.getChannelData(0),buffer.sampleRate,SHOW_SECONDS,LENGTH)
      const clip=ctx.createBufferSource()
      clip.buffer=buffer
      clip.loop=true
      clip.connect(song)
      clip.start(SHOW_SECONDS)
      clip.stop(23.8)
    }else{
      const carol=scores[settings.track]||scores.wish
      if(carol===scores.wish)band.play(prelude,'piano',74,9.08,.67,.62,-.16)
      score(carol,song,SHOW_SECONDS,carol===scores.wish?21.49:22.26)
    }
  }
  if(settings.fx){
    for(const [kind,time] of [['gather',.12],['rise',3.2],['star',8.61],['finish',9.6]]){
      band.cue(kind,.5,.15,time)
    }
    for(const e of cues)band.cue('bloom',e.x,e.r,e.at)
    if(settings.spotlight){
      for(const [type,at] of Object.entries(marks)){
        if(settings.withPhotos===false&&(type==='photo'||type==='release'))continue
        band.cue(type==='release'?'return':type,.5,.15,at)
      }
    }
  }
  const mixdown=await ctx.startRendering()
  // Fade the final reverb tail to digital silence.
  for(let i=0;i<mixdown.numberOfChannels;i++){
    const channel=mixdown.getChannelData(i)
    for(let j=0;j<RATE*.55;j++)channel[channel.length-1-j]*=j/(RATE*.55)
  }
  return mixdown
}

export class Movie {
  constructor(canvas,settings,items){
    this.settings=settings
    this.canvas=canvas
    this.cues=program(settings,canvas.height>canvas.width)
    this.stage=new Stage(document.createElement('canvas'),settings.reduced,settings.look)
    this.album={items,boxes:[]}
    this.fire=new Fireworks(this.stage,()=>{})
    this.next=0
  }
  async ready(){
    const stage=this.stage
    const {width,height}=this.canvas
    await Promise.all([stage.resize(width,height,1),document.fonts.ready,
      ...this.album.items.map(p=>p.img.decode())])
    if(!stage.u.plate.value)throw Error('The winter scene is unavailable.')
    if(this.settings.spotlight&&this.album.items.length){
      const print=this.album.items[0]
      this.focusImage=new Image()
      this.focusImage.src=print.src
      try{await this.focusImage.decode()}catch{this.focusImage=print.img}
      this.bokeh=document.createElement('canvas')
      this.bokeh.width=Math.round(width/5)
      this.bokeh.height=Math.round(height/5)
    }
    stage.motion.auto=false
    stage.motion.play()
  }
  // Time is absolute. Encoding a frame in 5 ms or 100 ms has no effect on the cut.
  draw(t){
    const stage=this.stage,m=stage.motion,options=this.settings
    if(stage.lost)throw Error('GPU memory is low. Close other 3D tabs and try again.')
    const phase=smooth(0,SHOW_SECONDS,t)
    m.time=t
    m.wind=t*(options.reduced?.19:1)
    m.elapsed=t<SHOW_SECONDS?mix(1.415,SHOW_SECONDS,t/SHOW_SECONDS):SHOW_SECONDS
    if(t>=SHOW_SECONDS&&m.mode==='rise')m.finish()
    m.turn=options.auto&&!options.reduced?Math.max(0,t-SHOW_SECONDS)*.104:0
    m.zoom=options.reduced?1:mix(.921,1.012,phase)-.018*smooth(16,24,t)
    const {amount,focus,drift}=spotlightPose(t)
    if(options.spotlight){
      m.spread=amount
      m.orbitOrigin=options.auto&&!options.reduced?.264:0
      if(!options.reduced){
        if(options.auto)m.turn+=1.27*smooth(12,20.25,t)
        m.zoom+=amount*.091*smooth(12,17.65,t)
      }
    }
    while(this.next<this.cues.length&&this.cues[this.next].at<=t+.735){
      const cue=this.cues[this.next++]
      this.fire.launch(cue.x,cue.y,cue.id,cue.r,cue.at-t)
    }
    this.fire.show(0,.54)
    const beat=scores[options.track]?.beat??.54
    const pulse=t<SHOW_SECONDS?0:Math.exp(-((t-SHOW_SECONDS)%beat)*7)
    stage.draw(0,false,pulse)
    this.album.boxes=planPrints(stage,this.album.items,stage.state)
    if(!this.focusImage||focus<=0){
      composite(this.canvas,stage,this.album,{settings:options,alpha:stage.state.reveal})
    }else{
      const home=this.album.boxes[0]
      home.opacity=0
      composite(this.canvas,stage,this.album,{settings:options,alpha:1-focus})
      this.closeUp(home,focus,drift)
    }
  }
  closeUp(home,focus,drift){
    const {canvas,bokeh,focusImage:img}=this
    const {width:w,height:h}=canvas
    const ctx=canvas.getContext('2d')
    const buffer=bokeh.getContext('2d',{alpha:false})
    const unit=Math.min(w,h)
    buffer.drawImage(canvas,0,0,bokeh.width,bokeh.height)
    ctx.save()
    ctx.globalAlpha=1-(1-focus)**2
    ctx.filter='blur('+(unit*.014*focus)+'px)'
    ctx.drawImage(bokeh,-w*.04,-h*.04,w*1.08,h*1.08)
    ctx.filter='none'
    ctx.fillStyle='rgba(1,10,37,.42)'
    ctx.fillRect(0,0,w,h)
    ctx.restore()
    const size=1+.052*drift
    const pic=fittedBox(img.naturalWidth/img.naturalHeight,w*.756*size,h*.665*size)
    const pad=unit*.0274*size
    const box={
      opacity:1,x:mix(home.x,w/2,focus),y:mix(home.y,h*.495,focus)-Math.sin(Math.PI*focus)*unit*.068,
      w:mix(home.w,Math.max(pic.w,unit*.28)+2*pad,focus),
      h:mix(home.h,pic.h+3.71*pad,focus),pad:mix(home.pad,pad,focus),
      tilt:mix(home.tilt,-.039+drift*.042,focus)
    }
    paintPhoto(ctx,img,box,this.settings.name,focus)
  }
  dispose(){this.stage.dispose()}
}
