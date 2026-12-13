import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { samples,sampleRate } from '../site/src/ensemble.js'
const source=file=>readFile(new URL('../site/'+file,import.meta.url))
const sha=data=>createHash('sha256').update(data).digest('hex')

test('Bundled acoustic samples are mapped to their source WAVs and do not overlap',async()=>{
  const bank=await source('assets/ensemble.mp3')
  assert.equal(sha(bank),'50372ec99bb2e57b09c8ab3db4a37d15f65e8984d965fedf5325223a9f375584')
  const license=String(await source('vendor/licenses/versilian.txt'))
  const credits=license.split('\n').filter(l=>l.startsWith('Git blob SHA-1'))
  assert.equal(samples.length,22)
  assert.equal(credits.length,samples.length)
  let last=0
  for(const [i,[voice,pitch,start,length,level,attack]] of samples.entries()){
    assert.ok(credits[i].endsWith(voice+' / MIDI '+pitch))
    assert.ok(start>=last&&length>sampleRate*.4)
    assert.ok(level>0&&attack>0)
    last=start+length
  }
})
test('The original local hand model has the pinned digest and all five pictures are present',async()=>{
  assert.equal(sha(await source('models/hand_landmarker.task')),'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1')
  for(const name of ['polar-night','polar-mobile','kitten','express','cocoa']){
    const png=await source('assets/'+name+'.png')
    assert.equal(png.subarray(1,4).toString(),'PNG')
    assert.ok(Math.min(png.readUInt32BE(16),png.readUInt32BE(20))>=768)
  }
})
