import { $,sheet,editGreeting,showHelp,showSettings,toggleFullscreen,fullscreenState } from './interface.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const pointer=e=>({x:e.clientX,y:e.clientY})
const between=map=>dist(...map.values())

export function bind(app) {
  const m=app.stage.motion
  const canvas=$('winter')
  const touches=new Map()
  let start=null,last=null,double=null,prev=0,velocity=0,pairScale=0
  let drag=false
  let axis='',initialSpread=0
  function release(){
    touches.clear()
    start=null
    m.engaged=false
  }
  function onTap(position) {
    const stage=app.stage
    if(m.mode==='rise')return
    const view=stage.view
    const center=stage.project([0,3.16,0])
    const star=stage.starScreen
    const nearStar=dist(position,star)<Math.max(32,view.ratio*.56)
    const y=(position.y-star.y)/(view.ratio*m.zoom)
    const inTree=Math.abs(position.x-center.x)<Math.max(28,(.58+y*.32)*view.ratio*m.zoom) && y>-.2 && y<6.64
    if(m.mode==='preview' || nearStar || inTree || (m.scatter && dist(position,center)<view.ratio*2.8)){
      app.act()
    }else{
      app.burst(position.x/view.width,1-position.y/view.height)
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(m.mode==='rise'||e.button!==0||app.focused||sheet.open)return
    canvas.setPointerCapture(e.pointerId)
    const p=pointer(e)
    if(touches.size>=2)return
    touches.set(e.pointerId,p)
    m.velocity=0
    m.engaged=true
    if(touches.size===1){
      start=p
      last=p
      prev=e.timeStamp
      velocity=0
      drag=false
      axis=''
      initialSpread=m.spread
    }else{
      drag=true
      axis='zoom'
      velocity=0
      pairScale=m.targetZoom/Math.max(between(touches),2)
    }
  })
  canvas.addEventListener('pointermove',e=>{
    if(!touches.has(e.pointerId))return
    const p=pointer(e)
    touches.set(e.pointerId,p)
    if(touches.size===2){m.magnify(pairScale*between(touches));return}
    if(!start || (!drag && dist(start,p)<5))return
    drag=true
    if(!axis)axis=Math.abs(p.y-start.y)>Math.abs(p.x-start.x)*1.16?'spread':'rotate'
    if(axis==='spread'){
      app.expand(initialSpread+(start.y-p.y)/Math.max(140,innerHeight*.42))
      return
    }
    if(axis==='zoom')return
    const delta=(p.x-last.x)*6.2/Math.max(320,Math.min(innerWidth,1050))
    const dt=Math.max(e.timeStamp-prev,9)
    velocity=velocity*.47+.53*delta*1000/dt
    m.rotate(delta)
    last=p
    prev=e.timeStamp
  })
  canvas.addEventListener('pointerup',e=>{
    if(!touches.has(e.pointerId))return
    const p=pointer(e)
    touches.delete(e.pointerId)
    if(touches.size>0){ last=touches.values().next().value;prev=e.timeStamp;velocity=0;return }
    if(!drag&&start){
      const time=performance.now()
      if(double && time-double.time<290 && dist(p,double)<32){
        clearTimeout(double.timer)
        double=null
        app.reset()
      }else if(m.mode==='preview')onTap(p)
      else{
        const timer=setTimeout(()=>{
          if(double?.timer===timer)double=null
          if(!sheet.open&&!app.focused)onTap(p)
        },290)
        double={...p,time,timer}
      }
    }else if(axis==='rotate'&&e.timeStamp-prev<80) m.rotate(0,velocity*.71)
    release()
  })
  canvas.addEventListener('pointercancel',release)
  canvas.addEventListener('lostpointercapture',e=>{if(touches.has(e.pointerId))release()})
  canvas.addEventListener('wheel',e=>{
    if(m.mode==='rise')return
    e.preventDefault()
    m.magnify(m.targetZoom*Math.exp(-e.deltaY*(e.deltaMode?.045:.00127)))
  },{passive:false})
  window.addEventListener('blur',release)
  $('name').onclick=()=>editGreeting('name')
  $('wish').onclick=()=>editGreeting('wish')
  $('fullscreen').onclick=()=>toggleFullscreen(app)
  document.addEventListener('fullscreenchange',fullscreenState)
  fullscreenState()
  $('help').onclick=()=>showHelp(app)
  $('settings').onclick=()=>showSettings(app)
  for(const b of document.querySelectorAll('header button[data-look]'))b.onclick=()=>app.chooseLook(b.dataset.look)
  $('restore').onclick=()=>app.immersive(false)
  $('light').onclick=()=>app.act()
  $('replay').onclick=()=>app.play()
  $('skip').onclick=()=>app.skip()
  $('save').onclick=()=>app.save()
  $('photos').onclick=()=>app.photos()
  $('music').onclick=()=>app.music()
  $('gesture').onclick=()=>app.gestures()
  document.addEventListener('keydown',e=>{
    if(sheet.open || e.ctrlKey || e.metaKey || e.altKey || e.isComposing)return
    if(app.focused){
      if(e.key==='Escape')app.album.close()
      if(e.key==='ArrowLeft')app.album.step(-1)
      if(e.key==='ArrowRight')app.album.step(1)
      return
    }
    if(e.key==='Escape'){
      if(m.mode==='rise')app.skip()
      else app.immersive(false)
      return
    }
    if(m.mode==='rise')return
    if(e.code==='Space' && e.target.closest('button,a,input'))return
    if(e.code==='Space'){
      e.preventDefault()
      if(!e.repeat)app.act()
    }
    if(e.code==='ArrowLeft')m.rotate(-.236)
    if(e.code==='ArrowRight')m.rotate(.236)
    if(e.key==='+'||e.key==='=')m.magnify(m.targetZoom+.09)
    if(e.key==='-')m.magnify(m.targetZoom-.09)
    if(e.key==='0'||e.key==='Home')app.reset()
    if(e.code==='KeyH')app.immersive(!document.body.classList.contains('immersive'))
    if(e.code==='KeyM')app.music()
    if(e.code==='KeyF')toggleFullscreen(app)
    if(e.code==='KeyR')app.play()
  })
}
