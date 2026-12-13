import * as T from '../vendor/three.module.min.js'
import { random, clamp, TAU } from './motion.js'
import { attributes, globals } from './particles.js'

const vertex=globals+`
  uniform float age,radius,style,rocket;
  uniform vec2 center;
  attribute vec4 spark;
  varying float opacity,tint;
  varying vec3 light;
  void main(){
    float lag=spark.x;
    float seed=spark.y;
    float speed=spark.z;
    float bright=spark.w;
    float t=max(age-lag*(.43+.39*seed),0.);
    float lane=1.-lag;
    float v=1.-exp(-2.14*t);
    float ease=t*t*(.124+.058*seed);
    vec3 dir=position;
    vec2 pos=dir.xy*radius*(.6+speed*.45)*v;
    pos*=1.+dir.z*.1;
    pos.y-=ease*radius;
    pos.x+=t*t*.004;
    vec2 aspect=vec2(screen.y/screen.x,1.);
    float core=1.-smoothstep(.0,.08,lag);
    float dotSize=2.4+bright*1.02+core*2.75;
    float intensity=pow(lane,1.52)*(.24+.67*bright)*(.23+core*1.12);
    intensity*=1.-smoothstep(.38+.51*seed,1.21+seed,age);
    intensity*=mix(.74+.26*cos(4.5*seed+t*27.),1.,core);
    intensity*=smoothstep(.002,.119,t);
    intensity*=mix(1.,.26+.74*abs(cos(seed*16.+t*26.)),smoothstep(.7,1.2,t));
    tint=seed;
    if(rocket>.5) {
      float k=clamp((age+.74)/.74,0.,1.);
      float prev=clamp(k-lag*.45,0.,1.);
      pos.y=-(center.y-.283)*(1.-prev)*(.85-.45*prev);
      pos.x=.027*sin(prev*4.)*(1.-prev)+.011*lag*(seed-.5);
      intensity=(1.-lag)*smoothstep(.0,.13,k)*(1.-smoothstep(.0,.22,age))*(.65+core*.28);
      dotSize=3.4+core*3.3;
    }
    vec2 p=center+pos*aspect;
    gl_Position=vec4(p*2.-1.,.995,1.);
    gl_PointSize=max(1.,pixel*dotSize*(.56+.65*core));
    opacity=intensity;
    light=mix(vec3(1.,.95,.76),vec3(1.),bright);
    if(opacity<.004) gl_Position=vec4(3.,3.,3.,1.);
  }
`
const fragment=`
  varying vec3 light;
  varying float opacity,tint;
  uniform vec3 color,pollen;
  uniform float rocket;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float d=dot(p,p);
    if(d>1.)discard;
    vec3 c=mix(color,pollen,step(.824,tint));
    if(rocket>.5)c=vec3(1.,.715,.342);
    c=mix(c,light,.32*min(1.,opacity));
    gl_FragColor=vec4(c,(exp(-d*3.65)+.21*exp(-d*1.3))*opacity);
  }
`
// Narrow strips trace each ember's recent ballistic path. The head and the
// strip share the same coefficients, even when viewed in a portrait viewport.
const pathVertex=globals+`
  uniform float age,radius;
  uniform vec2 center;
  attribute vec4 spark;
  attribute float side;
  varying float edge,heat,seed;
  void main(){
    seed=spark.y;
    float lag=spark.x;
    float elapsed=max(age-lag*(.46+.54*seed),0.);
    float v=1.-exp(-2.14*elapsed);
    vec2 dir=position.xy*radius*(.6+spark.z*.45)*(1.+position.z*.1);
    vec2 gravity=vec2(.004,-radius*(.124+.058*seed));
    vec2 pos=dir*v+elapsed*elapsed*gravity;
    vec2 tangent=dir*(2.14*(1.-v))+2.*elapsed*gravity;
    vec2 normal=normalize(vec2(-tangent.y,tangent.x)+1.e-7);
    float width=max(1.02,pixel*(1.65+spark.w*.74));
    pos+=normal*side*width/screen.y;
    vec2 p=center+pos*vec2(screen.y/screen.x,1.);
    gl_Position=vec4(p*2.-1.,.995,1.);
    edge=side;
    float light=(1.-smoothstep(.49+.44*seed,1.31+seed,age));
    float head=pow(1.-lag,1.21);
    heat=light*head*smoothstep(.012,.17,elapsed)*(.49+.63*spark.w);
    heat*=.9+.1*sin(elapsed*49.+seed*180.);
  }
`
const pathFragment=`
  varying float edge,heat,seed;
  uniform vec3 color,pollen;
  void main(){
    vec3 c=mix(color,pollen,step(.824,seed));
    float core=exp(-15.*edge*edge);
    float falloff=core*.75+exp(-3.9*edge*edge)*.26;
    gl_FragColor=vec4(mix(c*c,c,clamp(heat+.41,0.,1.)),heat*falloff);
  }
`
function burstShape(rand,kind){
  const p=[],s=[],tail=[],tailSpecs=[]
  const rays=[],pathSpecs=[],sides=[],indices=[]
  const count=[159,154,127,181][kind]
  const strands=18
  for(let i=0;i<count;i++){
    let angle=i*2.399963+rand()*.039, z=rand()*2-1
    let power=.56+.44*rand(), length=Math.sqrt(1-z*z)
    if(kind===0){ z=i/count*2-1;length=Math.sqrt(1-z*z);power=.92+rand()*.13 }
    if(kind===1) { length=.28+.74*rand();power=.99 }
    if(kind===2 && i%3!==0){ angle=i*TAU/count; length=.73+.3*rand();power=.72+rand()*.31 }
    if(kind===3) { angle=Math.floor(i/9)*TAU/22+rand()*.08; length=rand()**.6 }
    const x=Math.cos(angle)*length,y=Math.sin(angle)*length
    const seed=rand(),luma=.5+.5*rand()
    if(i%2===0 || kind===0 && i%3===1){
      const segments=16
      for(let j=0;j<=segments;j++){
        const id=sides.length
        for(const side of [-1,1]){
          rays.push(x,y,z)
          pathSpecs.push(j/segments,seed,power,luma)
          sides.push(side)
        }
        if(j)indices.push(id-2,id-1,id,id,id-1,id+1)
      }
    }
    for(let j=0;j<strands;j++) {
      p.push(x,y,z)
      s.push((j/strands)**1.15,seed,power,luma)
    }
  }
  for(let i=0;i<70;i++){
    tail.push(0,0,0)
    tailSpecs.push(i/70,rand(),0,rand())
  }
  const data=(pos,spec)=>attributes({position:new Float32Array(pos),spark:new Float32Array(spec)},{position:3,spark:4})
  const paths=data(rays,pathSpecs)
  paths.setAttribute('side',new T.Float32BufferAttribute(sides,1))
  paths.setIndex(indices)
  return [data(p,s),data(tail,tailSpecs),paths]
}
const colors=[
  [[1,.624,.22],[1,.902,.609]],
  [[1,.24,.29],[1,.76,.514]],
  [[.26,.818,1.],[.639,1.,.815]],
  [[1.,.58,.157],[1.,.91,.608]],
  [[.821,.548,1.],[1.,.587,.77]]
]
export class Fireworks {
  constructor(stage,boom) {
    this.stage=stage
    this.boom=boom
    this.rand=random(31123)
    this.active=false
    this.sequence=0
    this.next=0
    this.pool=Array.from({length:6},(_,i)=>{
      const params={...stage.u,age:{value:0},radius:{value:.158},center:{value:new T.Vector2()},
        style:{value:i%4},color:{value:new T.Vector3()},pollen:{value:new T.Vector3()}}
      const pair=burstShape(this.rand,i%4).map((shape,id)=>{
        const Item=id===2?T.Mesh:T.Points
        const mesh=new Item(shape,new T.ShaderMaterial({
          uniforms:{...params,rocket:{value:id}},vertexShader:id===2?pathVertex:vertex,fragmentShader:id===2?pathFragment:fragment,
          side:T.DoubleSide,forceSinglePass:true,
          transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending
        }))
        mesh.visible=false
        mesh.frustumCulled=false
        mesh.renderOrder=-13
        stage.scene.add(mesh)
        return mesh
      })
      return {pair,params,start:-10,sounded:true}
    })
    this.free=0
  }
  stop(){
    this.active=false
    this.pool.forEach(p=>{p.start=-10;p.sounded=true;p.pair.forEach(obj=>obj.visible=false)})
  }
  begin(){
    this.stop()
    this.active=true
    this.sequence=0
    this.next=this.stage.motion.time
  }
  launch(x,y,color,radius=.153,delay=.64,manual=false) {
    const slot=this.pool[this.free++%this.pool.length]
    slot.start=this.stage.motion.time+delay
    slot.sounded=false
    slot.manual=manual
    const u=slot.params
    u.center.value.set(x,y)
    u.radius.value=radius*(this.stage.view.phone?.61:1)
    const [a,b]=colors[color%colors.length]
    u.color.value.fromArray(a)
    u.pollen.value.fromArray(b)
  }
  show(dt,beatDuration,beatIn) {
    const m=this.stage.motion,view=this.stage.view
    const t=m.time, rand=this.rand
    if(this.active && t>=this.next && !m.scatter && m.mode==='tree'){
      const i=this.sequence++
      const x=view.phone ? .142+rand()*.053 : .198+rand()*.109
      const y=.59+rand()*.14
      const hit=beatIn==null?.63:clamp(beatIn+(beatIn<.42?beatDuration:0),.43,1.08)
      this.launch(i%2?1-x:x,y,i%5,i===0?.21:.149+rand()*.068,hit)
      if(i===0&&!m.reduced)this.launch(view.phone?.83:.764,.696,1,.171,hit+.31)
      if((i===2||i%5===4)&&!m.reduced)this.launch(i%2?x:1-x,.67+rand()*.13,(i+2)%5,.112,hit+.18)
      const beats=i===0?2:i<4?3:10+Math.floor(rand()*5)
      this.next=t+(m.reduced?18:beats*beatDuration)
    }
    const {flareA,flareB}=this.stage.u
    flareA.value.z=flareB.value.z=0
    for(const slot of this.pool){
      const age=t-slot.start
      const {pair,params:u}=slot
      if(age<-.76||age>2.65) {
        pair[0].visible=pair[1].visible=pair[2].visible=false
        continue
      }
      u.age.value=age
      pair[0].visible=pair[2].visible=age>0
      pair[1].visible=age<.21
      if(age>=0&&!slot.sounded){
        this.boom(u.center.value.x,u.radius.value)
        slot.sounded=true
      }
      if(age>0&&age<.5){
        const {x,y}=u.center.value
        const v=x<.5?flareA.value:flareB.value
        const bright=Math.exp(-age*6.84)*(m.reduced?.22:.7)
        if(v.z<bright)v.set(x,y,bright)
      }
    }
  }
}
