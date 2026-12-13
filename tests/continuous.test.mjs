import test from 'node:test'
import assert from 'node:assert/strict'
import { GestureState, describe } from '../site/src/gestures.js'
import { Motion, clamp } from '../site/src/motion.js'

// An articulated test palm. Flexion changes continuously and all four
// fingertips can also be placed at different points in the same stroke.
function hand(t,x=.5,angle=0,aspect=1){
  const points=Array.from({length:21},()=>[0,0])
  for(let j=0;j<4;j++){
    const f=Array.isArray(t)?t[j]:t
    const dx=(j-1.5)*.066
    const h=1-[.03,0,.08,.22][j]
    const at=5+j*4
    points[at]=[dx,-.21]
    points[at+1]=[dx,-.21-(.054+.048*f)*h,-.05*(1-f)]
    points[at+2]=[dx,-.21-(.016+.145*f)*h,-.07*(1-f)]
    points[at+3]=[dx,-.21+(.065-.282*f)*h,-.031*(1-f)]
  }
  points[4]=[-.188,-.179,-.01]
  return points.map(([u,v,z=0])=>({
    x:x+(u*Math.cos(angle)-v*Math.sin(angle))/aspect,
    y:.65+u*Math.sin(angle)+v*Math.cos(angle),z:z/aspect
  }))
}

test('Open and closed hands span a continuous, rotation-invariant control with intermediate positions',()=>{
  const path=Array.from({length:51},(_,i)=>describe(hand(i/50),1).openness)
  assert.equal(path[0],0)
  assert.equal(path.at(-1),1)
  assert.ok(path[25]>.23&&path[25]<.74)
  assert.ok(new Set(path.map(n=>n.toFixed(2))).size>32)
  for(let i=1;i<path.length;i++){
    assert.ok(path[i]>=path[i-1]&&path[i]-path[i-1]<.065)
    const tilted=describe(hand(i/50,.54,1.37,1.77),1.77).openness
    assert.ok(Math.abs(tilted-path[i])<1e-5)
  }
  const two=describe(hand([1,1,0,0]),1).openness
  assert.ok(two>.4&&two<.6)
})

test('Gesture rotation at default gain really doubles every accepted old delta including the cap',()=>{
  for(const distance of [.004,.035,.11,.21,.29,-.095,-.177]){
    const rotate=rotationGain=>{
      const state=new GestureState()
      state.update([hand(1,.5)],0,1)
      return state.update([hand(1,.5-distance)],60,1,1,{rotationGain}).rotate
    }
    const original=Math.abs(distance)>.008&&Math.abs(distance)<.26?
      clamp(distance*(1-Math.exp(-.06*13))*5.45,-.24,.24):0
    assert.ok(Math.abs(rotate()-2*original)<1e-8)
    assert.ok(Math.abs(rotate(1)-original)<1e-8)
    assert.ok(Math.abs(rotate(3.2)-3.2*original)<1e-8)
  }
})

function steady(t,gain){
  const state=new GestureState()
  let result
  for(let i=0;i<18;i++)result=state.update([hand(t)],i*55,1,1,{spreadGain:gain})
  return result.spread
}
test('Spread gain changes the response to a half-open palm, never the two endpoints',()=>{
  const a=steady(.51,.5),b=steady(.51,1),c=steady(.51,2)
  assert.ok(a<b-.08 && b<c-.08)
  for(const gain of [.5,1,2]){
    assert.equal(steady(0,gain),0)
    assert.equal(steady(1,gain),1)
  }
})

test('The tree follows and holds a half-open hand, even across a short tracking gap',()=>{
  const g=new GestureState(),m=new Motion()
  m.finish()
  let time=0
  const process=points=>{
    const cmd=g.update(points,time+=50,1)
    if(cmd.spread!=null)m.setExpansion(cmd.spread)
    m.advance(.05)
    return cmd
  }
  assert.equal(process([hand(1)]).spread,null)
  for(const target of [0,.41,.62,.84,1,.82,.58,.34,0]){
    for(let i=0;i<22;i++)process([hand(target)])
    assert.ok(Math.abs(m.spread-describe(hand(target),1).openness)<.018)
    const prev=m.spread
    for(let i=0;i<3;i++)assert.equal(process([]).spread,null)
    assert.ok(Math.abs(m.spread-prev)<.01)
  }
  m.play()
  m.setExpansion(.7)
  assert.equal(m.mode,'rise')
  assert.equal(m.targetSpread,0)
})
test('Pinching, dual-hand zoom, invalid landmarks and lost tracking never command a spread',()=>{
  const state=new GestureState()
  const pinched=hand(1)
  pinched[4]={...pinched[8],x:pinched[8].x-.012}
  const invalid=hand(.9)
  invalid[10].x=NaN
  let time=0
  for(const group of [[pinched],[hand(1,.3),hand(.2,.7)],[],[invalid]]){
    for(let i=0;i<12;i++){
      const cmd=state.update(group,time+=50,1)
      assert.equal(cmd.spread,null)
      assert.equal(cmd.rotate,0)
    }
  }
})
test('A cut to two hands cannot cause a premature scatter on either of the first two detections',()=>{
  for(const previous of [0,1]){
    const state=new GestureState()
    let at=0,amount=previous
    const feed=points=>{
      const result=state.update(points,at+=72,1)
      amount=result.spread??amount
    }
    for(let i=0;i<12;i++)feed([hand(previous)])
    feed([hand(1-previous,.22)])
    feed([hand(1-previous,.22)])
    for(let i=0;i<12;i++)feed([hand(1-previous,.22),hand(1-previous,.71)])
    assert.equal(amount,previous)
  }
})
test('A continuous stroke stays responsive and a sustained abrupt change is accepted',()=>{
  const state=new GestureState()
  let time=0
  const send=t=>state.update([hand(t)],time+=53,1).spread
  for(let i=0;i<10;i++)send(0)
  const mid=Array.from({length:10},(_,i)=>send((i+1)/20))
  assert.ok(mid.every(Number.isFinite)&&mid[9]>.3)
  for(let i=0;i<14;i++)send(1)
  assert.equal(send(1),1)
  send(0)
  send(0)
  assert.ok(send(0)<.5)
  for(let i=0;i<14;i++)send(0)
  assert.equal(send(0),0)
})
