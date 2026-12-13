import { $,prefs,sheet,notify,switchControl } from './interface.js'
import { icon } from './icons.js'
import { saveCard,download } from './card.js'
import { songs } from './scores.js'

function live(controller) {
  return !controller.signal.aborted && sheet.open && sheet.el.dataset.page==='keepsake'
}
function arrange(title,content){
  sheet.show(title,content,'keepsake')
}
function choice(portrait,format) {
  const width=portrait?9:16,height=portrait?16:9
  return `<button class="film-format" type="button" aria-pressed="false" data-portrait="${Number(portrait)}"><i style="width:${width}px;height:${height}px"></i>${format}</button>`
}

export async function keepsake(app){
  if(sheet.open||app.exporting)return
  const settings={...prefs}
  settings.withPhotos=app.album.items.length>0
  settings.spotlight=(settings.withPhotos||settings.look==='silver')&&!settings.reduced
  const ctrl=new AbortController()
  sheet.el.addEventListener('close',()=>ctrl.abort(),{once:true})
  let portrait=app.stage.view.phone
  const file=app.audio.file
  const title=settings.track==='local'?app.audio.localName:songs.find(s=>s.id===settings.track)?.title
  const sound=settings.music&&settings.volume>0?title:settings.fx?'Effects only':'Silent'
  arrange('Save Card',`
    <section class="card-mode">
      <h3>A moment in the snow</h3>
      <p>Save this view with your photos and the controls hidden.</p>
      <button class="glass wide" id="card-image">${icon('photo')}Save Image · PNG</button>
    </section>
    <section class="card-mode" id="movie-options">
      <h3>Christmas Film <small>24 sec</small></h3>
      <p>Watch a single star grow into a tree, with your photos, greeting and a sky full of fireworks.</p>
      <div class="film-modes">${choice(false,'Landscape 16:9')}${choice(true,'Portrait 9:16')}</div>
      <div class="film-feature">${switchControl('spotlight',settings.withPhotos?'Scatter stars and feature the first photo':'Show stars scattering in 3D',settings.spotlight)}</div>
      <p class="music-credit">${icon('music')}<span dir="auto"></span></p>
      <button class="gold wide" id="create-film" disabled>Checking video support…</button>
      <p class="fine" id="format-note"></p>
    </section>`)
  sheet.inside.querySelector('.music-credit span').textContent=sound
  if($('switch-spotlight'))$('switch-spotlight').onchange=e=>{settings.spotlight=e.target.checked}
  $('card-image').onclick=async()=>{
    if(app.saving)return
    app.saving=true
    $('card-image').disabled=true
    try{
      await saveCard(app)
      if(live(ctrl))sheet.hide()
    }catch(error){console.error(error);notify('Could not save the card. Try again.')}
    finally{
      app.saving=false
      if(live(ctrl)&&$('card-image'))$('card-image').disabled=false
    }
  }
  const make=$('create-film'),note=$('format-note')
  const choices=[...sheet.inside.querySelectorAll('.film-format')]
  let format,api,serial=0
  const update=async()=>{
    const call=++serial
    for(const c of choices)c.setAttribute('aria-pressed',Number(c.dataset.portrait)===Number(portrait))
    make.disabled=true
    try{
      api=await import('./encode.js')
      const next=await api.formatFor(portrait,settings.music||settings.fx)
      if(call!==serial||!live(ctrl))return
      if(!next)throw Error('Unavailable')
      format=next
      make.disabled=false
      make.innerHTML=icon('play')+'Create Film · '+format.ext.toUpperCase()
      note.textContent=`${format.width} × ${format.height} · Rendered on your device. ${app.hands?.active?'The camera will turn off. ':''}${settings.music&&settings.track==='local'?'Your song will be included. Check your sharing rights.':''}`
    }catch{
      choices.forEach(c=>c.disabled=true)
      make.hidden=true
      note.textContent='This browser cannot encode the film. Save a PNG above or try the latest Chrome.'
    }
  }
  for(const c of choices)c.onclick=()=>{portrait=Boolean(+c.dataset.portrait);update()}
  make.onclick=async()=>{
    if(!format||app.exporting||app.saving)return
    if(settings.music&&settings.track==='local'&&file?.size>48*1024*1024){
      notify('Try a shorter clip or choose a built-in song before creating a film.',4100)
      return
    }
    app.exporting=true
    app.hands?.stop()
    app.audio.visibility(true)
    arrange('Create Film',`
      <canvas id="preview-reel" class="reel"></canvas>
      <div class="progress-label" role="status"><span>Arranging stars and music…</span><output id="progress-count">0%</output></div>
      <progress id="render-progress" value="0" max="1"></progress>
      <p class="fine">Keep this tab open. Closing this panel cancels the film.</p>
      <button class="glass wide" id="cancel-film">Cancel Film</button>`)
    const meter=$('render-progress'),number=$('progress-count')
    const label=sheet.inside.querySelector('.progress-label span')
    $('cancel-film').onclick=()=>{ctrl.abort();sheet.hide()}
    const progress=v=>{
      meter.value=v
      number.textContent=Math.floor(100*v)+'%'
      label.textContent=v>=.994?'Finishing your film…':v>.4?'Lighting up the sky…':'Drawing each frame…'
    }
    try{
      const blob=await api.encode($('preview-reel'),format,settings,app.album,file,ctrl.signal,progress)
      if(!live(ctrl))return
      const src=URL.createObjectURL(blob)
      ctrl.signal.addEventListener('abort',()=>URL.revokeObjectURL(src),{once:true})
      const safe=settings.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g,'').trim()
      const suffix=(settings.look==='silver'?'-Silver':'')+(settings.spotlight?(settings.withPhotos?'-Memories':'-3D'):'')+(portrait?'-Portrait':'')
      const filename='Noel'+(safe?'-'+safe:'')+suffix+'.'+format.ext
      arrange('Your Christmas Film',`
        <video class="reel" id="finished-film" controls playsinline preload="metadata"></video>
        <p class="fine">${format.width} × ${format.height} · 24 sec · ${(blob.size/1048576).toFixed(1)} MB</p>
        <button class="gold wide" id="film-download">${icon('checked')}Download Film · ${format.ext.toUpperCase()}</button>`)
      const reel=$('finished-film')
      reel.src=src
      // Avoid playing a second copy of the live soundtrack over the preview.
      reel.onplay=()=>app.audio.visibility(true)
      reel.onpause=()=>{if(!document.hidden)app.audio.visibility(false)}
      ctrl.signal.addEventListener('abort',()=>{
        reel.pause()
        reel.removeAttribute('src')
        reel.load()
        if(!document.hidden)app.audio.visibility(false)
      },{once:true})
      $('film-download').onclick=()=>download(blob,filename)
    }catch(err){
      if(!live(ctrl))return
      console.error(err)
      arrange('Could not create film','<p id="render-error"></p><button class="glass wide" id="close-failure">Back to Tree</button>')
      $('render-error').textContent=/^(Choose the local|Could not decode|The winter|GPU memory)/.test(err.message)?err.message:'Close other video tabs and try again, or save a PNG instead.'
      $('close-failure').onclick=()=>sheet.hide()
    }finally{
      app.exporting=false
      app.last=performance.now()
      if(!document.hidden)app.audio.visibility(false)
    }
  }
  await update()
}
