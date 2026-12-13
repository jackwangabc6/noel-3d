import { TAU, CAMERA, CENTER, PHOTO_SWING, PHOTO_ORBIT, clamp, mix, smooth } from './motion.js'
import { canopy } from './pine.js'

const arrangements=[
  [],[[2.91,1]],[[3.87,1],[1.97,1]],[[4.03,1],[1.98,2]],
  [[4.55,1],[2.97,2],[1.33,1]],[[4.6,1],[3.03,2],[1.37,2]],
  [[4.58,1],[3.01,2],[1.36,3]],[[4.8,1],[3.56,2],[2.29,2],[1.04,2]],
  [[4.9,1],[3.58,2],[2.27,2],[1.02,3]],[[4.94,1],[3.64,2],[2.31,3],[1.01,3]],
  [[4.95,1],[3.66,2],[2.32,3],[1.005,4]]
]
export const MAX_PHOTOS=arrangements.length-1

// Clockwise ordering keeps adjacent cards on the same side of the screen when
// the branches unfurl. In particular the leftmost print stays on the left.
const slots=[[],[0],[0,1],[0,2,1],[0,3,1,2],[0,4,1,3,2],[0,5,1,4,3,2],
  [0,6,1,5,2,4,3],[0,7,1,6,2,5,4,3],[0,8,1,7,6,2,5,4,3],[0,9,1,8,7,2,6,5,4,3]]

export function fittedBox(ratio,maxWidth,maxHeight) {
  return {w:Math.min(maxWidth,maxHeight*ratio),h:Math.min(maxHeight,maxWidth/ratio)}
}

// Constrain hanging cards to rows on the camera-facing portion of the canopy.
// Within each row the angular order is invariant, so a rotation never swaps labels.
export function planPrints(stage,items,state){
  if(!items.length)return []
  const m=stage.motion,view=stage.view
  const {width:w,height:h,ratio,phone}=view
  const n=items.length
  const breeze=m.wind
  const spread=smooth(0,PHOTO_ORBIT,m.spread)
  // Fit a close view without pinning adjacent photos to the same edge.
  const close=Math.max(0,m.zoom-1)
  const scale=clamp(m.zoom,.83,phone&&n>=7?1.26:1.44)
  const amount=n>=7?.91:n>=4?1.08:1.19
  const base=Math.min(w*(n>=7?.179:.205),ratio*amount)*scale
  const orbit=Math.min(h*.147,w*(n>7?.166:.204),h*(n>7?.119:.16))*Math.sqrt(n>=7?Math.min(scale,1.09):scale)
  const viewX=phone?w*.329:Math.min(w*.311,h*.482)
  const viewY=h*(phone?.229:.235)
  const cloudScale=(phone?.665:.91)*(1+.64*close)
  // After a half-turn, a straight interpolation from opposite sides would
  // send several cards through the centre at once. Unwind toward the front
  // of the tree while there is still room to travel along the orbit.
  const active=m.turn+state.turn
  const offset=active-(m.orbitOrigin??0)
  const origin=active-mix(.69*Math.sin(offset),offset,smooth(PHOTO_SWING,PHOTO_ORBIT,m.spread))
  const cos=Math.cos(origin),sin=Math.sin(origin)
  const res=[]
  let idx=0
  let row=0
  for(const [y,count] of arrangements[n]){
    const radius=(canopy(y/5.96)*.972+.115)
    for(let col=0;col<count;col++){
      const now=items[idx]
      const phase=idx*2.3999
      const natural=count===1?(n>1?.23*Math.cos(row*3.4):0):mix(-.84,.84,col/(count-1))
      const swing=(count===1?.42:.16)*Math.sin(m.turn+row*.69)
      const angle=Math.asin(natural)+swing
      const r=(y<2?radius*1.034:radius)/(1+(phone?.77:.30)*close)
      const x=r*Math.sin(angle),z=r*Math.cos(angle)
      // Invert the scene spin for the billboard facing the viewer. Parallax and
      // scale still come directly from projection through the perspective camera.
      const turn=-(m.turn+state.turn)
      const hanging=stage.project([x*Math.cos(turn)+z*Math.sin(turn),y,-x*Math.sin(turn)+z*Math.cos(turn)])
      // The projected prints follow the same 3-D turn as the particles.
      // Stagger their distances from the eye and their radii. The camera
      // projection, including perspective, supplies the size and depth order.
      const a=slots[n][idx]*TAU/n-1.44+(n===1?1:0)
      const distance=.864+.116*Math.cos(phase+1)+.036*Math.sin(.39*breeze+phase)
      const orbitR=viewX*distance/(ratio*cloudScale)
      const tx=orbitR*Math.cos(a)
      const tz=-orbitR*Math.sin(a)
      // Lift the nearer prints, lower those receding from view. Keeping their
      // vertical phase in step with yaw prevents left/right swaps on overlap.
      const lift=Math.sin(a+m.turn+state.turn-origin)
      const ty=CENTER-viewY*lift*(.885+.115*Math.sin(phase+.6))/(ratio*cloudScale)
      const target=stage.project([tx*cos-tz*sin,ty,tx*sin+tz*cos])
      const d=clamp(CAMERA/(CAMERA-target.depth),.69,1.39)*(.91+.094*Math.cos(phase))
      const width=mix(base*(1+.028*z),orbit*d,spread)*(1-(n>6?.25:.17)*Math.sin(Math.PI*spread))
      const inner=fittedBox(now.ratio,width*.87,width*.82)
      const pad=width*.062
      const boxW=Math.max(inner.w,width*.432)+pad*2
      const boxH=Math.max(inner.h,width*.206)+pad*3.71
      const anchorX=mix(hanging.x,target.x,spread)
      const anchorY=mix(hanging.y,target.y,spread)
      const tilt=(idx%2?-1:1)*(.055+.068*Math.cos(phase))+.026*Math.sin(breeze*.78+phase)
      const opacity=state.opening?smooth(0,.144,state.grow-y*.168-.071):1
      res.push({x:anchorX,y:anchorY+Math.sin(breeze*.77+phase)*1.85,
        w:boxW,h:boxH,pad,tilt,opacity,z:mix(hanging.depth,target.depth,spread),ix:idx,
        a:boxW*.5+boxH*.5*Math.abs(tilt)+1.7,
        b:boxH*.5+boxW*.5*Math.abs(tilt)+1.7})
      idx++
    }
    row++
  }
  // Resolve pairs in projected space during dispersal and zoom. The normal
  // tree and cloud both have a deterministic target, so this cannot accumulate drift.
  const minY=h*(phone?.105:.062),maxY=h*mix(.702,.868,smooth(1.17,1.39,m.zoom))
  function limit(a){
    a.x=clamp(a.x,a.a+4,w-a.a-4)
    a.y=clamp(a.y,minY+a.b,maxY-a.b)
  }
  // Scale the separation vector radially to the boundary of the two boxes.
  // Picking only the lesser overlap snaps the card by a full diagonal when
  // the active axis changes. Here both displacements are continuous.
  function separate(a,b,key,delta,amount){
    if(amount<1e-5)return
    const horizontal=key==='x'
    const after=delta<0?b:a,before=delta<0?a:b
    const roomA=(horizontal?w-after.a-4:maxY-after.b)-after[key]
    const roomB=before[key]-(horizontal?before.a+4:minY+before.b)
    const shift=Math.min(roomA,Math.max(amount*.5,amount-roomB))
    after[key]+=shift
    before[key]-=Math.min(amount-shift,roomB)
  }
  res.forEach(limit)
  for(let k=0;k<32;k++){
    let hit=false
    for(let i=0;i<n;i++){
      const a=res[i]
      for(let j=0;j<i;j++){
        const b=res[j]
        const dx=a.x-b.x,dy=a.y-b.y
        const ox=a.a+b.a-Math.abs(dx),oy=a.b+b.b-Math.abs(dy)
        if(ox>.03&&oy>.03){
          hit=true
          const dist=Math.max(Math.abs(dx)/(a.a+b.a+.1),Math.abs(dy)/(a.b+b.b+.1))
          if(dist<1e-6)separate(a,b,'x',1,ox+.14)
          else{
            const push=1/dist-1
            separate(a,b,'x',dx,Math.abs(dx)*push)
            separate(a,b,'y',dy,Math.abs(dy)*push)
          }
        }
      }
    }
    if(!hit)return res
  }
  // Extremely narrow viewports can exhaust an entire row while zoomed.
  // Shrink only the affected pair without cropping or distorting the photo.
  for(let i=1;i<n;i++)for(let j=0;j<i;j++){
    const a=res[i],b=res[j]
    const fit=Math.max(Math.abs(a.x-b.x)/(a.a+b.a),Math.abs(a.y-b.y)/(a.b+b.b))
    if(fit<1){
      for(const k of ['w','h','pad','a','b']){a[k]*=fit;b[k]*=fit}
    }
  }
  return res
}
