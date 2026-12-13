import { $,sheet,notify,prefs,sensitivityPanel,bindSensitivity } from './interface.js'
import { icon } from './icons.js'
import { GestureState,bones } from './gestures.js'
import { VideoReader } from './camera.js'

export function reason(error){
  if(['NotAllowedError','SecurityError'].includes(error?.name))return 'Camera access was denied. You can still use a mouse or touch.'
  if(['DevicesNotFoundError','NotFoundError','OverconstrainedError'].includes(error?.name))return 'No camera found. Try mouse or touch controls.'
  if(error?.name==='NotReadableError')return 'Another app may be using your camera. Close it and try again.'
  return 'Hand tracking could not start. Try again or use a mouse or touch.'
}
export class Hands {
  constructor(app){
    this.app=app
    this.state=new GestureState()
    this.pad=$('tracker').querySelector('canvas')
    this.bar=$('aperture').querySelector('i')
    this.ctx=this.pad.getContext('2d')
    this.busy=false
    this.active=false
    this.seq=0
    this.currentTarget=-1
    this.lastNotice=-Infinity
    $('camera-off').onclick=()=>this.stop()
  }
  panel(){
    const data=[
      ['hand','Open your hand','Scatter the stars'],
      ['tree','Close your hand','Gather them back'],
      ['move','Move sideways','Rotate the tree'],
      ['zoom','Move hands apart or together','Zoom in or out'],
      ['photo','Pinch thumb and index finger','Hold a photo, then release']
    ]
    const canUse=!!(window.isSecureContext&&navigator.mediaDevices?.getUserMedia)
    sheet.show('Hand Gestures',`
      <div class="gestures">${data.map(([i,h,t])=>`<div>${icon(i)}<span>${h}</span><span>${t}</span></div>`).join('')}</div>
      <p class="hand-info">Keep your whole hand in view. Try opening it halfway. Pinch to pick up the photo nearest the ring.</p>
      <p id="camera-state" role="status"></p>
      ${canUse?`<button class="gold wide" id="start-camera">${icon('hand')}${this.active?'Stop gestures':this.busy?'Cancel':'Enable Camera'}</button>`:'<p class="notice">Open this page over HTTPS or localhost to use the camera.</p>'}
      ${sensitivityPanel()}
      <p class="fine">The hand model loads from Google. Tracking runs on your device. Camera frames are never saved or uploaded. No microphone is used. Switching tabs turns off the camera.</p>`,'hands')
    bindSensitivity()
    if(canUse)$('start-camera').onclick=()=>{
      if(this.active||this.busy){this.stop();sheet.hide()}
      else this.start()
    }
    if(this.active)this.status('Gestures on')
  }
  status(value){
    if(sheet.el.dataset.page==='hands'&&$('camera-state'))$('camera-state').textContent=value
  }
  async start(){
    const attempt=++this.seq
    this.busy=true
    this.status('Waiting for camera permission…')
    $('start-camera').textContent='Cancel'
    const abort=()=>{if(this.busy&&this.seq===attempt)this.stop()}
    sheet.el.addEventListener('close',abort,{once:true})
    try{
      const stream=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},
        audio:false
      })
      if(attempt!==this.seq||document.hidden){stream.getTracks().forEach(t=>t.stop());return}
      this.status('Loading the hand model…')
      this.reader=new VideoReader((...params)=>this.detect(...params),()=>{
        if(attempt!==this.seq)return
        this.stop()
        notify('Tracking stopped. Open Gestures to restart.')
      })
      await this.reader.connect(stream)
      if(attempt!==this.seq)return
      this.busy=false
      this.active=true
      this.state.reset()
      $('tracker').hidden=false
      $('gesture').classList.add('active')
      sheet.hide()
      this.status('Gestures on')
      notify('Camera on. Open your hand to scatter the stars.')
    }catch(e){
      if(attempt!==this.seq)return
      this.stop()
      this.status(reason(e))
      if($('start-camera'))$('start-camera').textContent='Try Again'
    }
  }
  stop(){
    this.seq++
    this.busy=this.active=false
    this.reader?.stop()
    this.reader=null
    this.state.reset()
    this.highlight(-1)
    $('tracker').hidden=true
    $('recognition').textContent='Show your hand'
    if($('hand-live'))$('hand-live').hidden=true
    this.bar.style.transform='scaleX(0)'
    $('gesture').classList.remove('active')
    $('cursor').hidden=true
    if(this.app.album?.handHeld)this.app.album.close()
    if($('start-camera')){
      $('start-camera').textContent='Enable Camera'
      this.status('Camera off')
    }
  }
  highlight(index){
    if(this.currentTarget===index)return
    this.currentTarget=index
    this.app.album?.items.forEach(({el},i)=>el.classList.toggle('target',i===index))
  }
  detect(points,at,aspect){
    if(!this.active)return
    this.draw(points)
    const {m,album,focused}=this.app
    const cursor=$('cursor')
    const calibrating=sheet.open&&['settings','hands'].includes(sheet.el.dataset.page)
    if((sheet.open&&!calibrating)||m.mode==='rise'||(focused&&!album.handHeld)){
      this.state.reset()
      cursor.hidden=true
      this.highlight(-1)
      $('recognition').textContent='Paused'
      return
    }
    const result=this.state.update(points,at,aspect,m.targetZoom,prefs)
    $('recognition').textContent=result.status
    const {action,rotate,scale,aim}=result
    if(action==='release'&&album?.handHeld)album.close()
    if(focused){cursor.hidden=true;return}
    if(!m.engaged){
      if(rotate)m.rotate(rotate)
      if(scale!=null)m.magnify(scale)
      if(result.spread!=null)this.app.expand(result.spread)
    }
    this.bar.style.transform='scaleX('+m.targetSpread+')'
    if(calibrating){
      const live=$('hand-live')
      live.hidden=false
      live.querySelector('span').textContent=result.status.startsWith('Spread ')?'Hand spread':result.status
      live.querySelector('meter').value=m.targetSpread
      live.querySelector('b').textContent=Math.round(m.targetSpread*100)+'%'
      this.highlight(-1)
      cursor.hidden=true
      return
    }
    if(!aim){
      cursor.hidden=true
      this.highlight(-1)
      return
    }
    const x=aim.x*innerWidth,y=aim.y*innerHeight
    cursor.hidden=false
    cursor.style.transform=`translate3d(${x}px,${y}px,0)`
    cursor.classList.toggle('pinch',this.state.touching)
    const index=album?.nearest(x,y)??-1
    this.highlight(index)
    if(action==='grab'){
      if(index>=0)album.open(index,true)
      else if(at-this.lastNotice>3200){notify('Add a photo in Photos first.');this.lastNotice=at}
    }
  }
  draw(hands){
    const ctx=this.ctx
    ctx.clearRect(0,0,300,182)
    const x=p=>299-298*p.x,y=p=>p.y*180
    ctx.lineWidth=2.3
    ctx.lineCap='round'
    for(const hand of hands){
      ctx.strokeStyle='rgba(202,235,255,.87)'
      ctx.beginPath()
      for(const ids of bones){
        ids.forEach((id,i)=>{
          const p=hand[id]
          if(i)ctx.lineTo(x(p),y(p))
          else ctx.moveTo(x(p),y(p))
        })
      }
      ctx.stroke()
      hand.forEach((p,i)=>{
        const tip=i===4||i===8
        ctx.beginPath()
        ctx.fillStyle=tip?'#ffdd8a':'#f9f7ee'
        ctx.arc(x(p),y(p),tip?5:2.88,0,2*Math.PI)
        ctx.fill()
      })
    }
  }
}
