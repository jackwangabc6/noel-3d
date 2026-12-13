import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {framing,Motion,CENTER,CAMERA,choreography,mix,TAU} from '../site/src/motion.js'
import {planPrints} from '../site/src/layout.js'

function scene(w,h){
  const view=framing(w,h)
  const camera=new PerspectiveCamera(view.fov,view.aspect,.1,90)
  camera.position.set(0,view.cy,CAMERA)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const group=new Group(),m=new Motion()
  const stage={view,motion:m,project(point){
    const v=new Vector3().fromArray(point).applyMatrix4(group.matrixWorld)
    const depth=v.z
    v.project(camera)
    return {x:(v.x+1)*w*.5,y:(1-v.y)*h*.5,depth}
  }}
  const project=items=>{
    const scale=m.zoom*mix(1,view.phone?.665:.91,m.spread)
    group.rotation.y=m.turn
    group.scale.setScalar(scale)
    group.position.y=CENTER*(1-scale)
    group.updateMatrixWorld()
    return planPrints(stage,items,choreography(null))
  }
  return {m,project}
}
const prints=[1,1.24,.817,1,1,.824,1.31,1,1,1].map(ratio=>({ratio}))
for(const [w,h] of [[1280,720],[390,844],[320,568]]){
  test('Photographs return along arcs after a half-turn and stay smooth through a two-hand zoom · '+w+' × '+h,()=>{
    const {m,project}=scene(w,h)
    const short=Math.min(w,h)
    for(const angle of [-Math.PI,Math.PI,1.55,-.78,0])for(const n of [3,6,10]){
      m.turn=angle+.21
      m.orbitOrigin=.21
      const items=prints.slice(0,n)
      for(const zooming of [false,true]){
        for(const fixed of zooming?[0,.35,.5,.65,1]:[.68,1,1.4,1.74]){
          let last,largest=0
          for(let i=0;i<=401;i++){
            const f=i/401
            m.zoom=zooming?.68+1.06*f:fixed
            m.spread=zooming?fixed:1-f
            m.wind=f*5
            const boxes=project(items)
            for(const a of boxes){
              assert.ok(a.x>a.a&&a.x<w-a.a&&a.y>a.b&&a.y<h-a.b)
              if(last)largest=Math.max(largest,Math.hypot(a.x-last[a.ix].x,a.y-last[a.ix].y))
            }
            last=boxes
          }
          assert.ok(largest<short*(zooming?.009:.026),
            n+' photos, yaw '+angle+', '+(zooming?'zoom at spread ':'gather at zoom ')+fixed+', largest step '+largest)
        }
      }
    }
  })
}
test('Multiple complete revolutions never wind up the photo return arc',()=>{
  const {m,project}=scene(1280,720)
  const reference=new Motion()
  for(const item of [m,reference]){
    item.auto=false
    item.finish()
    item.setExpansion(1)
    for(let f=0;f<60;f++)item.advance(1/60)
  }
  m.rotate(9*TAU+.83)
  reference.rotate(.83)
  for(let f=0;f<200;f++){m.advance(1/60);reference.advance(1/60)}
  m.setExpansion(0)
  for(let f=0;f<40;f++){
    m.advance(1/60)
    const a=project(prints)
    const turn=m.turn,origin=m.orbitOrigin
    reference.setExpansion(0)
    reference.advance(1/60)
    m.turn=reference.turn
    m.orbitOrigin=reference.orbitOrigin
    const b=project(prints)
    m.turn=turn
    m.orbitOrigin=origin
    for(const p of a)assert.ok(Math.hypot(p.x-b[p.ix].x,p.y-b[p.ix].y)<.05)
  }
})

test('Turning while half-open cannot wind up the prints or limit the actual particle turn',()=>{
  const {m}=scene(1280,720)
  m.auto=false
  m.finish()
  for(const amount of [.36,.53,.71,.91]){
    m.setExpansion(amount)
    for(let i=0;i<65;i++)m.advance(1/60)
    const start=m.turn
    for(let i=0;i<1800;i++){
      m.rotate(.02)
      m.advance(1/60)
      assert.ok(Math.abs(m.turn-m.orbitOrigin)<=Math.PI+1e-6)
    }
    assert.ok(m.turn-start>5*TAU)
    m.setExpansion(0)
    for(let i=0;i<60;i++)m.advance(1/60)
    assert.equal(m.orbitOrigin,null)
  }
})
