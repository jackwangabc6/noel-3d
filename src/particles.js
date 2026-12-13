import * as T from '../vendor/three.module.min.js'
import { random, TAU } from './motion.js'

export function attributes(buffer, sizes={position:3,ink:3,trait:4,nova:3}) {
  const geo=new T.BufferGeometry()
  for (const [k,n] of Object.entries(sizes)) geo.setAttribute(k,new T.BufferAttribute(buffer[k],n))
  return geo
}
export const globals=`
  uniform float clock,wind,grow,shrink,spread,warmth,flash,pixel,rise,beat,angle,silver;
  uniform vec3 starPosition;
  uniform vec2 screen;
  mat2 spin(float a) { float s=sin(a),c=cos(a);return mat2(c,s,-s,c); }
  float sat(float a){return clamp(a,0.,1.);}
`
export const dispersal=`
  float germinate(vec3 p,float seed){
    float layer=clamp(p.y*.167,0.,1.);
    return smoothstep(0.,1.,(grow-layer*.974-.105*seed)*4.8);
  }
  vec3 body(vec3 p,vec3 cosmic,float seed,float flower){
    if(flower<1.){
      float f=pow(flower,.69);
      p.xz=spin((1.-f)*(3.1+seed*1.5))*p.xz;
      p=mix(starPosition,p,f);
      p.y+=sin(flower*3.14159)*(.1+.27*seed);
    }
    if(spread>.0001){
      // The same reversible trajectory is used in both directions. Each
      // particle travels in object space, so the tree's rotation and full
      // perspective survive all the way out to the nearest plumes.
      float travel=spread+(.93*seed-.465)*spread*(1.-spread);
      float arch=4.*travel*(1.-travel);
      float r=length(cosmic);
      vec3 gas=cosmic;
      gas.xz=spin(-wind*.041+.052*sin(.49*wind+.21*r)+.027*sin(71.*seed))*gas.xz;
      gas.xy=spin(.043*sin(.19*wind+.31*r))*gas.xy;
      gas+=vec3(sin(33.*seed+wind*.52),sin(seed*31.41+wind*.63),cos(seed*29.+wind*.47))*.054;
      gas.y+=3.19;
      p.xz=spin(arch*(.19+seed*.77))*p.xz;
      p.y+=arch*(seed-.5)*.47;
      p=mix(p,gas,travel);
    }
    return p;
  }
`

const pineVertex=globals+dispersal+`
  attribute vec3 ink, nova;
  attribute vec4 trait;
  varying vec3 vInk;
  varying float vAlpha;
  varying float vTwinkle;
  varying float vKind;
  varying float vBokeh;
  void main(){
    float phase=trait.y*6.283185,u=trait.w,kind=trait.z;
    float f=germinate(position,trait.y);
    vec3 p=body(position,nova,trait.y,f);
    if(kind==6.||(kind==7.&&silver<.5)) {
      p.y+=sin(wind*.69+phase)*.075*f;
      p.xz=spin(.03*sin(wind*.41+phase))*p.xz;
    }
    if(kind==7.&&silver>.5&&position.y<0.){
      p.x+=.063*sin(31.*position.y+wind*.72+position.z)*(1.-spread);
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float depth=16.5/max(4.6,-mv.z);
    float nearSide=smoothstep(-2.1,1.8,16.5+mv.z);
    float freq=1.38+u*2.39;
    float pulse=.5+.5*sin(wind*freq+phase*4.+sin(wind*1.9+phase)*1.2);
    float tw=pow(pulse,7.);
    float size=trait.x*pixel*depth;
    float a=smoothstep(.085,.67,f);
    vec3 c=ink;
    float shimmer=(1.-f)*a;
    c=mix(c,mix(vec3(1.,.8,.44),vec3(1.,.93,.83),silver),shimmer*1.63);
    float back=mix(.22,1.,nearSide);
    vBokeh=0.;
    #ifdef CRYSTAL
    if(kind<.5){
      a*=(.183+.21*tw+.171*pulse)*(.32+.68*nearSide);
      c*=vec3(.81,.936,1.24);
      size*=1.06+.38*tw;
    }else if(kind<2.5||kind==7.){
      a*=(.412+.88*tw+.19*pulse)*(.31+.69*back);
      c*=mix(vec3(.817,.956,1.13),vec3(1.),smoothstep(.3,5.03,position.y));
      size*=1.+.52*tw;
      if(kind==7.)a*=.85;
    }else if(kind==3.||kind==6.){
      a*=(.45+.44*tw+.29*beat)*(.27+.73*nearSide);
      if(kind==6.)a*=.37+1.62*tw;
      size*=7.46+5.7*tw;
    }else{
      float runner=fract(u+wind*.069);
      float wave=exp(-pow(abs(runner-.5)*18.,2.));
      a*=(kind==4.?.56:.33)*(.52+.48*nearSide)*(.32+.73*sqrt(u));
      size*=1.13+.29*wave;
      c*=1.+wave*.76;
    }
    float tip=smoothstep(3.55,6.03,position.y);
    if(kind<2.5)a*=1.-.92*tip*tip;
    else a*=1.-.51*tip;
    // Keep the glow per projected area stable on short landscape screens.
    float resolution=clamp(min(screen.y/810.,screen.x/432.)/pixel,.42,1.);
    a*=pow(resolution,1.58);
    #else
    if(kind<.5){
      a*=.84;
      c*=mix(.76,1.23,nearSide);
      c=mix(c,c.bgr*vec3(.68,.86,1.7),.6*(1.-warmth));
      size*=1.12;
    } else if(kind<2.5||kind==7.){
      float w=kind==1.?.72:.96;
      a*=(.43+.72*tw+.2*pulse)*w*(.32+.68*back);
      if(kind==1.) c*=vec3(.83,.91,1.)+vec3(.1,.045,-.03)*warmth;
      if(kind==7.) a*=.62;
      size*=.93+tw*.54;
    } else if(kind==3.||kind==6.){
      a*=.61+.47*pulse+.24*beat;
      a*=mix(.25,1.,nearSide);
      if(kind==6.) a*=.36+1.18*tw;
      size*=1.15+tw*.61;
      size*=8.0;
    } else {
      float runner=fract(u+wind*.081);
      float wave=exp(-pow(abs(runner-.5)*33.,2.));
      c*=1.+1.2*wave;
      a*=(kind==4.?.405:.144)*back*(.85+.3*pulse)*(.32+.74*sqrt(u));
      c*=vec3(1.,.89,.78);
      size*=1.14+wave*.8;
    }
    #endif
    if(spread>0.){
      float transition=smoothstep(0.,.82,spread);
      float distanceToEye=-mv.z;
      float front=smoothstep(-7.,6.9,16.5+mv.z);
      float radius=length(nova);
      float edge=smoothstep(.1,3.25,radius);
      float mobile=smoothstep(.94,1.65,screen.y/screen.x);
      float lit=.28+.72*front;
      float scatterLight=(.41+.83*tw+.21*pulse)*lit;
      float baseSize=(.83+1.31*trait.y*trait.y)*(.97+.58*tw);
      vec3 farIce=mix(vec3(.54,.77,1.),vec3(.932,.957,1.),front);
      vec3 sun=mix(vec3(1.,.709,.348),vec3(1.,.811,.634),silver);
      vec3 rose=vec3(1.,.492,.698);
      float tint=fract(trait.y*133.419);
      vec3 dust=tint<.16?rose:tint<.36?sun:farIce;
      dust=mix(mix(sun,vec3(1.),.19),dust,smoothstep(.99,3.91,radius));
      if(kind==3.||kind==6.){
        baseSize=(18.+24.*trait.y)*(1.+tw*.6);
        scatterLight=(.65+1.14*tw+.24*pulse)*lit;
        dust=mix(dust,vec3(1.),.41);
      } else if(kind<.5){
        scatterLight*=.42;
        baseSize*=.84;
      }
      scatterLight*=mix(.145,1.22,edge)*mix(1.,.73,mobile);
      float outer=smoothstep(3.,9.4,radius);
      scatterLight*=1.-.56*outer;
      float close=smoothstep(3.8,8.8,16.5+mv.z);
      float lens=step(.93,fract(trait.y*58.217))*(1.-step(2.5,kind));
      float outOfFocus=close*lens;
      vBokeh=outOfFocus*transition;
      baseSize+=outOfFocus*(3.2+2.72*pulse);
      scatterLight*=1.-.64*outOfFocus;
      scatterLight*=smoothstep(3.9,7.,distanceToEye);
      a=mix(a,scatterLight,transition);
      c=mix(c,dust,transition);
      size=mix(size,pixel*baseSize*pow(depth,1.34),transition);
    }
    vAlpha=a*min(1.,size*size)*(1.+.19*flash);
    vInk=c;
    vTwinkle=tw;
    vKind=kind;
    gl_PointSize=clamp(size,1.,pixel*122.);
    if(a<.003) gl_Position=vec4(3.,3.,3.,1.);
  }
`
const pineFragment=`
  varying vec3 vInk;
  varying float vAlpha,vTwinkle,vKind,vBokeh;
  void main(){
    vec2 uv=gl_PointCoord*2.-1.;
    float d=dot(uv,uv);
    if(d>1.)discard;
    if(vBokeh>.02){
      float disc=(.39+.17*smoothstep(.16,.6,d))*(1.-smoothstep(.58,1.,d));
      float sharp=1.-smoothstep(.06,.9,d);
      gl_FragColor=vec4(vInk,vAlpha*mix(sharp,disc,sqrt(vBokeh)));
      return;
    }
    #ifdef BULBS
      float r=sqrt(d);
      vec2 axis=abs(uv);
      float rays=pow(max(0.,1.-min(axis.x,axis.y)*95.),1.3)*pow(1.-r,2.);
      float halo=exp(-5.3*r)*.46+exp(-14.*r)*.8;
      float hot=1.-smoothstep(.025,.125,r);
      float glint=rays*(.13+vTwinkle*1.32);
      vec3 col=vInk*(halo+glint+hot*.68)+vec3(1.,.921,.76)*hot*.59;
      gl_FragColor=vec4(col,vAlpha);
    #elif defined NEEDLES
      gl_FragColor=vec4(vInk,vAlpha*(1.-smoothstep(.21,1.,d)));
    #else
      gl_FragColor=vec4(vInk,vAlpha*(1.-smoothstep(.05,.96,d)));
    #endif
  }
`

export function pineClouds(group,tree,uniforms,crystal=false) {
  for(const [name,order] of [['needles',2],['dust',3],['ribbon',4],['bulbs',6]]) {
    const pine=name==='needles'&&!crystal
    const material=new T.ShaderMaterial({
      uniforms,vertexShader:pineVertex,fragmentShader:pineFragment,
      defines:{...(crystal?{CRYSTAL:1}:{}),...(pine?{NEEDLES:1}:name==='bulbs'?{BULBS:1}:{})},
      transparent:true,depthWrite:pine,depthTest:true,
      blending:pine?T.NormalBlending:T.AdditiveBlending
    })
    const points=new T.Points(attributes(tree[name]),material)
    points.renderOrder=order
    points.frustumCulled=false
    group.add(points)
  }
}

const vAtmosphere=globals+`
  attribute vec4 trait;
  varying float glow,ray,softness;
  varying vec3 hue;
  void main(){
    float seed=trait.x;
    float depth=trait.y;
    float phase=trait.z;
    float size=trait.w;
    vec2 p=position.xy;
    vec2 aspect=vec2(screen.y/screen.x,1.);
    #ifdef FLAKES
      float speed=.025+.116*depth*depth;
      float t=wind*(.52+.48*seed);
      p.y=fract(p.y-t*speed);
      p.x=fract(p.x+(.023*sin(.69*t+phase)+.03*sin(.73*p.y+phase+t*.46)+t*.012)*aspect.x);
      p=p*1.084-.042;
      float focus=1.-smoothstep(.69,.994,depth);
      float a=.48+.5*focus;
      glow=(.47+.42*sin(t*1.24+phase)*sin(t*1.24+phase))*a*(.53+.47*seed);
      softness=.39+.61*(1.-focus);
      hue=mix(vec3(.63,.794,.99),vec3(1.),seed);
      ray=0.;
      gl_PointSize=max(1.,pixel*(1.48+depth*depth*5.+(1.-focus)*10.)*(.65+.8*size));
    #else
      float tw=.5+.5*sin(wind*(.8+phase*.23)+phase*3.);
      glow=(.28+.51*tw)*(.49+seed*.75);
      hue=mix(vec3(.514,.743,1.),vec3(1.,.886,.648),depth*depth);
      ray=step(.94,size);
      softness=.1;
      gl_PointSize=max(1.,pixel*(1.28+size*size*2.65+ray*(8.+tw*9.)));
    #endif
    gl_Position=vec4(p*2.-1.,.93,1.);
  }
`
const fAtmosphere=`
  varying float glow,ray,softness;
  varying vec3 hue;
  void main(){
    vec2 p=abs(gl_PointCoord*2.-1.);
    float d=dot(p,p);
    if(d>1.)discard;
    float a=1.-smoothstep(.14*(1.-softness),1.-.22*softness,d);
    if(ray>.5){
      a=exp(-d*94.)+pow(1.-smoothstep(0.,.086,min(p.x,p.y)),2.)*pow(1.-sqrt(d),1.45)+exp(-d*7.)*.22;
    }
    if(softness>.35) a=mix(a,exp(-d*3.4),.83);
    gl_FragColor=vec4(hue,glow*a);
  }
`
export function atmosphere(scene, uniforms) {
  const rand=random(1994),layers=[]
  for(const snow of [false,true]) {
    const position=[],trait=[]
    const count=snow?720:860
    for(let i=0;i<count;i++){
      position.push(rand(),snow?rand():.38+.62*rand(),rand())
      trait.push(rand(),rand()**2,rand()*TAU,rand())
    }
    const geo=attributes({position:new Float32Array(position),trait:new Float32Array(trait)},{position:3,trait:4})
    const stars=new T.Points(geo,new T.ShaderMaterial({
      defines:snow?{FLAKES:1}:{},vertexShader:vAtmosphere,fragmentShader:fAtmosphere,uniforms,
      transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending
    }))
    stars.frustumCulled=false
    stars.renderOrder=snow?12:-20
    scene.add(stars)
    layers.push({geo,count})
  }
  return phone=>layers.forEach(({geo,count})=>geo.setDrawRange(0,phone?Math.floor(count*.56):count))
}

// A travelling plume rises with the star, spraying tiny motes off its edges.
export function plume(group,uniforms){
  const rand=random(63),attr=[]
  for(let i=0;i<1050;i++)attr.push(rand(),rand(),rand())
  const geo=attributes({position:new Float32Array(attr)},{position:3})
  const obj=new T.Points(geo,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,vertexShader:globals+`
    varying float light;
    void main(){
      float t=fract(clock*(.55+.59*position.x)+position.y);
      float a=clock*4.3-t*7.2+position.z*3.7;
      float rad=.08+position.z*.25+t*.72;
      vec3 offset=vec3(rad*cos(a),-t*t*1.5+.088*sin(a),rad*sin(a));
      vec3 p=starPosition+offset;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      gl_PointSize=max(1.,pixel*(1.-.6*t)*(1.+position.z*4.));
      light=(1.-t)*rise*(.256+position.x*.76);
    }`,fragmentShader:globals+`
    varying float light;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      gl_FragColor=vec4(mix(vec3(1.,.74,.325),vec3(.86,.925,1.),silver),light*exp(-3.9*dot(q,q)));
    }
  `}))
  obj.renderOrder=9
  obj.frustumCulled=false
  group.add(obj)
  return obj
}
