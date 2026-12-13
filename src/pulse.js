import {clamp} from './motion.js'

// Estimate a beat from rises in the bass band for user-supplied recordings.
// An unreliable estimate returns null so a quiet introduction still has lights.
export class Pulse {
  constructor(){
    this.last=-Infinity
    this.low=0
    this.intervals=[]
    this.beat=null
  }
  push(time,power){
    const step=power-this.low
    this.low=power
    if(step<.063||power<.22||time-this.last<.28)return
    const interval=time-this.last
    this.last=time
    if(interval>1.52){
      this.intervals=[]
      this.beat=null
      return
    }
    let d=interval
    if(d>.78)d/=2
    if(d<.343)d*=2
    this.intervals.push(d)
    if(this.intervals.length>9)this.intervals.shift()
    if(this.intervals.length<3)return
    const sorted=this.intervals.slice().sort((a,b)=>a-b)
    const mid=sorted[Math.floor(sorted.length/2)]
    const cluster=sorted.filter(n=>Math.abs(n-mid)<.057)
    this.beat=cluster.length>=3?cluster.reduce((a,v)=>a+v)/cluster.length:null
  }
  until(time){
    if(!this.beat||time-this.last>1.52)return null
    return clamp(this.beat-(time-this.last)%this.beat,0,this.beat)
  }
}

// Offline exports already have decoded samples. Select nearby musical attacks
// directly, retaining the planned timing when a section has no clear accent.
export function alignCues(cues,samples,rate,start,duration){
  const stride=Math.round(.012*rate)
  const peaks=[]
  let baseline=0,previous=0
  const end=Math.floor((duration-start)*rate)
  for(let i=0;i<end;i+=stride){
    let e=0
    for(let j=0;j<stride;j++){
      const v=samples[(i+j)%samples.length]
      e+=v*v
    }
    const power=Math.sqrt(e/stride)
    const flux=power-previous
    if(power>baseline*1.25&&flux>.012)peaks.push({t:start+i/rate,flux})
    previous=power
    baseline=baseline*.83+power*.17
  }
  let last=start
  for(const cue of cues){
    let best=0,next=cue.at
    for(const p of peaks){
      const distance=Math.abs(p.t-cue.at)
      if(distance>.192||p.t<last+.18)continue
      const value=p.flux*(1-distance/.2)
      if(value>best){best=value;next=p.t}
    }
    cue.at=Math.max(last+.142,next)
    last=cue.at
  }
}
