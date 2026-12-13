import {TAU,random,clamp} from './motion.js'
import {ensembleUrl} from './resources.js'
import {samples,sampleRate} from './ensemble.js'

const RATE=32000
// [reference pitch, seconds, attack, release, partials (ratio, level, time to 1/e)]
const recipes={
  piano:[60,4.35,.005,.34,[
    [1,.63,1.61],[1.0022,.31,1.85],[2.001,.32,.97],[2.004,.24,1.17],
    [3.006,.18,.69],[4.016,.134,.43],[5.03,.083,.28],[6.051,.058,.24],[7.076,.043,.19],[8.118,.048,.18],[9.15,.025,.094]]],
  bell:[76,3.23,.001,.52,[
    [1,.57,1.26],[1.004,.23,1.07],[2.008,.167,.65],[2.98,.15,.7],
    [4.18,.14,.33],[5.404,.117,.19],[6.78,.051,.21],[8.77,.037,.12]]],
  box:[76,2.88,.001,.43,[
    [1,.83,.856],[2.002,.17,.492],[3.01,.063,.31],[5.32,.159,.163],
    [8.97,.046,.107],[11.83,.078,.067],[14.28,.027,.04]]],
  harp:[62,2.83,.001,.22,[
    [1,.86,.97],[2,.34,.66],[3,.211,.43],[4,.053,.341],[5,.081,.134],[6,.055,.139],[7,.056,.067]]],
  keys:[60,4,.009,.31,[
    [1,.71,1.44],[1.0013,.35,1.65],[2,.094,.68],[3.001,.19,.43],[5.004,.078,.25],[7.015,.045,.15]]],
  bass:[40,2.91,.009,.141,[
    [1,.72,.68],[2,.442,.529],[3.002,.183,.376],[4.004,.069,.308],[5.009,.057,.14],[6.016,.041,.114]]],
  silk:[60,3.6,.32,.63,[
    [.994,.29,50],[.998,.426,50],[1.002,.36,50],[1.008,.235,50],
    [1.991,.133,50],[2.006,.156,50],[2.997,.097,50],[3.018,.071,50],
    [3.985,.034,50],[4.009,.064,50],[5.006,.033,50],[6.028,.019,50],[7.015,.022,50],[8.035,.021,50]]],
  sleigh:[70,.46,.001,.092,[
    [3.11,.26,.065],[4.96,.33,.079],[6.82,.37,.091],[7.05,.41,.081],
    [8.86,.21,.072],[10.135,.14,.063],[12.53,.19,.086],[12.98,.22,.09],[15.74,.12,.054],[19.21,.14,.063]]],
  brush:[70,.57,.008,.151,[]],
  thump:[55,.48,.005,.1,[]],
  boom:[43,2.32,.007,.31,[]],
  air:[64,1.86,.35,.51,[]]
}
const pitchHz=midi=>440*2**((midi-69)/12)
export const voices=Object.keys(recipes)

// Damped resonators are sampled only once. Altering playback rate shortens high
// notes naturally and keeps hundreds of notes off the main thread during a show.
export function sample(voice) {
  const [key,seconds,,,partials]=recipes[voice]
  const buffer=new Float32Array(Math.floor(seconds*RATE))
  const rand=random(key*535+voice.length)
  const base=pitchHz(key)
  for(const [ratio,amp,tau] of partials) {
    const freq=base*ratio
    if(freq>=RATE*.457)continue
    const angle=TAU*freq/RATE
    const k=2*Math.cos(angle),fall=Math.exp(-1/(RATE*tau))
    const start=voice==='silk'?rand()*TAU:rand()*.61
    let a=Math.sin(start-angle),b=Math.sin(start),gain=amp
    for(let i=0;i<buffer.length;i++){
      const y=k*b-a
      a=b
      b=y
      buffer[i]+=gain*y
      gain*=fall
    }
  }
  let lo=0,mid=0,sub=0,peak=0
  for(let i=0;i<buffer.length;i++) {
    const t=i/RATE,noise=rand()*2-1
    lo+=(noise-lo)*.108
    mid+=(noise-mid)*.44
    sub+=(lo-sub)*.018
    let x=buffer[i]
    if(voice==='brush') x=(noise-mid)*(.91+.14*Math.cos(t*84))*Math.exp(-t*10.7)
    else if(voice==='sleigh')x+=(noise-mid)*.65*(Math.exp(-t*29)+Math.exp(-Math.abs(t-.04)*84))
    else if(voice==='piano')x+=lo*.39*Math.exp(-t*58)
    else if(voice==='box')x+=(noise-lo)*.111*Math.exp(-t*224)
    else if(voice==='keys')x*=.89+.11*Math.sin(TAU*4.13*t)
    else if(voice==='thump')x=(Math.sin(TAU*(64*t+1.29*(1-Math.exp(-t*64))))+lo*.41)*Math.exp(-t*17.3)
    else if(voice==='boom') {
      const drops=rand()**53
      x=(sub*6+.52*lo)*Math.exp(-t*2.92)+.38*Math.sin(TAU*(51*t+1.61*(1-Math.exp(-t*23))))*Math.exp(-t*7)
      x+=(mid-lo)*drops*.62*Math.sin(3.15*Math.min(t,1))*Math.exp(-.9*t)
    }
    else if(voice==='air') x=(lo-sub)*Math.max(0,Math.sin(Math.PI*t/seconds))**2
    if(voice==='silk')x*=.86+.09*Math.sin(TAU*4.62*t)+.04*Math.sin(TAU*5.18*t)
    else x*=Math.min(1,(seconds-t)*15)
    buffer[i]=x
    peak=Math.max(peak,Math.abs(x))
  }
  const norm=(voice==='silk'?.77:1)/Math.max(peak,.0001)
  for(let i=0;i<buffer.length;i++)buffer[i]*=norm
  return {buffer,key,rate:RATE}
}
const cache=new Map()
const acoustic=new Map()
let pending
async function decodeEnsemble(){
  const ctx=new OfflineAudioContext(2,1,sampleRate)
  const response=await fetch(ensembleUrl())
  if(!response.ok)throw Error('Cannot read the local instrument bank')
  const source=await ctx.decodeAudioData(await response.arrayBuffer())
  const ready=new Map()
  for(const [name,key,start,frames,gain,attack] of samples){
    if(source.length<start+frames)throw Error('Incomplete sample bank')
    const clip=ctx.createBuffer(2,frames,sampleRate)
    for(let c=0;c<2;c++)clip.copyToChannel(source.getChannelData(c).subarray(start,start+frames),c)
    if(!ready.has(name))ready.set(name,[])
    ready.get(name).push({key,clip,gain,attack})
  }
  for(const [name,layers] of ready)acoustic.set(name,layers)
  return samples.length
}
export function loadEnsemble(){
  return pending??=decodeEnsemble().catch(()=>0)
}
function nearest(voice,key){
  return acoustic.get(voice)?.reduce((best,entry)=>
    Math.abs(entry.key-key)<Math.abs(best.key-key)?entry:best)
}
function prepare(id) {
  if(!cache.has(id))cache.set(id,sample(id))
  return cache.get(id)
}
export async function warmup(){
  const ready=loadEnsemble()
  for(const id of voices){
    if(!acoustic.has(id))prepare(id)
    await new Promise(resolve=>setTimeout(resolve,10))
  }
  return ready
}
export function level(ctx,param,target,rate=.034,at=ctx.currentTime) {
  param.cancelScheduledValues(at)
  param.setValueAtTime(param.value,at)
  param.setTargetAtTime(target,at,rate)
}
function space(ctx) {
  const length=Math.floor(ctx.sampleRate*2.93)
  const impulse=ctx.createBuffer(2,length,ctx.sampleRate)
  const rand=random(82742)
  for(let c=0;c<2;c++){
    const ch=impulse.getChannelData(c)
    let last=0
    for(let i=0;i<length;i++) {
      const t=i/ctx.sampleRate
      last=.58*last+.42*(rand()*2-1)
      ch[i]=last*clamp((t-.017)*60)*Math.exp(-t*2.47)
    }
    for(let j=0;j<8;j++)ch[Math.round(ctx.sampleRate*(.022+j*.011+rand()*.009))]+=1.87/(j+1)
  }
  const reverb=ctx.createConvolver()
  reverb.buffer=impulse
  return reverb
}
export class Orchestra {
  constructor(ctx) {
    this.ctx=ctx
    const limit=ctx.createDynamicsCompressor()
    limit.threshold.value=-13
    limit.knee.value=13
    limit.ratio.value=4
    limit.attack.value=.0035
    limit.release.value=.24
    const master=ctx.createGain()
    master.gain.value=.856
    limit.connect(master).connect(ctx.destination)
    this.music=ctx.createGain()
    this.fx=ctx.createGain()
    this.measure=ctx.createAnalyser()
    this.measure.fftSize=1024
    this.measure.smoothingTimeConstant=.42
    this.readings=new Uint8Array(this.measure.frequencyBinCount)
    this.music.connect(this.measure)
    this.measure.connect(limit)
    this.fx.connect(limit)
    const reverb=space(ctx)
    const wet=ctx.createGain()
    wet.gain.value=.34
    this.music.connect(reverb)
    this.fx.connect(reverb)
    reverb.connect(wet)
    wet.connect(limit)
    this.buffers=new Map()
  }
  play(bus,voice,key,time,len,volume,pan=0){
    const ctx=this.ctx
    const natural=nearest(voice,key)
    if(!natural&&!this.buffers.has(voice)){
      const info=prepare(voice)
      const b=ctx.createBuffer(1,info.buffer.length,info.rate)
      b.copyToChannel(info.buffer,0)
      this.buffers.set(voice,b)
    }
    const [ref,,syntheticAttack,release]=recipes[voice]
    const attack=natural?.attack??syntheticAttack
    const src=ctx.createBufferSource()
    src.buffer=natural?.clip??this.buffers.get(voice)
    const rate=2**((key-(natural?.key??ref))/12)
    src.playbackRate.value=rate
    if(voice==='silk'&&!natural){
      src.loop=true
      src.loopStart=.17
      src.loopEnd=3.48
    }
    const env=ctx.createGain()
    const p=ctx.createStereoPanner()
    p.pan.value=clamp(pan,-1,1)
    const begin=Math.max(time,ctx.currentTime)
    const sustain=Math.max(.02,len)
    const gain=volume*(natural?.gain??1)*(voice==='silk'?.86:voice==='box'?.81:1)
    env.gain.setValueAtTime(.00001,begin)
    env.gain.linearRampToValueAtTime(gain,begin+Math.min(attack,sustain*.6))
    env.gain.setValueAtTime(gain,begin+sustain)
    env.gain.exponentialRampToValueAtTime(.00001,begin+sustain+release*1.7)
    src.connect(env).connect(p).connect(bus)
    src.start(begin)
    src.stop(begin+sustain+release*1.7+.04)
    src.onended=()=>{src.disconnect();env.disconnect();p.disconnect()}
    return src
  }
  activity(){
    this.measure.getByteFrequencyData(this.readings)
    let a=0
    for(let i=0;i<84;i++)a+=this.readings[i]
    this.low=(this.readings[1]+this.readings[2]+this.readings[3]+this.readings[4])/1020
    return clamp(a/(84*142))
  }
  cue(type,x=.5,radius=.15,at=this.ctx.currentTime) {
    const now=at+.008
    const sound=(id,n,delay,len,gain,p=0)=>this.play(this.fx,id,n,now+delay,len,gain,p)
    if(type==='bloom'){
      sound('boom',42+Math.random()*4,.09,1.78,.179+radius*.58,(x-.5)*1.32)
      sound('brush',60,.19,.36,.067,(x-.5)*1.24)
      return
    }
    if(type==='gather'||type==='spread'){
      sound('air',type==='gather'?62:67,0,1.43,.36)
    }
    const notes={
      photo:[88,95,100],gather:[62,69,74,81,83,86,90],spread:[93,90,88,86,83,81,78],
      star:[79,86],finish:[67,74,83,91],return:[83,79],
      rise:[71,74,79,83,86,91]
    }[type]
    if(notes)notes.forEach((n,i)=>{
      const f=i/notes.length
      const pace=type==='rise'?.137:type==='finish'?.11:type==='star'?.17:.072
      sound(type==='photo'||type==='star'?'bell':type==='finish'?'harp':'box',n,i*pace,1.4,
        (type==='photo'?.377:type==='finish'?.228:type==='star'?.134:.186)*(1-.5*f),(f-.5)*.83)
    })
  }
}
