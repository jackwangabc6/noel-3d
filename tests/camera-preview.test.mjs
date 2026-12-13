import test from 'node:test'
import assert from 'node:assert/strict'
import {paintPreview} from '../site/src/camera-preview.js'

function context(){
  const calls=[]
  const ctx={canvas:{width:320,height:240}}
  for(const method of ['clearRect','save','translate','scale','drawImage','restore','beginPath','moveTo','lineTo','stroke','arc','fill']){
    ctx[method]=(...args)=>calls.push([method,...args])
  }
  return {ctx,calls}
}
const video={videoWidth:640,videoHeight:360,readyState:2}

test('The camera view mirrors the full video without stretching or cropping it',()=>{
  const {ctx,calls}=context()
  paintPreview(ctx,video,null)
  assert.deepEqual(calls,[
    ['clearRect',0,0,320,240],['save'],['translate',320,30],['scale',-1,1],
    ['drawImage',video,0,0,320,180],['restore']
  ])
})

test('Switching to gestures erases the video and draws only mirrored landmarks',()=>{
  const {ctx,calls}=context()
  paintPreview(ctx,video,null)
  calls.length=0
  const hand=Array.from({length:21},()=>({x:.25,y:.5}))
  paintPreview(ctx,video,[hand])
  assert.deepEqual(calls.slice(0,4),[
    ['clearRect',0,0,320,240],['save'],['translate',320,30],['scale',-1,1]
  ])
  assert.equal(calls.some(([method])=>method==='drawImage'),false)
  assert.equal(calls.filter(([method])=>method==='arc').length,21)
  assert.deepEqual(calls.find(([method])=>method==='moveTo'),['moveTo',80,90])
  assert.deepEqual(calls.at(-1),['restore'])
})

test('Tracking loss and unready streams leave no previous image behind',()=>{
  for(const [source,points] of [[video,[]],[video,undefined],[null,null],[{...video,readyState:1},null]]){
    const {ctx,calls}=context()
    paintPreview(ctx,source,points)
    assert.deepEqual(calls[0],['clearRect',0,0,320,240])
    assert.equal(calls.some(([m])=>['drawImage','arc','stroke'].includes(m)),false)
  }
})
