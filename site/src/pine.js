import {TAU, APEX, mix, clamp, nebulaPosition, random} from './motion.js'

const {cos,sin,pow} = Math
const tint = (a,gain) => a.map(v=>v*gain)
const shade = (a,b,gain) => a.map((v,i)=>mix(v,b[i],gain))
const gold = [1,.517,.106], ivory = [1,.799,.387], silver = [.605,.816,1], aqua = [.325,1,.794]
const fir = [.025,.146,.149], jade = [.073,.58,.444]
const ruby = [1,.109,.111]

export function canopy(h) {
  return .055+2.16*pow(Math.max(0,1-h),.85)
}

export function cloud(rand) {
  const pos=[], colors=[], data=[], nova=[]
  return {
    add(x,y,z,col,size,kind,extra=rand()) {
      pos.push(x,y,z)
      colors.push(...col)
      data.push(size,rand(),kind,extra)
      nova.push(...nebulaPosition(rand))
    },
    finish() {
      return {position:Float32Array.from(pos),ink:Float32Array.from(colors),
        trait:Float32Array.from(data),nova:Float32Array.from(nova)}
    }
  }
}

// Branches and branchlets share a growth axis. A lateral branchlet carries two
// fans of points, shaded from dense green undergrowth to a rim of frost.
export function growPine(seed=12252026) {
  const r=random(seed)
  const needles=cloud(r), dust=cloud(r), bulbs=cloud(r), ribbon=cloud(r)
  const baubles=[]
  const tiers=16
  for(let k=0;k<tiers;k++){
    const h=(k+.45)/(tiers+.1)
    const y0=.22+h*(APEX-.27)
    const R=canopy(h)
    const branches=Math.round(7+10*(1-h))
    const start=k*2.4+r()*.3
    for(let b=0;b<branches;b++){
      const theta=start+TAU*(b+r()*.23)/branches
      const reach=R*(.83+.24*r())
      const curve=(r()-.5)*.39
      const length=.28+reach*.28
      const baseY=y0+length*(.77+r()*.36)
      const bias=.62+r()*.58
      const sprigs=Math.round(6+11*reach)
      for(let j=0;j<sprigs;j++) {
        const u=clamp((j+.14+.69*r())/sprigs)
        const rad=reach*u
        const a=theta+curve*(u-.5)
        const f=cos(a), t=sin(a)
        const centerY=baseY-length*(1.39*u-.39*u**5)
        const spread=(.11+.26*reach)*pow(1-u,.67)*(.7+.44*r())
        const twig=spread*(.8+.45*r())
        const tilt=r()*.54-.42
        const side=j%2===0 ? -1 : 1
        const lit=r()>.79
        const iced=r()>.57
        const m=Math.ceil(9+spread*21)
        for(let n=0;n<m;n++) {
          const v=r()
          const fork=(n%2 ? 1 : -1)*(.047+reach*.035)*(1.2-v)*r()
          const d=rad+v*twig*.68+Math.abs(fork)*.78
          const dx=side*(v*spread+fork)
          const dy=v*twig*tilt + v**3*.088 + (r()-.47)*(.026+reach*.044)
          const x=d*f-dx*t, z=d*t+dx*f
          const y=centerY+dy
          const edge=clamp(.57*u+.38*v+.4*r()-.19)
          const shadeFir=tint(shade(fir,jade,pow(edge,1.6)),(.62+.64*r())*bias)
          needles.add(x,y,z,shadeFir,.96+1.3*r(),0)
          if (n%3===0 || (iced && r()<.62)) {
            const hue=iced ? shade(silver,[.89,1,.97],r()) : shade(aqua,silver,r())
            dust.add(x,y+.022,z,tint(hue,.34+.73*r()),.67+r()**2*1.57,1)
          }
          if((lit && r()<.28) || r()<.052) {
            const color=r()<.84 ? shade(gold,ivory,r()) : silver
            dust.add(x,y+.02,z,tint(color,.53+.63*r()),.72+r()**2*1.93,2)
          }
        }
        if (lit && u>.33 && r() < .6) {
          const pos=[rad*f,centerY+.042,rad*t]
          const p=r(), color=p<.53?gold:p<.79?ivory:p<.90?silver:p<.95?aqua:ruby
          bulbs.add(...pos,color,2.2+3.15*r()**2,3)
        }
      }
    }
  }
  for(let i=0;i<7400;i++){
    const h=r()**1.45, y=.2+h*(APEX-.26)
    const a=r()*TAU, rad=canopy(h)*Math.sqrt(r())*(r()<.075?1.23:.97)
    const p=r()
    dust.add(rad*cos(a),y,rad*sin(a),p<.62?silver:p<.88?ivory:gold,.7+1.5*r()**3,p<.62?1:2)
  }
  // A second, very loose thread, and three fine filaments of each main garland.
  // Each is sampled in 3D; the back half falls into the branches.
  for(let band=0;band<2;band++) {
    const samples=band ? 2800 : 6100
    for(let i=0;i<samples;i++) {
      const u=i/(samples-1)
      const a=u*TAU*(band?4.12:5.85)+(band?2.1:.46)
      const h=.968-.939*u
      const y=.12+h*APEX + (.092+.068*u)*sin(2.1*a+u*1.6)
      const rad=canopy(h)*(band?1.144:1.02)+.026+.07*sin(1.7*a)
      const sx=cos(a),sz=sin(a)
      const x=rad*sx,z=rad*sz
      const col=band?shade(silver,ivory,r()*.88):shade(gold,ivory,r())
      const s=(band?.72:1)*(.86+.34*r())
      ribbon.add(x,y,z,col,s,4,u)
      if(i%2===0) {
        const d=.013+.024*u
        const offset=(r()-.5)*d
        ribbon.add(x+offset,y+d*sin(a*2)+offset,z-offset,col,s*.83,5,u)
        if(!band) ribbon.add(x-offset,y-d*1.7+offset,z+offset,col,s*.78,5,u)
      }
      if(r()<.15+.38*u) {
        const scatter=r()**2*(.024+.175*u)
        dust.add(x+(r()-.5)*scatter,y+(r()-.5)*scatter,z+(r()-.5)*scatter,
          col,.7+r()*1.39,2)
      }
      if(i%(band?93:46)===0) {
        bulbs.add(x,y,z,band ? silver : mixColor(r),(band?2.13:2.61+r()*1.95)*(.64+.45*Math.sqrt(u)),3,u)
      }
    }
  }

  // Glass ornaments stay on the outer tips and keep physical clearance.
  for(let i=0;i<1600 && baubles.length<107;i++){
    const h=.057+.841*r()**1.31
    const a=r()*TAU, radius=canopy(h)*(.84+r()*.16)
    const size=(.043+.089*r()**1.55)*(1-.41*h)
    const pos=[radius*cos(a),.16+h*APEX,radius*sin(a)]
    if (baubles.some(q=>Math.hypot(...q.pos.map((d,j)=>d-pos[j]))<(size+q.size)*1.94)) continue
    const p=r(), color=p<.4 ? [.76,.021,.066] : p<.75 ? [1,.59,.145] : p<.91 ? [.65,.829,.97] : [.025,.56,.361]
    baubles.push({pos,size,color,nova:nebulaPosition(r),phase:r()})
  }
  // Fine diamond dust, sparse enough to keep the silhouette distinct.
  for(let i=0;i<1550;i++) {
    const h=r(),a=r()*TAU,rd=canopy(h)*(.86+.67*r()**2)
    const x=rd*cos(a),y=.14+h*APEX,z=rd*sin(a)
    const col=r()<.75 ? silver : ivory
    if (i%26===0) bulbs.add(x,y,z,col,2.6+1.9*r(),6)
    else dust.add(x,y,z,col,.73+1.16*r(),1)
  }
  for(let i=0;i<2050;i++) {
    const a=r()*TAU
    const radius=1.44+1.7*(r()+r())*.5
    dust.add(radius*cos(a),.018+r()**3*.18,radius*sin(a),r()<.57?ivory:silver,.71+r()*1.6,7)
  }
  return {needles:needles.finish(),dust:dust.finish(),ribbon:ribbon.finish(),
    bulbs:bulbs.finish(),baubles}
}

function mixColor(rand) {
  const p=rand()
  return p<.6?[1,.573,.193]:p<.92?[1,.806,.421]:[1,.316,.071]
}
