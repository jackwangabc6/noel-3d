import test from 'node:test'
import assert from 'node:assert/strict'
import { Pulse,alignCues } from '../site/src/pulse.js'

test('Bass timing locks onto regular beats and does not invent a pulse in silence',()=>{
  const p=new Pulse()
  for(let j=0;j<360;j++)p.push(j/60,j%30===0?.811:.15)
  assert.ok(Math.abs(p.beat-.5)<.005)
  assert.ok(Math.abs(p.until(5.62)-.38)<.01)
  assert.equal(p.until(9.3),null)
  const silent=new Pulse()
  for(let j=0;j<144;j++)silent.push(j/60,.006)
  assert.equal(silent.beat,null)
})
test('Rendering matches local percussive hits and retains the fallback in a rest',()=>{
  const sampleRate=48000
  const pcm=new Float32Array(sampleRate*3)
  pcm.fill(.7,Math.round(.45*sampleRate),Math.round(.49*sampleRate))
  const events=[{at:10.12},{at:11.72}]
  alignCues(events,pcm,sampleRate,9.6,12.6)
  assert.ok(Math.abs(events[0].at-10.05)<.016)
  assert.equal(events[1].at,11.72)
})
