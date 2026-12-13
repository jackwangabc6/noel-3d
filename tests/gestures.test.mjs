import test from 'node:test'
import assert from 'node:assert/strict'
import { describe,GestureState } from '../site/src/gestures.js'

function hand(kind='open',x=.5){
  const p=Array.from({length:21},()=>({x,y:.55}))
  p[0]={x,y:.73}
  const folded=kind==='fist'
  for(let j=0;j<4;j++){
    const u=x+(j-1.5)*.065
    for(let k=0;k<4;k++)p[5+j*4+k]={x:u,y:(folded?[.52,.45,.489,.58]:[.52,.427,.374,.31])[k]}
  }
  const gap={near:.018,held:.071,loose:.141}[kind]
  p[4]=gap?{x:p[8].x-gap,y:.31}:folded?{x:x-.04,y:.575}:{x:x-.212,y:.482}
  return p
}
function sequence(state,pose,times){
  return times.map(at=>state.update([hand(pose)],at,1)).filter(r=>r.action).map(r=>r.action)
}

test('A fist is distinct from an open hand, a pinch and a noisy single frame',()=>{
  assert.ok(describe(hand('fist'),1).fist)
  assert.ok(describe(hand('open'),1).palm)
  assert.ok(describe(hand('near'),1).pinching)
  assert.equal(describe(hand('fist'),1).pinching,false)
  const g=new GestureState()
  assert.deepEqual(sequence(g,'open',[0,85]),[])
  assert.deepEqual(sequence(g,'fist',[102,158,182,269,330]),['gather'])
  assert.deepEqual(sequence(g,'open',[401,493,609,670,730]),['scatter'])
})
test('Pinch hysteresis locks a print until the fingers separate deliberately',()=>{
  const s=new GestureState()
  assert.deepEqual(sequence(s,'near',[0,40,65]),[])
  assert.deepEqual(sequence(s,'near',[135,205,260]),['grab'])
  assert.deepEqual(sequence(s,'held',[315,385,475,520]),[])
  assert.equal(s.held,true)
  assert.deepEqual(sequence(s,'loose',[580,647,725]),['release'])
  assert.equal(s.held,false)
  assert.deepEqual(sequence(s,'open',[747,810,884]),[])
})
test('Brief dropouts keep a print, long dropouts or a second hand release it once',()=>{
  for(const missing of [true,false]){
    const g=new GestureState()
    sequence(g,'near',[0,74,125])
    assert.equal(g.update([],315).action,null)
    assert.equal(g.held,true)
    const next=missing?[]:[hand(),hand('open',.23)]
    assert.equal(g.update(next,471,1).action,'release')
    assert.equal(g.update(next,581,1).action,null)
  }
})
test('Both hands control relative zoom and one hand rotates with a mirrored camera',()=>{
  const g=new GestureState()
  const pair=d=>[hand('open',.5-d),hand('open',.5+d)]
  const a=g.update(pair(.143),0,1,1.09)
  const b=g.update(pair(.269),126,1,1.09)
  const c=g.update(pair(.07),318,1,1.09)
  assert.ok(Math.abs(a.scale-1.09)<1e-8)
  assert.ok(b.scale>a.scale&&b.scale<=1.74)
  assert.ok(c.scale<a.scale&&c.scale>=.68)
  assert.equal(g.update([hand('open',.4)],383,1).action,null)
  g.reset()
  g.update([hand('open',.5)],0,1)
  assert.ok(g.update([hand('open',.41)],50,1).rotate>0)
  assert.ok(g.update([hand('open',.596)],123,1).rotate<0)
})
test('Malformed or tiny detections cannot cause a gesture',()=>{
  const s=new GestureState()
  for(let i=0;i<32;i++){
    const out=s.update([hand().map(p=>({x:p.x*.04,y:p.y*.04})),[]],i*70)
    assert.equal(out.rotate,0)
    assert.equal(out.action,null)
    assert.equal(out.scale,null)
  }
})
