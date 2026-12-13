import { Stage } from './stage.js'
import { Fireworks } from './fireworks.js'
import { mountIcons,icon } from './icons.js'
import { $,sheet,prefs,persist,writeGreeting,notify,reflectLook } from './interface.js'
import { bind } from './controls.js'
import { clamp } from './motion.js'
import { Soundtrack } from './audio.js'
import { Album } from './photos.js'

class Noel {
  async init(){
    mountIcons()
    reflectLook()
    this.stage=new Stage($('winter'),prefs.reduced,prefs.look)
    this.m=this.stage.motion
    this.audio=new Soundtrack()
    this.album=new Album(this)
    this.show=new Fireworks(this.stage,(x,r)=>this.audio?.effect('bloom',x,r))
    this.stage.onFinish=()=>this.finish()
    this.stage.onError=notify
    this.stage.animate=(dt,m,state)=>{
      this.show.show(dt,this.audio?.beatSeconds??.54,this.audio?.beatIn)
      this.album?.arrange(dt,state)
    }
    this.options()
    this.services=Promise.all([this.audio.init(),this.album.restore()])
      .catch(error=>{console.error(error);notify('Some media tools failed to load. Refresh to try again.')})
    await this.stage.resize()
    await Promise.all(['400 70px Vibes','italic 500 32px Noel','600 26px Noel'].map(key=>document.fonts.load(key))).catch(()=>{})
    writeGreeting()
    this.stage.draw(0)
    bind(this)
    this.sync()
    window.addEventListener('resize',()=>{
      this.stage.resize()
      writeGreeting()
      this.album?.layoutFocus()
    })
    this.last=performance.now()
    this.frame=this.frame.bind(this)
    requestAnimationFrame(this.frame)
    document.addEventListener('visibilitychange',()=>{
      this.last=performance.now()
      if(document.hidden)this.hands?.stop()
      this.audio?.visibility(document.hidden||this.exporting||!!($('finished-film')&&!$('finished-film').paused))
    })
    document.addEventListener('pointerdown',()=>{if(!this.exporting&&!$('finished-film'))this.audio?.unlock()},{passive:true})
    document.addEventListener('keydown',()=>this.audio?.unlock(),{once:true})
    window.addEventListener('pagehide',()=>this.hands?.stop())
    document.body.classList.add('ready')
  }
  get focused(){return !!this.album?.focused}
  frame(now) {
    requestAnimationFrame(this.frame)
    if(document.hidden||this.exporting)return
    const dt=clamp((now-this.last)/1000,0,.15)
    this.last=now
    this.stage.adapt(dt)
    this.stage.draw(dt,this.focused||sheet.open,this.audio?.energy()||0)
    if(this.m.mode==='rise'){
      $('greeting').style.setProperty('--reveal',this.stage.state.reveal)
      this.audio?.crescendo(this.m.elapsed)
    }
    const zoomed=this.m.zoom>1.21
    if (zoomed!==this.zoomed) {
      document.body.classList.toggle('zoomed',zoomed)
      this.zoomed=zoomed
    }
  }
  sync() {
    const preview=this.m.mode==='preview'
    const rise=this.m.mode==='rise'
    document.body.dataset.mode=this.m.mode
    $('replay').hidden=preview||rise
    const label=preview?'Light Up the Tree':this.m.scatter?'Gather Stars':'Scatter Stars'
    $('light').setAttribute('aria-label',label)
    $('light').querySelector('span').textContent=label
    $('light').querySelector('i').innerHTML=icon(this.m.scatter?'tree':'magic')
    $('greeting').inert=rise
    if(!rise)$('greeting').style.removeProperty('--reveal')
  }
  play() {
    if(this.m.mode==='rise'||this.focused)return
    this.m.play()
    this.show.stop()
    this.audio?.begin()
    this.sync()
    $('winter').focus({preventScroll:true})
  }
  finish(){
    this.sync()
    this.audio?.celebrate()
    if(prefs.fireworks)this.show.begin()
  }
  skip(){
    this.m.finish()
    this.finish()
  }
  options(){
    this.m.reduced=prefs.reduced
    this.m.auto=prefs.auto
    if(!prefs.fireworks)this.show.stop()
    else if(!this.show.active && this.m.mode==='tree')this.show.begin()
  }
  async chooseLook(look){
    if(!['silver','joy'].includes(look))return
    try{
      if(!await this.stage.selectLook(look))return
      prefs.look=look
      reflectLook()
      writeGreeting()
      persist()
    }catch(error){
      console.error(error)
      notify('Could not load this style. Please try again.')
    }
  }
  reset(){
    this.m.reset()
    this.m.setScatter(false)
    this.sync()
  }
  act(){
    if(this.m.mode==='preview')this.play()
    else if(this.m.mode!=='rise')this.scatter(!this.m.scatter)
  }
  scatter(on) {
    this.expand(on?1:0,false)
  }
  expand(value,direct=true){
    if(this.m.mode==='rise'||this.focused)return
    const was=this.m.scatter
    this.m.setExpansion(value,direct)
    if(was!==this.m.scatter){
      if(!direct||this.m.time-(this.lastCue??-Infinity)>.54){
        this.audio?.effect(this.m.scatter?'spread':'gather')
        this.lastCue=this.m.time
      }
      this.sync()
    }
  }
  burst(x,y){
    this.show.launch(clamp(x,.035,.965),clamp(y,.32,.94),Math.floor(Math.random()*5),.16,.36,true)
  }
  immersive(on){
    document.body.classList.toggle('immersive',on)
    $('restore').hidden=!on
  }
  async save(){
    if(this.saving||this.exporting)return
    $('save').disabled=true
    try {
      const [{keepsake}]=await Promise.all([import('./keepsake.js'),this.services])
      await keepsake(this)
    }catch(error){console.error(error);notify('Could not save the card. Try again.')}
    finally{$('save').disabled=false}
  }
  async photos(){await this.services;this.album?.openPanel()}
  async music(){await this.services;this.audio?.panel()}
  async gestures(){
    if(!this.hands){
      const { Hands }=await import('./hands.js')
      this.hands=new Hands(this)
    }
    this.hands.panel()
  }
}

export const app=new Noel()
app.init().catch(err=>{
  console.error(err)
  $('loading').classList.add('failed')
  $('loading').querySelector('p').textContent='The 3D scene could not start. Open this page in a browser with WebGL 2.'
  const again=document.createElement('button')
  again.className='glass'
  again.textContent='Reload'
  again.onclick=()=>location.reload()
  $('loading').append(again)
})
