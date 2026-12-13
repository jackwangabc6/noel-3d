import { random, TAU, mix, smooth, clamp } from './motion.js'
import { cloud } from './pine.js'

const {cos,sin,sqrt,pow}=Math
const snow=[.91,.961,1], champagne=[1,.81,.54], pearl=[1,.931,.836]
const glacial=[.43,.715,1], moon=[.675,.832,1],rose=[1,.711,.74]
const shade=(a,b,t,gain=1)=>a.map((c,i)=>mix(c,b[i],t)*gain)
const profile=h=>.014+2.23*pow(1-clamp(h),.94)
const height=h=>.34+h*5.62
function colorAt(h,t){
  const cool=shade(glacial,snow,.17+t*.68)
  return shade(cool,shade(pearl,champagne,t*.68),smooth(.53,.99,h)*.89)
}

// A translucent cone made from overlapping sweeps of fine crystals.
// Each sweep has a sharp leading edge, a loosely draped skirt and a soft core.
// The sweep and the two threads have independent helices, not camera billboards.
export function crystalTree(seed=19981225){
  const r=random(seed)
  const needles=cloud(r),dust=cloud(r),bulbs=cloud(r),ribbon=cloud(r)
  const baubles=[]
  for(let i=0;i<58000;i++){
    const h=pow(r(),1.52)
    const a=TAU*r()
    const band=TAU*(17.8*h+.083*sin(a*2+.46*h)+.066*sin(6.6*h))+a
    const fold=.5+.5*cos(band)
    const size=profile(h)
    const rad=size*(.59+.4*sqrt(r())+.114*(fold-.5))*(.994+.042*sin(4*a+h*18))
    const y=height(h)+(.026+.081*(1-h))*(r()-.55)
    const light=(.15+.60*fold**2+.28*r())*(.85+.21*h)
    const c=shade(glacial,colorAt(h,r()),.17+.74*r(),light)
    needles.add(rad*cos(a),y,rad*sin(a),c,.48+1.12*r()**2,0)
  }

  // Snow crystals follow nineteen sloping scallops around the full tree.
  // Dense cores are interrupted by pockets of clear air.
  for(let i=0;i<39500;i++){
    const t=r()**1.47
    const a=TAU*(.36-17.8*t)
    const drift=(r()+r()+r()-1.5)
    const h=clamp(t+.013*drift-.0046*sin(a*2+.46*t)-.0037*sin(6.6*t))
    const radius=profile(h)
    const fill=r()
    const surface=.956+.042*sin(4*a+t*18)+.025*sin(1.62*a)
    const rad=radius*(surface+(fill<.45?.089*drift:.159*(r()+r()-1)-.17*r()**2))
    const y=height(h)+(r()+r()-1)*(.026+.037*(1-t))
    const p=r()
    const color=p<.041?rose:p<.166?champagne:colorAt(h,r())
    const gain=fill<.26?.63+.48*r():.34+.51*r()
    dust.add(rad*cos(a),y,rad*sin(a),color.map(v=>v*gain),.61+1.54*r()**2.9,p<.166?2:1)
  }
  for(let i=0;i<9900;i++){
    const h=r()**1.36,a=TAU*r()
    const radius=profile(h)
    const halo=r()>.69
    const rad=halo?radius*(.9+.51*r()**3)+.21*r()**2:radius*sqrt(r())
    const y=height(h)+(.052+.23*(1-h))*(r()-.5)
    const color=r()<.18?(r()<.47?rose:champagne):colorAt(h,r())
    const s=.58+r()**2.9*1.72
    dust.add(rad*cos(a),y,rad*sin(a),color,s,halo?1:2)
    if(i%26===0){
      bulbs.add(rad*cos(a),y,rad*sin(a),color,1.46+2.32*r()**2,halo?6:3)
    }
  }

  // One broad, uninterrupted silver filament and a closer champagne thread.
  for(let strand=0;strand<2;strand++){
    const count=strand?6390:9380
    for(let i=0;i<count;i++){
      const u=i/(count-1)
      const a=TAU*(u*(strand?6.63:7.24)+(strand?.19:.67))
      const h=1-.991*u
      const long=strand?.985:1.134
      const rad=profile(h)*(long+.045*sin(2.24*a-.96))+(.047+.116*u)*(.67+.38*cos(.924*a))
      const x=rad*cos(a),z=rad*sin(a)
      const y=height(h)+.141-.079*u+(.031+u*.091)*sin(2.04*a-.67*u)
      const col=strand?shade(champagne,pearl,.56):shade(moon,snow,.81)
      ribbon.add(x,y,z,col,strand?.9:1.19,strand?5:4,u)
      if(strand&&i%3===0){
        const offset=(r()+r()-1)*(.031+.19*u)
        dust.add(x+offset,y+offset*.48,z-offset,shade(champagne,snow,r()),.71+1.3*r()**2,2)
      }
      if(strand&&i%99===0)bulbs.add(x,y,z,col,1.9+r()**2*1.08,3,u)
    }
  }

  for(let i=0;i<1000&&baubles.length<48;i++){
    const h=.054+.834*r()**1.31
    const a=r()*TAU,rad=profile(h)*(1.02+.108*r())
    const size=(.052+.065*r()**1.6)*(1-.4*h)
    const pos=[rad*cos(a),height(h),rad*sin(a)]
    if(baubles.some(b=>Math.hypot(...pos.map((x,i)=>x-b.pos[i]))<2.17*(size+b.size)))continue
    const color=[champagne,moon,rose,snow,glacial,pearl,champagne][baubles.length%7]
    const angle=r()*TAU,vertical=2*r()-1,d=2.61+6.64*r()
    const planar=d*sqrt(1-vertical*vertical)
    const nova=[planar*cos(angle),d*vertical,planar*sin(angle)]
    baubles.push({pos,color,size,nova,phase:r()})
  }

  // Orbital dust grazes the ground around the gifts. Under it, a sparse
  // reflected canopy dissolves into the lake, with a soft ripple in depth.
  for(let i=0;i<6750;i++){
    const ring=i<2800?0:i<4700?1:2
    const a=r()*TAU
    const y=.014+.025*r()
    const rad=[2.59,2.84,3.37][ring]+(r()+r()-1)*[.028,.097,.11][ring]
    const col=shade(moon,pearl,r(),[.74,.39,.36][ring])
    dust.add(rad*cos(a),y,rad*sin(a),col,.64+1.14*r()**2,7)
  }
  for(let i=0;i<8100;i++){
    const t=r()**1.55
    const a=r()*TAU
    const rad=profile(t*.31)*sqrt(r())*(.94+.145*sin(40*t+a))
    const col=shade(glacial,snow,r(),(.28+.28*r())*(1-t)**1.4)
    const x=rad*cos(a)+.087*sin(t*116+a)
    dust.add(x,-.043-1.26*t,rad*sin(a),col,.73+1.06*r(),7)
  }
  return {needles:needles.finish(),dust:dust.finish(),bulbs:bulbs.finish(),ribbon:ribbon.finish(),baubles}
}
