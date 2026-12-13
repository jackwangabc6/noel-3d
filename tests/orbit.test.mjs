import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,PerspectiveCamera,Vector3 } from 'three'
import { framing,Motion,CENTER,CAMERA,choreography,mix,TAU } from '../site/src/motion.js'
import { planPrints } from '../site/src/layout.js'
import { crystalTree } from '../site/src/crystal.js'

test('The silver tree, two light threads, 3-D baubles and reflected dust are generated independently',()=>{
  const tree=crystalTree()
  let total=0
  for(const name of ['needles','dust','ribbon','bulbs']){
    const layer=tree[name]
    const n=layer.position.length/3
    total+=n
    for(const attr of ['position','nova','ink','trait']){
      assert.equal(layer[attr].length,n*(attr==='trait'?4:3))
      assert.ok(layer[attr].every(Number.isFinite))
    }
    for(let d=0;d<3;d++){
      let lo=Infinity,hi=-Infinity
      for(let i=d;i<layer.nova.length;i+=3){
        lo=Math.min(lo,layer.nova[i])
        hi=Math.max(hi,layer.nova[i])
      }
      assert.ok(lo<-6&&hi>6,name+' axis '+d)
    }
  }
  assert.ok(total>120000)
  assert.ok(tree.dust.position.some((v,i)=>i%3===1&&v<-.4))
  assert.ok(tree.baubles.length>25)
  for(const [i,ball] of tree.baubles.entries()){
    for(const other of tree.baubles.slice(0,i)){
      assert.ok(Math.hypot(...other.pos.map((v,k)=>v-ball.pos[k]))>other.size+ball.size)
    }
  }
})

function track(w,h,n,rotate){
  const view=framing(w,h)
  const camera=new PerspectiveCamera(view.fov,view.aspect,.1,90)
  camera.position.set(0,view.cy,CAMERA)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const group=new Group()
  const m=new Motion()
  m.orbitOrigin=.21
  const stage={view,motion:m,project(pos){
    const v=new Vector3().fromArray(pos).applyMatrix4(group.matrixWorld)
    const depth=v.z
    v.project(camera)
    return {x:(v.x+1)*w*.5,y:(1-v.y)*h*.5,depth}
  }}
  const items=Array.from({length:n},(_,i)=>({ratio:[1,1.24,.817,1,1,.824,1.31,1,1,1][i]}))
  const count=rotate?600:200
  let prev,maxStep=0
  const trace=[]
  for(let i=0;i<=count;i++){
    const f=i/count
    m.spread=rotate?1:f
    m.turn=rotate?TAU*f+.21:.21
    m.wind=f*5
    const scale=m.zoom*mix(1,view.phone?.665:.91,m.spread)
    group.rotation.y=m.turn
    group.scale.setScalar(scale)
    group.position.y=CENTER*(1-scale)
    group.updateMatrixWorld()
    const boxes=planPrints(stage,items,choreography(null))
    if(prev)for(let j=0;j<n;j++){
      const a=prev[j],b=boxes[j]
      maxStep=Math.max(maxStep,Math.hypot(a.x-b.x,a.y-b.y))
    }
    trace.push(boxes[0])
    prev=boxes
  }
  return {maxStep,trace}
}
for(const [w,h] of [[1280,720],[390,844]]){
  test('Projected photos pass from front to back without jumps · '+w+' × '+h,()=>{
    for(const n of [3,6,10]){
      const {maxStep,trace}=track(w,h,n,true)
      assert.ok(maxStep<.015*Math.min(w,h),n+' prints · '+maxStep+' px')
      const nearest=trace.reduce((a,b)=>a.z>b.z?a:b)
      const farthest=trace.reduce((a,b)=>a.z<b.z?a:b)
      assert.ok(nearest.z>1&&farthest.z<-1)
      assert.ok(nearest.w>farthest.w*1.12)
      assert.ok(track(w,h,n,false).maxStep<.015*Math.min(w,h))
    }
  })
}
