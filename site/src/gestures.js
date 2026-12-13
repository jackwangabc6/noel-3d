import {clamp,mix} from './motion.js'
import {gain,expandResponse} from './tuning.js'
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const norm=(a,b,c)=>{
  const ax=a.x-b.x,ay=a.y-b.y
  const bx=c.x-b.x,by=c.y-b.y
  return (ax*bx+ay*by)/Math.max(.000001,Math.hypot(ax,ay)*Math.hypot(bx,by))
}
function avg(points,ids) {
  const x=ids.reduce((a,i)=>a+points[i].x,0)/ids.length
  const y=ids.reduce((a,i)=>a+points[i].y,0)/ids.length
  return {x,y}
}

// Project each fingertip onto its own wrist–knuckle axis. This is continuous
// even when a finger passes through the palm in the 2-D camera projection.
// Normalised z has the same units as x. The thumb stays free to pinch.
function aperture(p) {
  const span=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  const wrist=p[0]
  const size=Math.max(.001,.52*span(wrist,p[9])+.48*span(p[5],p[17]))
  let sum=0
  for(const [base,relativeLength] of [[5,1],[9,1.09],[13,.99],[17,.79]]){
    const root=p[base],joint=p[base+2],tip=p[base+3]
    const axis=span(wrist,root)
    const along=end=>((end.x-root.x)*(root.x-wrist.x)+(end.y-root.y)*(root.y-wrist.y)
      +(end.z-root.z)*(root.z-wrist.z))/Math.max(.001,axis)
    const reach=(.72*along(tip)+.13*along(joint)+.15*(span(tip,wrist)-axis))/(relativeLength*size)
    sum+=clamp((reach+.135)/.905)
  }
  return clamp((sum/4-.035)/.93)
}

export function describe(landmarks,aspect=4/3){
  const p=landmarks.map(({x,y,z=0})=>({x:x*aspect,y,z:z*aspect}))
  const axis=distance(p[0],p[9])
  const width=distance(p[5],p[17])
  const size=Math.max(.0001,.48*width+.52*axis)
  const center=avg(p,[0,5,9,13,17])
  const pinch=avg(p,[4,8])
  let open=0,closed=0
  for(const i of [5,9,13,17]){
    const d0=distance(p[i+3],p[0])/size
    const d1=distance(p[i+1],p[0])/size
    const bend=norm(p[i],p[i+1],p[i+3])
    if(d0>d1+.12&&bend<-.48)open++
    if(d0<d1+.012 || bend>.07)closed++
  }
  const gap=distance(p[4],p[8])/size
  const reach=distance(pinch,p[0])/size
  const palmToTip=distance(pinch,center)/size
  const fist=closed>=3&&open===0&&gap<.82
  const canPinch=(!fist || (reach>1.46&&palmToTip>.86))&&reach>.86&&palmToTip>.39
  return {
    x:1-center.x/aspect, y:center.y, size,
    px:1-pinch.x/aspect,py:pinch.y, gap, open,closed,openness:aperture(p),
    fist,palm:open>=3&&closed===0&&gap>.5,
    canPinch,pinching:canPinch&&gap<.29
  }
}
export const bones=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[17,0]]

// Intent has to survive both multiple observations and a real-time interval.
// A second, wider pinch threshold prevents a held picture from flickering.
export class GestureState {
  constructor(){this.reset()}
  reset(){
    this.sx=null
    this.px=null
    this.py=null
    this.lastSeen=-Infinity
    this.candidate=''
    this.started=0
    this.frames=0
    this.pose=''
    this.held=false
    this.touching=false
    this.reference=null
    this.filtered=0
    this.suppressUntil=-Infinity
    this.lastTime=0
    this.missingAt=null
    this.clearStroke()
  }
  clearStroke(){
    this.stroke=null
    this.strokeStart=0
    this.steady=null
    this.lastAccepted=null
    this.samples=0
    this.jump=0
  }
  follow(h,at,dt,tuning){
    if(this.stroke==null){
      this.stroke=this.lastAccepted=h.openness
      this.strokeStart=at
      this.samples=1
      return null
    }
    // VIDEO tracking can report just the first palm for a frame or two when
    // a second hand enters. Debounce only a hard discontinuity, never a ramp.
    const step=h.openness-this.lastAccepted
    if(Math.abs(step)>.48){
      const direction=Math.sign(step)
      this.jump=Math.sign(this.jump)===direction?this.jump+direction:direction
      if(Math.abs(this.jump)<3)return null
    }
    this.jump=0
    this.lastAccepted=h.openness
    const distance=Math.abs(h.openness-this.stroke)
    const speed=8+16*clamp(distance*4)
    this.stroke=mix(this.stroke,h.openness,1-Math.exp(-dt*speed))
    if(++this.samples<3||at-this.strokeStart<38)return null
    const value=expandResponse(this.stroke,tuning.spreadGain)
    const goal=value<.012?0:value>.988?1:value
    if(this.steady===null||goal===0||goal===1||Math.abs(this.steady-goal)>.009)this.steady=goal
    return this.steady
  }
  update(landmarks,at,aspect=4/3,zoom=1,tuning={}) {
    const out={action:null,rotate:0,scale:null,spread:null,aim:null,status:'Show your hand'}
    const hands=landmarks.filter(hand=>hand?.length===21&&hand.every(p=>p&&Number.isFinite(p.x)&&
      Number.isFinite(p.y)&&Number.isFinite(p.z??0))).map(hand=>describe(hand,aspect)).filter(h=>h.size>.041)
    const dt=clamp((at-this.lastTime)/1000,.012,.18)
    this.lastTime=at
    if(!hands.length){
      this.candidate=''
      this.jump=0
      if(at-this.lastSeen>155){this.sx=null;this.clearStroke()}
      if(at-this.lastSeen>335){
        if(this.held)out.action='release'
        this.reset()
      }else out.status='Tracking'
      return out
    }
    this.lastSeen=at
    if(hands.length===2){
      if(this.held)out.action='release'
      this.held=this.touching=false
      this.candidate=this.pose=''
      this.sx=null
      this.clearStroke()
      const separation=Math.hypot((hands[0].x-hands[1].x)*aspect,hands[0].y-hands[1].y)
      if(!this.reference||this.missingAt!==null&&at-this.missingAt>225){
        this.reference={initial:Math.max(separation,.125),zoom}
        this.filtered=separation
      }
      this.missingAt=null
      this.filtered=mix(this.filtered,separation,1-Math.exp(-dt*11.5))
      out.scale=clamp(this.reference.zoom*(this.filtered/this.reference.initial)**.84,.68,1.74)
      out.status='Zooming'
      this.suppressUntil=at+240
      return out
    }
    if(this.reference){
      this.missingAt??=at
      if(at-this.missingAt<205){out.status='Zooming';return out}
      this.reference=null
    }
    const h=hands[0]
    const factor=1-Math.exp(-dt*13)
    const delta=this.sx==null?0:h.x-this.sx
    this.sx=this.sx==null?h.x:mix(this.sx,h.x,factor)
    this.px=this.px==null?h.px:mix(this.px,h.px,factor)
    this.py=this.py==null?h.py:mix(this.py,h.py,factor)
    const near=h.canPinch && h.gap<(this.touching?.465:.29)
    this.touching=near
    if(at<this.suppressUntil){out.status='Tracking';return out}
    out.aim={x:clamp((this.px-.5)*1.34+.5),y:clamp((this.py-.5)*1.28+.5)}
    const pose=near?'pinch':this.held?'release':h.fist?'fist':h.palm?'palm':'move'
    if(pose!==this.candidate){this.candidate=pose;this.started=at;this.frames=1}
    else this.frames++
    const holdMs={pinch:98,release:108,palm:176,fist:154,move:134}[pose]
    if(this.frames>=3 && at-this.started>=holdMs && this.pose!==pose){
      this.pose=pose
      if(pose==='pinch'){this.held=true;out.action='grab'}
      if(pose==='release'){
        this.held=false
        this.suppressUntil=at+245
        out.action='release'
      }
      if(pose==='palm')out.action='scatter'
      if(pose==='fist')out.action='gather'
    }
    // Categorical actions are used as discrete pose notifications only.
    // Neither event is the value that drives the geometry.
    if(near||this.held||out.action==='release'){
      this.clearStroke()
    }else{
      out.spread=this.follow(h,at,dt,tuning)
      if(!this.jump&&Math.abs(delta)>.008&&Math.abs(delta)<.26){
        out.rotate=clamp(delta*factor*5.45,-.24,.24)*gain('rotationGain',tuning.rotationGain)
      }
    }
    const percent=out.spread==null?'':Math.round(out.spread*100)+'%'
    out.status= this.held?'Holding':near?'Pick a photo':Math.abs(out.rotate)>.043?'Rotating':
      out.spread===0?'Fist · Gather':out.spread===1?'Open · Scatter':percent?'Spread '+percent:'Tracking'
    return out
  }
}
