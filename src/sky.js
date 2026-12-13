import * as T from '../vendor/three.module.min.js'
import { globals } from './particles.js'
import { picture } from './resources.js'

const vertex=`
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`
// A stationary landscape, dynamic curtains of light above it, reflected light in the snow.
// All custom passes use display-referred RGB, preserving very fine blue and gold sparks.
const sky=globals+`
  varying vec2 vUv;
  uniform sampler2D plate;
  uniform float portrait, intensity;
  uniform vec2 floorPoint;
  uniform vec3 flareA,flareB;

  vec3 polarLight(vec2 p,vec3 night){
    float x=p.x;
    float t=wind*.16;
    float mask=smoothstep(.55,.96,p.y);
    float curve=.816+.08*sin(4.4*x+t*.8)+.047*sin(8.3*x-t*.58)+.025*cos(16.2*x+t);
    float u=x+.036*sin(x*19.+t*.6)+.028*sin(t+7.1*x)+p.y*.079;
    float ray=sin(530.*u+t)+.68*sin(261.*u+t*1.9)+.92*cos(125.*u-t);
    float f=p.y-curve;
    float arc=smoothstep(-.047,.018,f)*exp(-abs(f)*12.5);
    float sheet=arc*(.67+.102*ray+.15*sin(73.*u+t));
    float shimmer=clamp((night.g-night.r)*2.,0.,1.);
    vec3 band=mix(vec3(.025,.39,.335),vec3(.19,.13,.46),smoothstep(.03,.16,f));
    return (night*(1.+(.16*sin(u*31.+t*2.2)+.077*ray)*shimmer*mask)
      +band*sheet*.42*mask);
  }
  void main(){
    vec2 p=vUv;
    vec2 tc=p;
    float aspect=screen.x/screen.y;
    if(silver>.5){
      // A cool treatment of the project's own two landscape plates.
      float ref=portrait>.5?.52:1.78;
      tc.x=.5+(tc.x-.5)*clamp(aspect/ref,.82,1.);
      float horizon=portrait>.5?.348:.26;
      tc.y=p.y<floorPoint.y?p.y*horizon/floorPoint.y:
        horizon+(p.y-floorPoint.y)*(1.-horizon)/(1.-floorPoint.y);
      vec3 landscape=texture2D(plate,tc).rgb;
      vec3 baseColor=polarLight(p,landscape)*vec3(.46,.63,.69);
      baseColor*=.58+.42*smoothstep(0.,.45,p.y);
      baseColor*=1.-.26*exp(-7.*abs(p.x-.5));
      baseColor+=vec3(.004,.013,.032);
      vec2 groundUV=(p-floorPoint)*vec2(aspect,1.);
      float d=length(groundUV*vec2(1.,5.35));
      vec2 axis=groundUV-vec2(0.,.29);
      float light=smoothstep(.02,.53,grow)*(1.-spread);
      vec3 pool=vec3(.56,.74,1.)*(.18*exp(-d*7.)+.035*exp(-abs(d-.19)*21.));
      vec3 haze=vec3(.069,.083,.15)*exp(-5.3*length(axis*vec2(1.36,.69)));
      baseColor+=(pool+haze)*light;
      baseColor+=vec3(.17,.24,.39)*exp(-d*9.)*(rise+flash);
      baseColor+=vec3(.11,.085,.14)*spread*exp(-6.1*length(axis));
      gl_FragColor=vec4(baseColor,1.);
      return;
    }
    float wide=portrait>.5?.52:1.78;
    float crop=clamp(aspect/wide,portrait>.5?.986:.8,1.);
    tc.x=.5+(tc.x-.5)*crop;
    float horizon=portrait>.5?.348:.26;
    tc.y=mix(tc.y*horizon/floorPoint.y,
      horizon+(tc.y-floorPoint.y)*(1.-horizon)/(1.-floorPoint.y),
      smoothstep(floorPoint.y-.06,floorPoint.y+.06,tc.y));
    vec3 col=texture2D(plate,tc).rgb;
    vec2 uv=(p-.5)*vec2(aspect,1.);
    col=polarLight(p,col);
    col*=vec3(.86,.88,.957);
    float vin=dot((p-.5)*vec2(1.,.87),(p-.5)*vec2(1.,.87));
    col*=1.-.52*vin;
    col*=.49+.51*smoothstep(0.,.34,p.y);
    col*=1.-.34*smoothstep(.89,1.,p.y);
    vec2 base=(p-floorPoint)*vec2(aspect,1.);
    float d=length(base*vec2(1.,5.7));
    vec3 gold=vec3(1.,.676,.299);
    vec3 pool=mix(vec3(.48,.791,1.),gold,warmth);
    float energy=smoothstep(.02,.44,grow)*(1.-spread);
    float haze=exp(-5.8*length(vec2(uv.x*1.42,uv.y-.018)));
    col+=vec3(.028,.135,.22)*haze*energy;
    if(spread>.002){
      float dist=length(base-vec2(0.,.299));
      col*=1.-.225*spread;
      col+=spread*(vec3(.267,.144,.454)*exp(-dist*4.5)+gold*exp(-dist*18.)*.54);
    }
    col*=1.-.56*(1.-smoothstep(.06,.24,d))*energy;
    col+=pool*(.37*exp(-d*12.)+.133*exp(-abs(d-.176)*18.))*(energy+.49*flash);
    col+=gold*rise*.26*exp(-d*9.);
    col+=vec3(.68,.776,1.)*exp(-length(base*vec2(1.,2.43))*11.)*energy*.22;
    vec2 qA=(p-flareA.xy)*vec2(aspect,1.);
    vec2 qB=(p-flareB.xy)*vec2(aspect,1.);
    col+=vec3(.48,.341,.237)*flareA.z*exp(-length(qA)*6.78);
    col+=vec3(.359,.407,.495)*flareB.z*exp(-length(qB)*6.45);
    gl_FragColor=vec4(col*intensity,1.);
  }
`
export function scenicBackdrop(scene, uniforms) {
  const mapLoader=new T.TextureLoader()
  const cache=new Map()
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,vertexShader:vertex,fragmentShader:sky
  }))
  mesh.frustumCulled=false
  mesh.renderOrder=-100
  scene.add(mesh)
  const load=(phone,look)=>{
    const url=picture(phone?'polar-mobile':'polar-night')
    if(!cache.has(url))cache.set(url,mapLoader.loadAsync(url).catch(e=>{cache.delete(url);throw e}))
    return cache.get(url)
  }
  load.dispose=()=>{
    for(const pending of cache.values())pending.then(tex=>tex.dispose(),()=>{})
    cache.clear()
  }
  return load
}

const reduce=`
  varying vec2 vUv;
  uniform sampler2D source;
  uniform vec2 texel;
  uniform float threshold;
  vec3 fetchGlow(vec2 p){
    vec3 c=texture2D(source,p).rgb;
    float b=dot(c,vec3(.276,.55,.174));
    return c*smoothstep(threshold-.08,threshold+.24,b);
  }
  void main(){
    vec2 xy=texel*.726;
    vec3 sum=fetchGlow(vUv+xy)+fetchGlow(vUv-xy)
      +fetchGlow(vUv+vec2(xy.x,-xy.y))+fetchGlow(vUv+vec2(-xy.x,xy.y));
    gl_FragColor=vec4(sum*.25,1.);
  }
`
const finish=`
  varying vec2 vUv;
  uniform sampler2D source,l1,l2,l3,l4,l5;
  uniform float strength;
  void main(){
    vec3 base=texture2D(source,vUv).rgb;
    vec3 g=texture2D(l1,vUv).rgb*.22+texture2D(l2,vUv).rgb*.34+
      texture2D(l3,vUv).rgb*.54+texture2D(l4,vUv).rgb*.56+texture2D(l5,vUv).rgb*.57;
    vec3 color=base+g*strength*(1.-base*.71);
    color+=(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))))-.5)*.004;
    gl_FragColor=vec4(color,1.);
  }
`

// A five-octave bloom pyramid. No multisample target or full-resolution blur.
export class Glow {
  constructor(renderer) {
    this.renderer=renderer
    this.main=new T.WebGLRenderTarget(4,4,{depthBuffer:true})
    this.mips=Array.from({length:5},()=>new T.WebGLRenderTarget(2,2,{depthBuffer:false}))
    this.camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
    this.screen=new T.Scene()
    const opts={vertexShader:vertex,depthTest:false,depthWrite:false}
    this.pass=new T.ShaderMaterial({...opts,fragmentShader:reduce,uniforms:{
      source:{value:null},threshold:{value:0},texel:{value:new T.Vector2()}
    }})
    this.composite=new T.ShaderMaterial({...opts,fragmentShader:finish,uniforms:{
      source:{value:this.main.texture},strength:{value:1},
      ...Object.fromEntries(this.mips.map((m,i)=>['l'+(i+1),{value:m.texture}]))
    }})
    this.plane=new T.Mesh(new T.PlaneGeometry(2,2),this.pass)
    this.plane.frustumCulled=false
    this.screen.add(this.plane)
  }
  resize(w,h) {
    this.main.setSize(w,h)
    this.mips.forEach((m,i)=>m.setSize(Math.max(1,Math.round(w/2**(i+1))),Math.max(1,Math.round(h/2**(i+1)))))
  }
  draw(scene,camera,strength) {
    const gpu=this.renderer
    gpu.setRenderTarget(this.main)
    gpu.render(scene,camera)
    this.plane.material=this.pass
    let src=this.main
    const u=this.pass.uniforms
    for (let i=0;i<this.mips.length;i++) {
      u.source.value=src.texture
      u.texel.value.set(1/src.width,1/src.height)
      u.threshold.value=i===0?.56:-.3
      const target=this.mips[i]
      gpu.setRenderTarget(target)
      gpu.render(this.screen,this.camera)
      src=target
    }
    this.composite.uniforms.strength.value=strength
    this.plane.material=this.composite
    gpu.setRenderTarget(null)
    gpu.render(this.screen,this.camera)
  }
}
