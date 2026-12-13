import test from 'node:test'
import assert from 'node:assert/strict'
import { scores,songs,note,originals } from '../site/src/scores.js'
import { voices,sample } from '../site/src/instruments.js'
import { SHOW_SECONDS } from '../site/src/motion.js'

test('The prelude resolves in three bars and all score events use supported voices',()=>{
  assert.ok(Math.abs(scores.dawn.beat*12-SHOW_SECONDS)<1e-8)
  assert.equal(note('A4'),69)
  assert.equal(note('Eb4'),note('D#4'))
  assert.equal(songs.length,4)
  assert.equal(originals.length,4)
  assert.equal(new Set(originals.map(s=>s.apple)).size,4)
  assert.ok(originals.every(s=>/^\d+$/.test(s.apple)))
  for(const {id} of songs){
    const song=scores[id]
    let last=0
    for(const event of song.events){
      assert.ok(event.time>=last&&event.time<song.duration)
      assert.ok(event.gain>0&&event.len>0&&Number.isFinite(event.key))
      assert.ok(voices.includes(event.voice))
      assert.ok(Math.abs(event.pan)<=1)
      last=event.time
    }
    assert.ok(song.events.length>=100)
  }
})
test('Every instrument produces an audible, bounded and repeatable PCM sample',()=>{
  for(const voice of voices){
    const {buffer,rate}=sample(voice)
    assert.ok(buffer.length>rate*.2)
    assert.ok(buffer.every(x=>Number.isFinite(x)&&Math.abs(x)<=1.00001))
    const rms=Math.sqrt(buffer.reduce((sum,b)=>sum+b*b,0)/buffer.length)
    assert.ok(rms>.01,voice)
    assert.deepEqual(buffer,sample(voice).buffer)
  }
})
