export const TAU = Math.PI * 2
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x))
export const mix = (a, b, t) => a + (b - a) * t
export const damp = (from, to, rate, dt) => mix(from, to, 1 - Math.exp(-rate * dt))
export function smooth(a, b, x) {
  const t = clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}

export function random(seed=25) {
  let x = seed >>> 0
  return () => {
    x = (x + 0x6D2B79F5) >>> 0
    let b = Math.imul(x ^ (x >>> 15), 1 | x)
    b = b + Math.imul(b ^ (b >>> 7), 61 | b) ^ b
    return ((b ^ (b >>> 14)) >>> 0) / 4294967296
  }
}

export const STAR_Y = 6.32
export const APEX = 5.96
export const CAMERA = 16.5
export const CENTER = 3.04
export const SHOW_SECONDS = 9.6
export const PHOTO_SWING = .34
export const PHOTO_ORBIT = .94
export const DEFAULT_POSE = Object.freeze({rotate:0,zoom:1})

export function framing(width, height) {
  const aspect = width/height
  const phone = aspect < .83
  const small = height < 560
  const base = small ? .67 : phone ? .665 : .706
  const top = small ? .125 : phone ? .146 : .112
  const viewHeight = Math.max(STAR_Y/(base-top), 5.46/aspect)
  const cy = (base - .5)*viewHeight
  return {aspect, width, height, phone, small, base, cy, viewHeight,
    ratio:height/viewHeight, viewWidth:viewHeight*aspect,
    fov:Math.atan(viewHeight/(CAMERA*2))*360/Math.PI}
}

// The star descends with the whole canopy, pauses alone, then traces an ascending helix.
// The growing edge trails the star and stops exactly at the top of the fir.
export function choreography(t, reduced=false) {
  if (t == null || t >= SHOW_SECONDS) return {grow:1.32, star:[0,STAR_Y,0], spin:0,
    turn:0, flash:0, rising:0, reveal:1, warmth:t==null ? .43 : 1, shrink:0, opening:false}
  const fall = smooth(0,1.32,t)
  const rise = smooth(1.9,8.86,t)
  const glow = smooth(1.15,1.74,t) - smooth(1.86,2.6,t)
  const sweep = Math.sin(Math.PI*rise)
  const theta = 2*Math.PI*(2.6*rise-.15)
  const orbit = (reduced ? .03 : .52)*sweep*(1-.45*rise)
  const sy = mix(STAR_Y,.68,fall) + rise*(STAR_Y-.68)
  const grow = t < 1.65 ? 1.32*(1-fall) : 1.32*smooth(2.18,9.32,t)
  const flash = smooth(8.43,8.97,t) - smooth(8.97,9.6,t)
  return {
    grow, shrink:t<1.65 ? fall : 0, star:[Math.cos(theta)*orbit,sy,Math.sin(theta)*orbit],
    spin:(reduced?.12:1)*TAU*(smooth(0,1.8,t)+2*smooth(1.55,9.35,t)),
    turn:reduced?0:TAU*(.36*fall+.64*smooth(1.35,9.46,t)),
    flash: (reduced ? .32 : 1)*(flash+.55*glow),
    rising:smooth(.4,1.37,t)*(1-smooth(8.38,9.5,t)),
    reveal:1-smooth(.03,.72,t)+smooth(8.15,9.4,t),
    warmth:.43 + .57*fall, opening:true
  }
}

export function nebulaPosition(rand) {
  // Equal-area spherical directions plus plumes about a Fibonacci sphere.
  // Seven draws per particle keep every pre-existing tree vertex repeatable.
  const component=rand(),r=rand(),a=rand(),b=rand(),j=rand(),k=rand(),l=rand()
  const plume=component<.723
  const radius=.097+9.63*Math.pow(r,plume?1.089:.57)
  let y=2*a-1,theta=TAU*b
  if(plume){
    const lane=Math.floor(l*38)
    const scatter=.026+.189*j*j
    const tilt=Math.acos(1-2*(lane+.5)/38)+scatter*(a+b-1)
    y=Math.cos(tilt)
    theta=lane*2.39996323+(k-.5)*scatter*1.91/Math.max(.29,Math.sin(tilt))+.088*r
  }
  const planar=radius*Math.sqrt(Math.max(0,1-y*y))
  return [planar*Math.cos(theta),radius*y,planar*Math.sin(theta)]
}

export class Motion {
  constructor(reduced=false) {
    this.reduced=reduced
    this.mode='preview'
    this.reset()
    this.time=0
    this.turn=0
    this.zoom=1
    this.spread=0
    this.elapsed=null
    this.auto=true
    this.engaged=false
    this.wind=0
  }
  reset() {
    if(Number.isFinite(this.turn)){
      const loops=Math.round(this.turn/TAU)*TAU
      this.turn-=loops
      if(this.orbitOrigin!=null)this.orbitOrigin-=loops
    }
    this.targetTurn=0
    this.targetZoom=1
    this.scatter=false
    this.targetSpread=0
    this.direct=false
    if(!this.spread)this.orbitOrigin=null
    this.velocity=0
    this.idle=0
  }
  play() {
    this.reset()
    this.mode='rise'
    this.elapsed=0
  }
  finish() {
    this.elapsed=SHOW_SECONDS
    this.mode='tree'
    this.reset()
  }
  rotate(delta,velocity=0) {
    this.targetTurn+=delta
    this.velocity=clamp(velocity,-5,5)
    this.idle=0
  }
  magnify(value) {
    this.targetZoom=clamp(value,.68,1.74)
    this.idle=0
  }
  setScatter(on) {
    this.setExpansion(on?1:0,false)
  }
  setExpansion(value,direct=true){
    if (this.mode==='rise') return
    if(!Number.isFinite(value))return
    const target=clamp(value)
    if(this.orbitOrigin==null&&target>0)this.orbitOrigin=this.turn
    if(Math.abs(target-this.targetSpread)>.004)this.idle=0
    this.targetSpread=target
    this.direct=direct
    // A latch for controls and sound. It never determines the animation fraction.
    this.scatter=this.scatter?target>.035:target>.09
    this.mode=this.scatter?'stars':this.elapsed===null?'preview':'tree'
  }
  advance(dt, frozen=false) {
    this.time+=dt
    this.wind+=dt*(this.reduced?.24:1)
    if(this.mode==='rise'){
      this.elapsed+=dt
      if(this.elapsed>=SHOW_SECONDS) this.finish()
    }
    if(!frozen && !this.engaged) {
      this.idle+=dt
      this.targetTurn+=this.velocity*dt
      this.velocity*=Math.exp(-4.6*dt)
      if(this.auto && !this.reduced && this.mode!=='rise') {
        this.targetTurn+=smooth(1.2,3.7,this.idle)*dt*(this.scatter?.043:.068)
      }
    }
    this.turn=damp(this.turn,this.targetTurn,9.8,dt)
    this.zoom=damp(this.zoom,this.targetZoom,7.7,dt)
    if(dt>0){
      this.spread=damp(this.spread,this.targetSpread,this.direct?17:this.reduced?6:2.25,dt)
      if(Math.abs(this.spread-this.targetSpread)<.001)this.spread=this.targetSpread
      if(this.spread===0)this.orbitOrigin=null
      // Rebase only where the projected photo orbit is periodic. Doing this
      // mid-stroke could switch the direction of the return arc in one frame.
      else if(this.orbitOrigin!=null){
        const delta=this.turn-this.orbitOrigin
        if(this.spread>=PHOTO_ORBIT||this.spread<=PHOTO_SWING){
          this.orbitOrigin+=TAU*Math.round(delta/TAU)
        }else if(Math.abs(delta)>Math.PI){
          // Keep the prints within a half-turn of their branches while in
          // transit. The tree and its particles keep rotating freely.
          this.orbitOrigin=this.turn-Math.sign(delta)*Math.PI
        }
      }
    }
    return choreography(this.elapsed,this.reduced)
  }
}
