import { $,prefs,sheet,notify } from './interface.js'
import { media } from './library.js'
import { picture } from './resources.js'
import { icon } from './icons.js'
import { planPrints,MAX_PHOTOS,fittedBox } from './layout.js'

const key='photos'
const ease='cubic-bezier(.2,.72,.18,1)'
const decode=async src=>{
  const img=new Image()
  img.decoding='async'
  img.src=src
  await img.decode()
  return img
}

// Use the original file for the lightbox. Only a small proxy is decoded on the tree.
async function prepare(file){
  if(!file || file.size>48*1024*1024)throw Error('Choose photos up to 48 MB each.')
  if(!/^image\/(jpe?g|pjpeg|png|webp|avif|gif|bmp|heic|heif|x-png)$/i.test(file.type))throw Error('Choose an image your browser can open.')
  const link=URL.createObjectURL(file)
  try{
    const original=await decode(link)
    const w=original.naturalWidth,h=original.naturalHeight
    if(!(w&&h))throw Error('Invalid photo dimensions.')
    const tile=document.createElement('canvas')
    const scale=Math.min(1,560/Math.max(w,h))
    tile.width=Math.max(1,Math.round(w*scale));tile.height=Math.max(1,Math.round(h*scale))
    const ctx=tile.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(original,0,0,tile.width,tile.height)
    const thumb=await new Promise(resolve=>tile.toBlob(resolve,'image/webp',.93))
    original.removeAttribute('src')
    if(!thumb)throw Error('Could not create a thumbnail.')
    return {file,thumb,ratio:w/h}
  }finally{URL.revokeObjectURL(link)}
}
const frameTransform=box=>`translate3d(${box.x-box.w/2}px,${box.y-box.h/2}px,0) rotate(${box.tilt}rad)`

export class Album {
  constructor(app) {
    this.app=app
    this.items=[]
    this.boxes=[]
    this.selected=null
    this.focused=false
    this.closing=false
    this.handHeld=false
    this.loading=false
    this.animation=null
    this.lastSave=Promise.resolve()
    $('focus-veil').onclick=()=>this.close()
    $('return-photo').onclick=()=>this.close()
    $('enlarged').querySelector('img').onclick=()=>this.close()
    $('prev-photo').onclick=()=>this.step(-1)
    $('next-photo').onclick=()=>this.step(1)
    $('focus').addEventListener('keydown',e=>{
      if(e.key!=='Tab')return
      const buttons=[...$('focus').querySelectorAll('button:not([hidden])')]
      const index=buttons.indexOf(document.activeElement)
      buttons[(index+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
      e.preventDefault()
    })
    const host=$('universe')
    host.addEventListener('dragover',e=>{
      if([...e.dataTransfer.types].includes('Files'))e.preventDefault()
    })
    host.addEventListener('drop',e=>{
      e.preventDefault()
      if(this.app.m.mode!=='rise'&&!this.focused)this.add([...e.dataTransfer.files])
    })
  }
  async restore(){
    try {
      const data=await media(key)
      if(!Array.isArray(data))return
      for(const entry of data.slice(0,MAX_PHOTOS)){
        if(entry.file instanceof Blob&&entry.thumb instanceof Blob&&entry.ratio>0)this.mount(entry)
      }
    }catch{ /* Session-only operation still works with storage disabled. */ }
  }
  store(){
    const records=this.items.map(({record})=>record).filter(record=>!record.sample)
    this.lastSave=this.lastSave.then(()=>media(key,records)).catch(()=>{
      notify('These photos are available for this session only.')
    })
    return this.lastSave
  }
  mount(record){
    const url=URL.createObjectURL(record.thumb)
    const original=URL.createObjectURL(record.file)
    const el=document.createElement('button')
    el.className='print'
    el.style.opacity=0
    const img=new Image()
    img.src=url
    img.alt=''
    img.draggable=false
    el.append(img)
    const item={el,img,url,src:original,record,ratio:record.ratio}
    this.items.push(item)
    $('prints').append(el)
    el.onclick=()=>this.open(this.items.indexOf(item))
    this.relabel()
  }
  relabel(){
    this.items.forEach((p,i)=>p.el.setAttribute('aria-label','View photo '+(i+1)))
  }
  async add(files) {
    if(this.loading||!files.length)return
    if(this.items.length>=MAX_PHOTOS){notify('All 10 spots are full. Remove a photo first.');return}
    this.loading=true
    let failed=0,added=0,excess=0
    const button=$('add-images')
    if(button){button.disabled=true;button.textContent='Hanging photos…'}
    for(const file of files){
      if(this.items.length>=MAX_PHOTOS){excess++;continue}
      try{
        const prepared=await prepare(file)
        if(this.items[0]?.record.sample)this.clearSamples()
        this.mount(prepared)
        added++
      }catch{failed++}
    }
    await this.store()
    this.loading=false
    if(sheet.open&&sheet.el.dataset.page==='photos')this.openPanel()
    const alerts=[]
    if(added){alerts.push('Photos added: '+added);this.app.audio?.effect('photo')}
    if(failed)alerts.push(failed+' could not load. Check file type and size.')
    if(excess)alerts.push('Only 10 photos fit. Extras were skipped.')
    if(alerts.length)notify(alerts.join(' · '),2900)
  }
  async samples(){
    if(this.loading||this.items.length)return
    this.loading=true
    $('try-images').disabled=true
    $('try-images').textContent='Hanging photos…'
    try{
      const prepared=await Promise.all(['kitten','express','cocoa'].map(async name=>{
        const response=await fetch(picture(name))
        if(!response.ok)throw Error('Missing sample')
        const entry=await prepare(await response.blob())
        return {...entry,sample:true}
      }))
      prepared.forEach(entry=>this.mount(entry))
      this.app.audio?.effect('photo')
      if(sheet.el.dataset.page==='photos')sheet.hide()
      notify('Tap a photo for a closer look.')
    }catch{notify('Could not load the sample photos. Try again.')}
    finally{
      this.loading=false
      if($('try-images')){
        $('try-images').disabled=false
        $('try-images').textContent='Try 3 winter photos'
      }
    }
  }
  clearSamples(){
    while(this.items[0]?.record.sample)this.remove(0,true)
  }
  remove(index,quiet=false){
    const [item]=this.items.splice(index,1)
    item.el.remove()
    URL.revokeObjectURL(item.url)
    URL.revokeObjectURL(item.src)
    this.relabel()
    if(!quiet){this.store();this.openPanel()}
  }
  openPanel(){
    const left=MAX_PHOTOS-this.items.length
    sheet.show('Photos on the Tree',`<div class="album-info"><p>${left?'Choose photos to hang among the lights.':'Remove a photo to make room for another.'}</p><span>${this.items.length} / 10</span></div>
      <input id="image-files" type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,image/bmp" multiple hidden>
      <div class="album-grid" id="album-grid"></div>
      ${left?'':'<button id="done-images" class="gold wide">Back to Tree</button>'}
      ${left?'<button id="add-images" class="gold wide">'+icon('photo')+'Add Photos</button>':''}
      ${!this.items.length?'<button id="try-images" class="sample-link wide">Try 3 winter photos</button>':''}
      ${this.items[0]?.record.sample?'<button id="remove-examples" class="sample-link wide">Remove samples</button><p class="fine">Your own photos will replace these AI-generated samples.</p>':''}
      <p class="fine">Photos stay in this browser. Use JPG, PNG, WebP or other supported formats up to 48 MB each. Tap to enlarge, then tap again to put back.</p>`,'photos')
    const input=$('image-files')
    if($('try-images'))$('try-images').onclick=()=>this.samples()
    if($('remove-examples'))$('remove-examples').onclick=()=>{this.clearSamples();this.openPanel()}
    input.onchange=()=>this.add([...input.files])
    const grid=$('album-grid')
    this.items.forEach((item,i)=>{
      const row=document.createElement('div')
      row.className='thumb'
      row.innerHTML=`<button class="show-image" aria-label="Enlarge photo ${i+1}"><img alt=""></button>
        <button class="remove-image" aria-label="Remove photo ${i+1}">${icon('close')}</button>`
      row.querySelector('img').src=item.url
      row.querySelector('.show-image').onclick=()=>{sheet.hide();this.open(i)}
      row.querySelector('.remove-image').onclick=()=>this.remove(i)
      grid.append(row)
    })
    if(left){
      const tile=document.createElement('button')
      tile.setAttribute('aria-label','Choose a photo from this device')
      tile.className='new-image'
      tile.innerHTML=icon('add')
      tile.onclick=()=>input.click()
      grid.append(tile)
      $('add-images').onclick=()=>input.click()
    }else $('done-images').onclick=()=>sheet.hide()
    const inside=sheet.inside
    inside.ondragover=e=>{if(sheet.el.dataset.page==='photos')e.preventDefault()}
    inside.ondrop=e=>{
      if(sheet.el.dataset.page!=='photos')return
      e.preventDefault()
      this.add([...e.dataTransfer.files])
    }
  }
  arrange(dt,state){
    if(!this.items.length){this.boxes=[];return}
    const boxes=this.boxes=planPrints(this.app.stage,this.items,state)
    boxes.forEach((box,i)=>{
      const {el}=this.items[i]
      const opacity=this.selected===i?0:box.opacity
      el.style.opacity=opacity
      el.inert=opacity<.92||state.opening||this.focused
      if(opacity===0)return
      if(Math.abs((this.items[i].renderWidth||0)-box.w)>.13){
        el.style.width=box.w+'px'
        el.style.height=box.h+'px'
        el.style.setProperty('--pad',box.pad+'px')
        this.items[i].renderWidth=box.w
      }
      el.style.transform=frameTransform(box)
      el.style.zIndex=String(150+Math.round(box.z*10))
    })
  }
  nearest(x,y){
    let best=-1,d=Infinity
    this.boxes.forEach((b,i)=>{
      if(b.opacity<.68)return
      const dist=Math.hypot(b.x-x,b.y-y)
      if(dist<d){best=i;d=dist}
    })
    return best
  }
  layoutFocus(){
    if(!this.focused || this.closing)return
    const photo=this.items[this.selected],frame=$('enlarged')
    const pad=Math.max(9,Math.min(19,innerWidth*.025))
    const small=innerHeight<500
    const {w,h}=fittedBox(photo.ratio,Math.min(innerWidth*.84,1200)-pad*2,
      Math.min(innerHeight*(small?.63:.724),innerHeight-151)-pad*2)
    const width=Math.max(w,Math.min(innerWidth*.42,196))+pad*2
    const height=h+2*pad+(small?23:38)
    this.focusBox={x:innerWidth/2,y:(innerHeight-(small?53:55))/2,w:width,h:height,tilt:-.018}
    frame.style.width=width+'px'
    frame.style.height=height+'px'
    frame.style.setProperty('--border',pad+'px')
    frame.style.setProperty('--foot',small?'23px':'38px')
    frame.style.transform=frameTransform(this.focusBox)
  }
  transformTo(box){
    const full=this.focusBox
    return `translate3d(${box.x-full.w/2}px,${box.y-full.h/2}px,0) rotate(${box.tilt}rad) scale(${box.w/full.w},${box.h/full.h})`
  }
  open(index,hold=false){
    if(index<0||index>=this.items.length||this.app.m.mode==='rise'||this.closing)return
    const isNew=!this.focused
    this.animation?.cancel()
    this.previousFocus=isNew?document.activeElement:this.previousFocus
    this.selected=index
    this.handHeld=hold
    this.focused=true
    const item=this.items[index],frame=$('enlarged')
    const focus=$('focus')
    this.layoutFocus()
    const image=frame.querySelector('img')
    image.src=item.url
    decode(item.src).then(img=>{
      if(this.selected===index&&this.focused)image.src=img.src
    }).catch(()=>notify('Showing a preview because the original could not load.'))
    const caption=frame.querySelector('figcaption')
    caption.textContent=prefs.name
    $('universe').inert=true
    $('next-photo').hidden=$('prev-photo').hidden=this.items.length===1
    focus.hidden=false
    focus.classList.remove('leaving')
    document.body.classList.add('focus-mode')
    $('return-photo').focus({preventScroll:true})
    const box=this.boxes[index]??this.focusBox
    const start=isNew?this.transformTo(box):frameTransform({...this.focusBox,x:this.focusBox.x+40})
    this.animation=frame.animate([{transform:start,opacity:isNew?1:.23},{transform:frameTransform(this.focusBox),opacity:1}],
      {easing:ease,duration:prefs.reduced?1:isNew?680:380})
    this.app.audio?.effect('photo')
  }
  step(delta){
    if(this.items.length>1&&!this.closing)this.open((this.selected+delta+this.items.length)%this.items.length,this.handHeld)
  }
  close(){
    if(!this.focused||this.closing)return
    this.closing=true
    this.handHeld=false
    const box=this.boxes[this.selected]??this.focusBox
    const focus=$('focus'),frame=$('enlarged')
    const from=getComputedStyle(frame).transform
    this.animation?.cancel()
    document.body.classList.remove('focus-mode')
    focus.classList.add('leaving')
    this.app.audio?.effect('return')
    this.animation=frame.animate([{transform:from},{transform:this.transformTo(box)}],
      {easing:ease,duration:prefs.reduced?1:520,fill:'forwards'})
    this.animation.onfinish=()=>{
      focus.hidden=true
      frame.querySelector('img').removeAttribute('src')
      this.animation.cancel()
      this.animation=null
      this.focused=this.closing=false
      $('universe').inert=false
      this.selected=null
      if(this.previousFocus?.isConnected)this.previousFocus.focus({preventScroll:true})
      else $('winter').focus({preventScroll:true})
    }
  }
}
