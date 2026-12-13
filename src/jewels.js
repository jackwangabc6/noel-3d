import * as T from '../vendor/three.module.min.js'
import { globals, dispersal } from './particles.js'
import { TAU } from './motion.js'

const vertex=globals+dispersal+`
  attribute vec3 offset,glass,nova;
  attribute vec2 measure;
  varying vec3 vNormal,vView,vColor;
  varying float phase;
  void main(){
    float grown=germinate(offset,measure.y);
    vec3 mid=body(offset,nova,measure.y,grown);
    float scale=measure.x*(1.-spread*.24)*smoothstep(.44,1.,grown);
    scale*=smoothstep(3.9,6.4,-(modelViewMatrix*vec4(mid,1.)).z);
    #ifdef CAP
      vec3 local=position*vec3(.31,.31,.31)+vec3(0.,1.055,0.);
      vColor=vec3(.96,.764,.39);
    #else
      vec3 local=position;
      vColor=glass;
    #endif
    vec4 mv=modelViewMatrix*vec4(mid+local*scale,1.);
    gl_Position=projectionMatrix*mv;
    vNormal=normalize(normalMatrix*normal);
    vView=-mv.xyz;
    phase=measure.y;
  }
`
const fragment=globals+`
  varying vec3 vNormal,vView,vColor;
  varying float phase;
  float glint(vec3 n, vec3 h, float p){
    return pow(max(0.,dot(n,normalize(h))),p);
  }
  void main(){
    vec3 n=normalize(vNormal);
    vec3 v=normalize(vView);
    vec3 r=reflect(-v,n);
    vec3 top=vec3(.39,.69,1.);
    vec3 bottom=vec3(.39,.27,.2);
    float fresnel=pow(1.-clamp(dot(v,n),0.,1.),2.6);
    float rim=pow(1.-abs(dot(v,n)),1.17);
    float side=glint(n,vec3(-.49,.68,.32),1.65);
    vec3 albedo=vColor*(.21+.36*n.y+.43*side+.48*pow(1.-abs(n.y),2.));
    albedo+=vColor*glint(n,vec3(.19,-.6,.72),4.)*.72;
    float strip=exp(-abs(r.y+.39)*6.7);
    vec3 tint=albedo+mix(bottom,top,smoothstep(-.5,.5,r.y))*(.16*strip+.43*fresnel);
    tint+=rim*(vec3(.29,.22,.128)+.35*vColor);
    tint+=vec3(1.,.96,.84)*(1.76*glint(n,vec3(-.36,.52,1.),65.)+
      .81*glint(n,vec3(.6,.34,.84),110.)+.4*glint(n,vec3(-.36,.52,1.),11.));
    tint+=vec3(.45,.78,.99)*glint(n,vec3(.69,-.221,.34),23.)*.74;
    float reflection=sin(phase*115.+atan(r.x,r.z)*11.+wind*.38);
    tint+=vec3(1.,.71,.29)*pow(abs(reflection),21.)*exp(-abs(r.y+.09)*17.);
    #ifdef CAP
      tint+=vec3(.17,.09,.016);
    #endif
    tint=mix(tint,tint*.72+vec3(.045,.057,.087)*fresnel,silver);
    gl_FragColor=vec4(tint,1.);
  }
`

export function ornaments(group,baubles,uniforms) {
  const list=[
    ['sphere',new T.SphereGeometry(1,18,13)],
    ['cap',new T.CylinderGeometry(.76,1.,1.,11)]
  ]
  for(const [name,model] of list) {
    const geo=new T.InstancedBufferGeometry()
    geo.index=model.index
    geo.setAttribute('position',model.attributes.position)
    geo.setAttribute('normal',model.attributes.normal)
    for(const [key,attr,size] of [
      ['offset','pos',3],['glass','color',3],['nova','nova',3],['measure',null,2]
    ]) {
      const buffer=new Float32Array(baubles.flatMap(o=>attr?o[attr]:[o.size,o.phase]))
      geo.setAttribute(key,new T.InstancedBufferAttribute(buffer,size))
    }
    geo.instanceCount=baubles.length
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms,vertexShader:vertex,fragmentShader:fragment,defines:name==='cap'?{CAP:1}:{}
    }))
    mesh.frustumCulled=false
    group.add(mesh)
  }
}

function starMesh() {
  const verts=[],colors=[]
  const add=(a,b,c,shade)=>{verts.push(...a,...b,...c);colors.push(shade,shade,shade)}
  const ring=(i,s,z)=>{
    const a=Math.PI*.5+i/10*TAU
    const radius=i%2?.434:1.
    return [Math.cos(a)*radius*s,Math.sin(a)*radius*s,z]
  }
  for(let i=0;i<10;i++){
    const j=i+1
    for(const sign of [-1,1]){
      const a=ring(i,.82,.072*sign)
      const b=ring(j,.82,.072*sign)
      const edge0=ring(i,1,0),edge1=ring(j,1,0)
      const tip=[0,0,.39*sign]
      const ridge=ring(i+(i%2?1:0),.54,.24*sign)
      add(a,b,ridge,i%2?.76:1.12)
      add((i%2?a:b),tip,ridge,i%2?.95:1.18)
      add(a,b,edge0,1.23)
      add(b,edge0,edge1,i%2?1.32:1.04)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setAttribute('shade',new T.Float32BufferAttribute(colors,1))
  g.computeVertexNormals()
  return g
}

export function polaris(group,uniforms) {
  const star=new T.Mesh(starMesh(),new T.ShaderMaterial({uniforms,side:T.DoubleSide,
    vertexShader:`
      varying float brightness;
      attribute float shade;
      void main(){
        vec3 n=normalize(normalMatrix*normal);
        brightness=shade*(.66+.41*abs(dot(n,normalize(vec3(-.31,.5,.76)))));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,fragmentShader:globals+`
      varying float brightness;
      void main(){
        vec3 color=mix(vec3(.94,.379,.041),vec3(1.,.94,.69),smoothstep(.52,1.31,brightness));
        color=mix(color,vec3(.98,.983,1.)*(.76+.29*brightness),silver);
        gl_FragColor=vec4(color+vec3(flash*.22),1.);
      }
    `}))
  const corona=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:globals+`
      varying vec2 vP;
      void main(){
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        mv.xy+=position.xy*(1.69+flash*.98+silver*.24);
        gl_Position=projectionMatrix*mv;
        vP=position.xy;
      }
    `,fragmentShader:globals+`
      varying vec2 vP;
      float crossStar(vec2 p,float sharp){
        p=abs(p);
        float ray=min(p.x,p.y);
        return exp(-ray*sharp)*exp(-length(p)*5.8);
      }
      void main(){
        float d=length(vP);
        if(silver>.5){
          vec2 q=spin(.36*sin(wind*.85)+rise*wind*.57)*vP;
          float halo=.295*exp(-d*4.9)+.51*exp(-d*13.)+1.2*exp(-d*d*198.);
          float star=crossStar(q,131.)*2.72+crossStar(spin(.78)*q,236.)*.58;
          float line=exp(-abs(vP.y)*283.)*exp(-abs(vP.x)*2.1);
          float a=(halo+star+line*.57)*(.89+.11*sin(wind*2.84)+flash*.9+.19*rise);
          gl_FragColor=vec4(mix(vec3(.726,.814,1.),vec3(1.,.97,.886),exp(-d*5.)),
            a*(1.-smoothstep(.69,1.,d))*(1.-.72*spread));
          return;
        }
        vec2 p=spin(.2*sin(.68*wind))*vP;
        float rays=crossStar(p,182.)*.62+crossStar(spin(.78)*p,255.)*.32;
        float lens=exp(-abs(vP.y)*453.)*exp(-abs(vP.x)*3.1);
        float a=.34*exp(-d*3.9)+.35*exp(-d*12.)+rays+.51*lens;
        float pulse=.91+.074*sin(wind*2.8)+.81*flash+.21*rise;
        a*=pulse*(1.-smoothstep(.67,1.,d))*mix(.28,1.,smoothstep(.083,.19,d));
        gl_FragColor=vec4(mix(vec3(1.,.594,.193),vec3(1.,.863,.6),rise*.38),a);
      }
    `}))
  corona.renderOrder=10
  corona.frustumCulled=false
  group.add(star,corona)
  const p=new T.Vector3()
  return (motion,state)=>{
    star.position.copy(uniforms.starPosition.value)
    corona.position.copy(star.position)
    const scale=(.352+.125*state.rising+.082*state.flash)*(1.-motion.spread*.51)
    star.scale.setScalar(scale*(uniforms.silver.value?.47+.16*state.rising:1))
    star.rotation.set(.044*Math.cos(motion.wind),state.spin-group.rotation.y+.35*Math.sin(motion.wind*.86),.041*Math.sin(motion.wind*1.08))
    star.getWorldPosition(p)
    return p
  }
}
