import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from 'three'
import {framing,Motion,CENTER,CAMERA,choreography,mix} from '../site/src/motion.js'
import {fittedBox,planPrints,MAX_PHOTOS} from '../site/src/layout.js'

function projector(width,height,turn,spread,zoom){
  const view=framing(width,height)
  const camera=new PerspectiveCamera(view.fov,view.aspect,.1,90)
  camera.position.set(0,view.cy,CAMERA)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const group=new Group()
  const scale=zoom*mix(1,view.phone?.665:.91,spread)
  group.rotation.y=turn
  group.scale.setScalar(scale)
  group.position.y=CENTER*(1-scale)
  group.updateMatrixWorld()
  const m=Object.assign(new Motion(),{turn,spread,zoom,wind:turn*4.71})
  return {view,motion:m,project(pos){
    const v=group.position.clone().fromArray(pos).applyMatrix4(group.matrixWorld)
    const depth=v.z
    v.project(camera)
    return {x:(v.x+1)*width*.5,y:(1-v.y)*height*.5,depth}
  }}
}

test('10 prints fit without cropping the source photograph',()=>{
  assert.equal(MAX_PHOTOS,10)
  for(const ratio of [.04,.612,1,4/3,16/9,30]){
    const {w,h}=fittedBox(ratio,200,180)
    assert.ok(w<=200&&h<=180)
    assert.ok(Math.abs(w/h-ratio)<1e-9)
  }
})

const views=[[320,568],[360,640],[390,844],[430,932],[768,1024],[568,320],[844,390],[1280,720],[1440,900],[1920,1080]]
for(const [w,h] of views){
  test(`Photos do not overlap or touch the viewport edge · ${w} × ${h}`,()=>{
    const aspect=[.71,1,1,1.42,1,.61,1,1.68,1,.9]
    for(const spread of [0,.33,.55,.77,1])for(const zoom of [.68,1,1.217,1.74])for(const turn of [0,.88,2.38,3.61,4.69,6.12]){
      const stage=projector(w,h,turn,spread,zoom)
      for(const n of [1,3,6,7,8,9,10]){
        const items=Array.from({length:n},(_,i)=>({ratio:aspect[i]}))
        const boxes=planPrints(stage,items,choreography(null))
        assert.equal(boxes.length,n)
        for(const a of boxes){
          const desc=`${n} photos, zoom ${zoom}, spread ${spread}, turn ${turn}`
          assert.ok(a.x-a.a>0&&a.x+a.a<w&&a.y-a.b>0&&a.y+a.b<h,`outside #${a.ix} at ${desc}`)
          for(const b of boxes.slice(0,a.ix)){
            const overlap=Math.min(a.a+b.a-Math.abs(a.x-b.x),a.b+b.b-Math.abs(a.y-b.y))
            // Projected bounds include a 1.7 px margin on every side.
            assert.ok(overlap<=3,`collision #${a.ix} and ${b.ix} by ${overlap.toFixed(2)} px at ${desc}`)
          }
        }
      }
    }
  })
}
