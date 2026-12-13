import assert from 'node:assert/strict'
import test from 'node:test'
import { Motion, TAU, SHOW_SECONDS, STAR_Y, choreography, framing } from '../site/src/motion.js'
import { growPine } from '../site/src/pine.js'

test('A single star pauses, climbs and becomes a complete pine on time',()=>{
  assert.equal(choreography(1.63).grow,0)
  assert.ok(choreography(1.63).star[1]<.7)
  for(const reduced of [false,true]){
    let prev=choreography(1.85,reduced)
    for(let frame=0;frame<=500;frame++){
      const t=1.85+(SHOW_SECONDS-1.85)*frame/500
      const f=choreography(t,reduced)
      assert.ok(f.star[1]>=prev.star[1]-1e-6)
      assert.ok(f.grow>=prev.grow-1e-6)
      assert.ok(f.reveal>=0&&f.reveal<=1)
      prev=f
    }
  }
  assert.deepEqual(choreography(SHOW_SECONDS).star,[0,STAR_Y,0])
  assert.equal(choreography(SHOW_SECONDS).grow,choreography(null).grow)
  assert.ok(choreography(8.97).flash>.95)
  assert.ok(choreography(8.97,true).flash<.4)
})

test('A repeatable 3-D pine has finite particle attributes and physical ornament spacing',()=>{
  const tree=growPine(),copy=growPine()
  let count=0
  for(const name of ['needles','dust','ribbon','bulbs']){
    const {position,ink,trait,nova}=tree[name]
    count+=position.length/3
    for(const values of [position,ink,trait,nova])assert.ok(values.every(Number.isFinite))
    assert.equal(position.length,ink.length)
    assert.equal(position.length,nova.length)
    assert.equal(position.length/3,trait.length/4)
    assert.deepEqual(copy[name].position,position)
  }
  assert.ok(count>100000)
  assert.ok(tree.baubles.length>=90)
  for(const [i,b] of tree.baubles.entries()){
    for(const a of tree.baubles.slice(0,i)){
      const d=Math.hypot(...a.pos.map((x,k)=>x-b.pos[k]))
      assert.ok(d>=a.size+b.size)
    }
  }
})
test('Motion is reversible, intro is exclusive and repeated turns reset on the short arc',()=>{
  const m=new Motion()
  const advance=n=>{for(let i=0;i<n;i++)m.advance(1/60)}
  m.rotate(TAU*19+.21)
  advance(69)
  m.play()
  assert.ok(Math.abs(m.turn)<.35)
  m.setScatter(true)
  assert.equal(m.mode,'rise')
  advance(577)
  assert.equal(m.mode,'tree')
  m.setScatter(true)
  advance(240)
  assert.equal(m.spread,1)
  m.setScatter(false)
  advance(240)
  assert.equal(m.spread,0)
  assert.equal(m.mode,'tree')
  m.magnify(90);advance(120);assert.ok(m.zoom<=1.74)
  m.magnify(.01);advance(120);assert.ok(m.zoom>=.68)
  m.reset();advance(120);assert.ok(Math.abs(m.zoom-1)<.01)
})
test('Framing protects the full star and the bottom branches in portrait and landscape',()=>{
  for(const [w,h] of [[320,568],[360,800],[390,844],[768,1024],[900,548],[1440,900],[2560,1440]]){
    const f=framing(w,h)
    assert.ok(f.base-(STAR_Y+.36)/f.viewHeight>.055)
    assert.ok(f.viewWidth>=5.45)
    assert.ok(f.base<=.71)
  }
})
