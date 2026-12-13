import * as T from '../vendor/three.module.min.js'
import { Motion, CAMERA, CENTER, framing, clamp, mix } from './motion.js'
import { growPine } from './pine.js'
import { crystalTree } from './crystal.js'
import { pineClouds, atmosphere, plume } from './particles.js'
import { ornaments, polaris } from './jewels.js'
import { gifts } from './gifts.js'
import { Glow, scenicBackdrop } from './sky.js'

const uniform=value=>({value})
const vector = new T.Vector3()
export class Stage {
  constructor(canvas, reduced=false,look='silver') {
    this.canvas=canvas
    this.motion=new Motion(reduced)
    this.camera=new T.PerspectiveCamera(36,1,.1,90)
    this.scene=new T.Scene()
    this.trees=new T.Group()
    this.scene.add(this.trees)
    this.quality=1
    this.stats={frames:0,bad:0,good:0,ms:0}
    this.u={
      clock:uniform(0),wind:uniform(0),grow:uniform(1.3),shrink:uniform(0),rise:uniform(0),
      spread:uniform(0),angle:uniform(0),flash:uniform(0),warmth:uniform(.44),pixel:uniform(1),
      starPosition:uniform(new T.Vector3()),beat:uniform(0),intensity:uniform(1),
      plate:uniform(null),portrait:uniform(0),silver:uniform(look==='silver'?1:0),screen:uniform(new T.Vector2()),
      floorPoint:uniform(new T.Vector2()),flareA:uniform(new T.Vector3()),flareB:uniform(new T.Vector3())
    }
    this.renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
    this.glow=new Glow(this.renderer)
    this.sky=scenicBackdrop(this.scene,this.u)
    this.air=atmosphere(this.scene,this.u)
    this.variants=new Map()
    this.desired=look
    this.mountLook(look)
    this.presents=gifts(this.trees,this.u)
    this.star=polaris(this.trees,this.u)
    this.plume=plume(this.trees,this.u)
    this.starScreen={x:0,y:0}
    this.startTime=0
    this.lost=false
    canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();this.lost=true})
    canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.resize();this.onRestore?.()})
  }
  mountLook(look){
    if(!this.variants.has(look)){
      const branch=new T.Group()
      const tree=look==='silver'?crystalTree():growPine()
      pineClouds(branch,tree,this.u,look==='silver')
      ornaments(branch,tree.baubles,this.u)
      this.variants.set(look,branch)
      this.trees.add(branch)
    }
    for(const [id,model] of this.variants)model.visible=id===look
    this.look=look
    this.u.silver.value=look==='silver'?1:0
  }
  async selectLook(look){
    this.desired=look
    const phone=this.view.phone
    let tex
    try{tex=await this.sky(phone,look)}
    catch(error){
      if(this.desired===look)this.desired=this.look
      throw error
    }
    if(this.desired!==look)return false
    if(phone!==this.view.phone)return this.selectLook(look)
    if(this.look!==look)this.mountLook(look)
    this.u.plate.value=tex
    this.u.portrait.value=phone?1:0
    return true
  }
  async resize(w=innerWidth,h=innerHeight,scale=0) {
    this.view=framing(w,h)
    this.camera.aspect=this.view.aspect
    this.camera.fov=this.view.fov
    this.camera.position.set(0,this.view.cy,CAMERA)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld()
    this.air(this.view.phone)
    this.u.floorPoint.value.set(.5,1-this.view.base)
    this.setSize(scale)
    try { await this.selectLook(this.desired) }
    catch { this.onError?.('Could not load the forest. Refresh to try again.') }
  }
  setSize(custom=0) {
    const {width:w,height:h,phone}=this.view
    const max=phone?2.35:1.65
    const scale=custom||Math.max(.68,Math.min(max,Math.max(1,devicePixelRatio),Math.sqrt(2350000/(w*h)))*this.quality)
    const width=Math.round(w*scale),height=Math.round(h*scale)
    this.renderer.setSize(width,height,false)
    this.u.screen.value.set(width,height)
    this.glow.resize(width,height)
    this.u.pixel.value=Math.max(scale*.67,Math.min(height/810,width/432))
  }
  project(pos,out={},world=false) {
    const {width,height}=this.view
    if (pos.isVector3) vector.copy(pos)
    else vector.fromArray(pos)
    if (!world) vector.applyMatrix4(this.trees.matrixWorld)
    out.depth=vector.z
    vector.project(this.camera)
    out.x=(vector.x+1)*width*.5
    out.y=(1-vector.y)*height*.5
    return out
  }
  draw(dt,paused=false,sound=0) {
    if(this.lost)return
    const m=this.motion,u=this.u
    const before=m.mode
    const state=m.advance(dt,paused)
    this.state=state
    if(before==='rise' && m.mode!=='rise') this.onFinish?.()
    const turn=m.turn+state.turn
    const scale=m.zoom*mix(1,this.view.phone?.665:.91,m.spread)
    this.trees.rotation.y=turn
    this.presents(turn)
    this.trees.scale.setScalar(scale)
    this.trees.position.y=CENTER*(1-scale)
    this.trees.updateMatrixWorld()
    u.clock.value=m.time
    u.wind.value=m.wind
    u.grow.value=state.grow
    u.shrink.value=state.shrink
    u.warmth.value=state.warmth
    u.flash.value=state.flash
    u.rise.value=state.rising
    u.spread.value=m.spread
    u.angle.value=turn
    u.beat.value=sound
    u.starPosition.value.fromArray(state.star)
    u.starPosition.value.y=mix(u.starPosition.value.y,3.19,m.spread)
    this.plume.visible=state.rising>.005
    const p=this.star(m,state)
    this.project(p,this.starScreen,true)
    this.animate?.(dt,m,state)
    this.render()
  }
  render(){
    const base=this.look==='silver'?.5:.74
    this.glow.draw(this.scene,this.camera,base+.16*this.u.flash.value+.085*this.u.beat.value)
  }
  dispose(){
    this.scene.traverse(item=>{
      item.geometry?.dispose()
      item.material?.dispose()
    })
    this.sky.dispose()
    this.glow.main.dispose()
    this.glow.mips.forEach(target=>target.dispose())
    this.glow.plane.geometry.dispose()
    this.glow.pass.dispose()
    this.glow.composite.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
  // Only adjust after a sustained run. Do not treat background tabs as slow GPUs.
  adapt(dt) {
    if(dt>.22 || dt<=0 || document.hidden)return
    const s=this.stats
    s.ms+=dt
    if(++s.frames<47)return
    s.fps=Math.round(s.frames/s.ms)
    s.bad=s.fps<34?s.bad+1:0
    s.good=s.fps>54?s.good+1:0
    const next=clamp(this.quality+(s.bad>=2?-.14:s.good>=8?.07:0),.65,1)
    if(next!==this.quality){
      this.quality=next
      this.setSize()
      s.bad=s.good=0
    }
    s.frames=s.ms=0
  }
}
