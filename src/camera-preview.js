import { bones } from './gestures.js'

// The two views share a mirrored, uncropped coordinate system. Only a null
// landmarks value permits camera pixels. An empty array is a blank hand view.
export function paintPreview(ctx,video,landmarks=[]){
  const {width,height}=ctx.canvas
  ctx.clearRect(0,0,width,height)
  const vw=video?.videoWidth||width,vh=video?.videoHeight||height
  const scale=Math.min(width/vw,height/vh)
  const w=vw*scale,h=vh*scale,left=(width-w)/2,top=(height-h)/2
  ctx.save()
  try{
    ctx.translate(left+w,top)
    ctx.scale(-1,1)
    if(landmarks===null){
      if(video?.readyState>=2)ctx.drawImage(video,0,0,w,h)
      return
    }
    ctx.lineWidth=2.3
    ctx.lineCap='round'
    ctx.strokeStyle='rgba(202,235,255,.87)'
    for(const hand of landmarks){
      ctx.beginPath()
      for(const ids of bones){
        ids.forEach((id,i)=>{
          const p=hand[id]
          if(i)ctx.lineTo(p.x*w,p.y*h)
          else ctx.moveTo(p.x*w,p.y*h)
        })
      }
      ctx.stroke()
      hand.forEach((p,i)=>{
        const tip=i===4||i===8
        ctx.beginPath()
        ctx.fillStyle=tip?'#ffdd8a':'#f9f7ee'
        ctx.arc(p.x*w,p.y*h,tip?5:2.88,0,2*Math.PI)
        ctx.fill()
      })
    }
  }finally{
    ctx.restore()
  }
}
