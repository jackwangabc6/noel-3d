import { scores } from './scores.js'
import { Orchestra, level } from './instruments.js'
import { clamp } from './motion.js'
import { Pulse } from './pulse.js'

// Every channel has its own gain envelope and transport. New voices can begin
// before the previous voices have finished, with no shared mutable playhead.
export class Channel {
  constructor(bank,id,file,offset=0) {
    this.bank=bank
    this.ctx=bank.ctx
    this.id=id
    this.gain=bank.ctx.createGain()
    this.gain.gain.value=0
    this.gain.connect(bank.music)
    this.offset=offset
    this.score=scores[id]
    this.retired=false
    this.t0=this.ctx.currentTime+.04
    if(!this.score){
      if(!file)throw Error('Local track missing.')
      this.element=new Audio()
      this.pulse=new Pulse()
      this.element.preload='auto'
      this.element.loop=true
      this.element.src=URL.createObjectURL(file)
      this.element.currentTime=offset
      this.mediaNode=this.ctx.createMediaElementSource(this.element)
      this.mediaNode.connect(this.gain)
    }else{
      this.cursor=this.score.events.findIndex(v=>v.time>=offset)
      this.epoch=this.t0-offset
      if(this.cursor===-1){this.cursor=0;this.epoch+=this.score.duration}
    }
  }
  get head(){
    if(this.element)return this.element.currentTime
    return Math.max(0,this.ctx.currentTime-this.t0+this.offset)%this.score.duration
  }
  play(fade){
    const ready=this.element?this.element.play():Promise.resolve()
    if(this.score){
      this.schedule()
      this.tick=setInterval(()=>this.schedule(),94)
    }
    this.fade(this.element?.88:.59,fade)
    return ready
  }
  fade(level,seconds) {
    const t=this.ctx.currentTime
    const param=this.gain.gain
    const start=param.value
    param.cancelScheduledValues(t)
    param.setValueAtTime(start,t)
    param.linearRampToValueAtTime(level,t+Math.max(.018,seconds))
  }
  schedule(){
    const now=this.ctx.currentTime
    const {duration,events}=this.score
    if(this.epoch+duration<now-duration)this.epoch+=Math.floor((now-this.epoch)/duration)*duration
    while(this.epoch+events[this.cursor].time<now+.4) {
      const e=events[this.cursor]
      const t=this.epoch+e.time
      if(t>now-.08)this.bank.play(this.gain,e.voice,e.key,t,e.len,e.gain,e.pan)
      if(++this.cursor===events.length){this.cursor=0;this.epoch+=duration}
    }
  }
  retire(fade=.61){
    if(this.retired)return
    this.retired=true
    this.fade(0,fade)
    setTimeout(()=>{
      clearInterval(this.tick)
      if(this.element){
        this.element.pause()
        this.mediaNode.disconnect()
        URL.revokeObjectURL(this.element.src)
        this.element.removeAttribute('src')
        this.element.load()
      }
      this.gain.disconnect()
    },Math.ceil(fade*1000)+70)
  }
}

export class Player {
  constructor(prefs,onChange,warning){
    this.prefs=prefs
    this.onChange=onChange
    this.warning=warning
    this.active=false
    this.paused=false
    this.intro=false
    this.pausedAt=0
    this.cued=false
    this.lastBar=-1
    this.userChosen=false
  }
  unlock() {
    if(!this.ctx) {
      try{
        this.ctx=new AudioContext({latencyHint:'interactive'})
        this.bank=new Orchestra(this.ctx)
        this.bank.music.gain.value=this.prefs.music?this.prefs.volume:0
        this.bank.fx.gain.value=this.prefs.fx?.49:0
      }catch{
        this.warning('Audio could not start. Try Chrome or Safari.')
        return false
      }
    }
    if(this.ctx.state!=='running')this.ctx.resume().catch(()=>this.warning('Press Play in Music to enable sound.'))
    return true
  }
  update(){
    if(this.bank){
      level(this.ctx,this.bank.music.gain,this.prefs.music ? this.prefs.volume : 0,.052)
      level(this.ctx,this.bank.fx.gain,this.prefs.fx?.49:0,.024)
    }
    this.onChange()
  }
  start(id,fade=.7,offset=0) {
    if(!this.unlock())return
    if(id==='local'&&!this.file)id='wish'
    const old=this.channel
    const current=new Channel(this.bank,id,this.file,offset)
    this.channel=current
    this.active=true
    this.paused=false
    this.pausedAt=0
    this.onChange()
    current.play(fade).then(()=>{
      old?.retire(fade)
      if(this.channel===current)this.onChange()
    }).catch(()=>{
      current.retire(.05)
      if(this.channel!==current) {old?.retire(.12);return}
      this.channel=old
      this.active=!!old
      this.warning('Press Play or choose a different audio file.')
      this.onChange()
    })
  }
  pause(){
    if(!this.active)return
    this.pausedAt=this.channel.head
    this.pausedId=this.channel.id
    this.channel.retire(.165)
    this.channel=null
    this.active=false
    this.paused=true
    this.onChange()
  }
  resume(){
    if(this.active)return
    const id=this.paused?this.pausedId:this.intro?'dawn':this.prefs.track
    this.start(id,.28,this.pausedAt)
  }
  choose(id){
    this.userChosen=true
    this.prefs.music=true
    this.prefs.track=id
    this.update()
    this.start(id,.74)
  }
  begin() {
    this.intro=true
    this.userChosen=false
    this.lastBar=-1
    this.cued=false
    this.unlock()
    if(!this.paused&&this.prefs.music) {
      this.start('dawn',.66)
      this.channel?.fade(.4,.9)
    }
    this.effect('gather')
  }
  crescendo(seconds){
    if(!this.intro || this.userChosen)return
    const bar=Math.floor(seconds/3.2)
    if(this.lastBar!==bar) {
      this.lastBar=bar
      if(bar===1)this.effect('rise')
      if(this.channel?.id==='dawn')this.channel.fade(.42+.11*bar,1.46)
    }
    if(seconds>8.61&&!this.cued){
      this.cued=true
      this.effect('star')
      if(this.bank&&this.active&&this.prefs.track==='wish') {
        this.bank.play(this.channel.gain,'piano',74,this.ctx.currentTime+.46,.71,.62,-.086)
      }
    }
  }
  celebrate(){
    this.intro=false
    if(!this.userChosen && this.prefs.music && !this.paused)this.start(this.prefs.track,1.27)
    if(this.paused && !this.userChosen) {this.pausedId=this.prefs.track;this.pausedAt=0}
    if(!this.prefs.music && this.active && this.channel.id==='dawn'){
      this.pause()
      this.pausedId=this.prefs.track
      this.pausedAt=0
    }
    this.effect('finish')
    this.onChange()
  }
  effect(kind,x,r) {
    if(this.prefs.fx && this.bank)this.bank.cue(kind,x,r)
  }
  energy() {
    if(!this.active||!this.prefs.music||!this.bank)return 0
    const energy=this.bank.activity()
    this.channel?.pulse?.push(this.ctx.currentTime,this.bank.low)
    return energy
  }
  get beatSeconds(){return this.channel?.score?.beat??this.channel?.pulse?.beat??.54}
  get beatIn(){
    if(this.channel?.pulse)return this.channel.pulse.until(this.ctx.currentTime)
    if(!this.channel?.score)return null
    const sec=this.beatSeconds
    return clamp(sec-(this.channel.head%sec),0,sec)
  }
  visibility(hidden){
    if(!this.ctx)return
    if(hidden){
      this.channel?.element?.pause()
      this.ctx.suspend().catch(()=>{})
    }else{
      this.ctx.resume().catch(()=>{})
      if(this.active)this.channel?.element?.play().catch(()=>this.pause())
    }
  }
}
