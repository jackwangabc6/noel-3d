import {fittedBox} from './layout.js'

export function paintPhoto(ctx,image,box,caption='',focus=0) {
  if(!image.naturalWidth||box.opacity<=.001)return
  const {w,h,pad}=box
  ctx.save()
  ctx.globalAlpha=box.opacity
  ctx.translate(box.x,box.y)
  ctx.rotate(box.tilt)
  ctx.strokeStyle='#ffe5a8'
  ctx.lineWidth=.76
  ctx.beginPath()
  ctx.moveTo(0,-h/2-pad*3.2)
  ctx.lineTo(0,-h/2+2)
  ctx.stroke()
  const paper=ctx.createLinearGradient(-w/2,-h/2,w/2,h/2)
  paper.addColorStop(0,'#ffe6b4')
  paper.addColorStop(.35,'#fff9ee')
  paper.addColorStop(1,'#ffedc7')
  ctx.fillStyle=paper
  ctx.shadowColor='#00142a99'
  ctx.shadowBlur=12
  ctx.shadowOffsetY=5
  ctx.fillRect(-w/2,-h/2,w,h)
  ctx.shadowColor='transparent'
  ctx.strokeStyle='#c6954c'
  ctx.strokeRect(-w/2,-h/2,w,h)
  const pic=fittedBox(image.naturalWidth/image.naturalHeight,w-2*pad,h-3.71*pad)
  ctx.drawImage(image,-pic.w/2,-pic.h/2-pad*.855,pic.w,pic.h)
  ctx.fillStyle='#daae68'
  ctx.fillRect(-pad*.5,-h/2-pad*.71,pad,1.56*pad)
  if(caption&&focus>.52){
    ctx.globalAlpha*=Math.min(1,(focus-.52)*2.4)
    ctx.fillStyle='#734423'
    ctx.font='italic 500 '+(pad*1.476)+'px Noel,Georgia,"STKaiti",KaiTi,serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillText(caption,0,h/2-pad*1.24,w*.79)
  }
  ctx.restore()
}

function lettering(ctx,text,font,size,maxWidth,x,y,color,shadow){
  ctx.save()
  ctx.fillStyle=color
  ctx.font=font.replace('SIZE',size+'px')
  ctx.textAlign='center'
  const natural=ctx.measureText(text).width
  if(natural>maxWidth)ctx.font=font.replace('SIZE',size*maxWidth/natural+'px')
  const metrics=ctx.measureText(text)
  const base=y+(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)*.5
  ctx.shadowColor='#05112e'
  ctx.shadowBlur=shadow*.69
  ctx.shadowOffsetY=2.5
  ctx.fillText(text,x,base)
  ctx.shadowOffsetY=0
  ctx.shadowColor='#ffd78167'
  ctx.shadowBlur=shadow
  ctx.globalAlpha*=.69
  ctx.fillText(text,x,base)
  ctx.restore()
  return metrics.width
}

export function paintGreeting(ctx,w,h,settings,alpha=1,base=.706){
  if(alpha<.003)return
  ctx.save()
  ctx.globalAlpha=alpha
  const center=w/2, scale=Math.min(w,h)
  const silver=settings.look==='silver'
  const gold=silver?'#e1eeff':'#ffe3a6'
  const chinese=/[\u3040-\u9fff]/.test(settings.wish)
  const room=(1-base)*h
  const titleSize=Math.min(h*.126,w*.143)*(chinese?.74:1)
  const labelSize=Math.min(h*.057,w*.101)
  const baseline=base*h+room*.74
  lettering(ctx,settings.wish,'400 SIZE Vibes,"STKaiti",KaiTi,serif',titleSize,w*.89,center,base*h+room*.333,silver?'#fcfbff':'#fff6dc',scale*.031)
  const nameWidth=lettering(ctx,settings.name,'italic 500 SIZE Noel,Georgia,"STKaiti",KaiTi,serif',labelSize,w*.47,center,baseline,gold,scale*.018)
  for(const side of [-1,1]){
    ctx.save()
    ctx.translate(center,baseline)
    ctx.scale(side,1)
    const x=nameWidth*.5+.031*scale
    const length=scale*.137
    const gradient=ctx.createLinearGradient(x,0,x+length,0)
    gradient.addColorStop(0,gold)
    gradient.addColorStop(1,gold+'00')
    ctx.fillStyle=gradient
    ctx.fillRect(x,-.58,length,1.16)
    ctx.translate(x,0)
    ctx.rotate(Math.PI/4)
    const size=scale*.0076
    ctx.fillStyle=gold
    ctx.fillRect(-size/2,-size/2,size,size)
    ctx.restore()
  }
  ctx.restore()
}

export function composite(canvas,stage,album,options={}){
  const ctx=canvas.getContext('2d',{alpha:false})
  const {width:w,height:h,base}=stage.view
  ctx.save()
  ctx.scale(canvas.width/w,canvas.height/h)
  ctx.drawImage(stage.canvas,0,0,w,h)
  if(album){
    const frames=album.boxes.slice().sort((a,b)=>a.z-b.z)
    for(const box of frames){
      const img=album.items[box.ix]?.img
      if(img)paintPhoto(ctx,img,box)
    }
  }
  const gradient=ctx.createLinearGradient(0,h*.714,0,h)
  gradient.addColorStop(0,'#03153500')
  gradient.addColorStop(1,'#00122a4d')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,w,h)
  paintGreeting(ctx,w,h,options.settings,options.alpha,base)
  ctx.restore()
}

export async function captureCard(app,settings) {
  await document.fonts.ready
  const {stage,album}=app
  const {width:w,height:h}=stage.view
  const canvas=document.createElement('canvas')
  const ratio=Math.min(3,3360/Math.max(w,h),Math.sqrt(6400000/(w*h)))
  canvas.width=Math.round(w*ratio)
  canvas.height=Math.round(h*ratio)
  try {
    stage.setSize(ratio)
    stage.render()
    composite(canvas,stage,album,{settings})
  }finally{
    stage.setSize()
    stage.render()
  }
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('PNG encoding failed')
  return blob
}
export function download(blob,filename){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.download=filename
  link.href=url
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export async function saveCard(app) {
  const {prefs,notify}=await import('./interface.js')
  const blob=await captureCard(app,prefs)
  const suffix=prefs.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'').trim()
  download(blob,'Noel'+(suffix?'-'+suffix:'')+(prefs.look==='silver'?'-Silver':'')+'.png')
  notify('Your card is ready. Check your downloads.')
}
