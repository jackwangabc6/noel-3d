import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { random, nebulaPosition, CAMERA } from '../site/src/motion.js'
import { growPine } from '../site/src/pine.js'

test('Scattered stardust fills a volume along every axis and across every octant',()=>{
  const rand=random(4238),n=50000
  const mean=[0,0,0],second=[0,0,0],mixed=[0,0,0],octants=Array(8).fill(0)
  let maxRadius=0,near=0,far=0
  for(let k=0;k<n;k++){
    const p=nebulaPosition(rand)
    maxRadius=Math.max(maxRadius,Math.hypot(...p))
    octants[(p[0]>0?4:0)+(p[1]>0?2:0)+(p[2]>0?1:0)]++
    if(p[2]>5)near++
    if(p[2]<-5)far++
    for(let i=0;i<3;i++){
      mean[i]+=p[i]/n
      second[i]+=p[i]*p[i]/n
      mixed[i]+=p[i]*p[(i+1)%3]/n
    }
  }
  assert.ok(mean.every(x=>Math.abs(x)<.15))
  assert.ok(second.every(x=>x>8))
  assert.ok(Math.min(...second)/Math.max(...second)>.86)
  assert.ok(mixed.every((v,i)=>Math.abs(v)/Math.sqrt(second[i]*second[(i+1)%3])<.08))
  assert.ok(octants.every(n=>n>4800))
  assert.ok(near>n*.046&&far>n*.046)
  assert.ok(maxRadius*.91*1.74<CAMERA-.4)
})

test('Joy keeps its exact original assembled tree positions while the scattered volume changes',()=>{
  const tree=growPine()
  const ids={
    needles:'59e9059f0979106ff8854150a8ea476de304ab83c8edfa956bed59395e1c2928',
    dust:'6c0c699b09910322aafa7b252aaba6c1f0f839682ee6ca2879d7536d74af255c',
    ribbon:'609c41f5c014c3c2dc9e54e2f5ed55fd111e6adf0a4316abfe4f0b0cbc8e0fdf',
    bulbs:'07abb5bdeb2edbcc03eb0cc174258d3794d243f491d067650102dfb73c6cb41e'
  }
  for(const [name,hash] of Object.entries(ids)){
    assert.equal(createHash('sha256').update(tree[name].position).digest('hex'),hash)
  }
})
