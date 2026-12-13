import * as T from '../vendor/three.module.min.js'
import { globals } from './particles.js'

// Small folded packages on the snow, built once as one indexed mesh.
// Each ribbon loop is a strip following a cubic curve with a half twist.
const scarlet=[.69,.044,.11], claret=[.436,.021,.077], green=[.023,.319,.253]
const ivory=[.937,.748,.497], gold=[1,.643,.206], copper=[.933,.333,.131]
const packages=[
  // centre, width, height, depth, yaw, paper and satin
  [-1.87,.35,.64,.49,.51,-.19,scarlet,gold],
  [-2.31,.74,.42,.295,.37,.23,green,ivory],
  [-1.49,.97,.46,.294,.395,.24,ivory,claret],
  [-1.91,.34,.376,.245,.352,.27,green,gold,.506],
  [1.94,.213,.556,.588,.521,.31,green,gold],
  [1.55,.739,.609,.376,.431,-.13,claret,gold],
  [2.23,.767,.453,.309,.425,-.256,scarlet,ivory],
  [1.978,1.15,.266,.205,.306,.27,ivory,copper]
]

const vertex=globals+`
  attribute vec3 ink,anchor;
  attribute float silk;
  varying vec3 surface,normalV,pos;
  varying float satin;
  void main(){
    float k=smoothstep(1.017,1.218,grow+(abs(anchor.x)-1.94)*.165);
    k*=1.-smoothstep(.01,.46,spread);
    vec3 p=anchor+(position-anchor)*k;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    if(k<.005) gl_Position=vec4(3.,3.,3.,1.);
    vec3 wrap=ink.g<.1?vec3(.85,.54,.63):ink.r<.1?vec3(.45,.62,.77):vec3(.92,.773,.583);
    vec3 winter=mix(wrap,vec3(.984,.896,.772),silk);
    surface=mix(ink,winter*.79,silver);
    normalV=normalMatrix*normal;
    pos=-mv.xyz;
    satin=silk;
  }
`
const fragment=globals+`
  varying vec3 surface,normalV,pos;
  varying float satin;
  void main(){
    vec3 n=normalize(normalV)*(gl_FrontFacing?1.:-1.);
    vec3 view=normalize(pos);
    vec3 key=normalize(vec3(.59*sign(pos.x),.63,.46));
    float lit=.55+.48*max(dot(n,key),0.)+.17*n.y;
    float edge=pow(1.-abs(dot(n,view)),3.);
    float glint=pow(max(0.,dot(n,normalize(view+key))),13.);
    float fabric=.95+.05*sin(313.*pos.x+pos.y*287.);
    vec3 c=surface*lit*fabric;
    c+=vec3(.15,.196,.27)*edge+vec3(.052,.041,.08);
    c+=satin*(surface*.08+vec3(1.,.901,.62)*(.064+.46*glint));
    c=c*.906+vec3(.067,.049,.043)*max(n.y,0.)+vec3(1.,.77,.4)*(.041*beat+.038*flash);
    gl_FragColor=vec4(c*(1.-.13*silver),1.);
  }
`

export function gifts(group,uniforms){
  const pos=[],ink=[],anchor=[],silk=[],index=[]
  const cube=new T.BoxGeometry(1,1,1)
  const placements=new T.Group()
  group.add(placements)
  for(const [x,z,w,h,d,yaw,wrap,ribbon,bottom=0] of packages){
    const y=.056+z*.135+bottom
    const c=Math.cos(yaw),s=Math.sin(yaw)
    const add=(lx,ly,lz,color,reflect)=>{
      pos.push(x+lx*c+lz*s,ly+y,z+lz*c-lx*s)
      ink.push(...color)
      anchor.push(x,y-bottom,z)
      silk.push(reflect)
    }
    const box=(a,b,f,dx,dy,dz,col,gloss=0)=>{
      const offset=pos.length/3
      const p=cube.attributes.position
      for(let i=0;i<p.count;i++)add(a+dx*p.getX(i),b+dy*p.getY(i),f+dz*p.getZ(i),col,gloss)
      for(const id of cube.index.array)index.push(id+offset)
    }
    // The lid overhangs the box and casts a fine, dark seam.
    const lip=h*.164
    box(0,h*.5,0,w,h,d,wrap)
    box(0,h-lip,0,w*1.033,.024,d*1.041,wrap.map(v=>v*.52))
    box(0,h-.46*lip,0,w*1.05,lip,d*1.065,wrap)
    const band=w*.141
    box(0,h*.5,0,band,h+.022,d*1.095,ribbon,1)
    box(0,h*.5,0,w*1.075,h+.017,band,ribbon,1)
    for(const side of [-1,1]){
      // A loop leaves the knot, curves back and folds underneath itself.
      const curve=new T.CubicBezierCurve3(
        new T.Vector3(0,.04,0),new T.Vector3(side*.44,.438,-.083),
        new T.Vector3(side*.59,.036,.168),new T.Vector3(0,.05,0))
      for(let i=0;i<=24;i++){
        const p=curve.getPoint(i/24),q=i/24*Math.PI*.76
        const first=pos.length/3
        for(const r of [-1,1]){
          add(w*p.x,h+w*(p.y+r*.071*Math.sin(q)),w*(p.z+r*.082*Math.cos(q)),ribbon,.94)
        }
        if(i>0)index.push(first-2,first-1,first,first,first-1,first+1)
      }
    }
    box(0,h+.062*w,0,.166*w,.147*w,.173*w,ribbon,.89)
  }
  cube.dispose()
  const geometry=new T.BufferGeometry()
  geometry.setIndex(index)
  for(const [key,value] of Object.entries({position:pos,ink,anchor,silk})){
    geometry.setAttribute(key,new T.Float32BufferAttribute(value,key==='silk'?1:3))
  }
  geometry.computeVertexNormals()
  const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide})
  const boxes=new T.Mesh(geometry,material)
  boxes.frustumCulled=false
  placements.add(boxes)
  // Two flattened pools of occlusion under the groups of gifts.
  const shade=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:globals+`
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,fragmentShader:globals+`
      varying vec2 p;
      void main(){
        float a=(1.-smoothstep(.16,1.,dot(p,p)))*smoothstep(1.04,1.24,grow);
        gl_FragColor=vec4(.018,.031,.053,.72*a*(1.-smoothstep(.01,.47,spread)));
      }
    `
  })
  const shape=new T.PlaneGeometry(2,2)
  for(const sign of [-1,1]){
    const shadow=new T.Mesh(shape,shade)
    shadow.position.set(sign*1.91,.08,.37)
    shadow.scale.set(.994,.131,1)
    shadow.renderOrder=-3
    placements.add(shadow)
  }
  return angle=>{
    placements.rotation.y=-angle+.069*Math.sin(angle)
    placements.scale.setScalar(uniforms.silver.value?.81:1)
  }
}
