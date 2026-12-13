import { icon, mountIcons } from './icons.js'
import { tuning,gain } from './tuning.js'
export const $=id=>document.getElementById(id)
const storageKey='noel.aurora.settings.v1'
const defaults={
  name:'Your Name',wish:'Merry Christmas',volume:.66,music:true,fx:true,track:'wish',
  look:'silver',rotationGain:tuning.rotationGain.initial,spreadGain:tuning.spreadGain.initial,
  showCamera:true, auto:true, fireworks:true, reduced:matchMedia('(prefers-reduced-motion: reduce)').matches
}
function settings() {
  try {
    const read=JSON.parse(localStorage.getItem(storageKey))
    const parsed={...defaults}
    if (read && typeof read==='object') {
      for(const [k,v] of Object.entries(defaults))if(typeof read[k]===typeof v)parsed[k]=read[k]
    }
    parsed.name=parsed.name.trim().slice(0,32)||defaults.name
    parsed.wish=parsed.wish.trim().slice(0,50)||defaults.wish
    parsed.volume=Math.max(0,Math.min(1,parsed.volume))
    parsed.look=parsed.look==='joy'?'joy':'silver'
    for(const key of Object.keys(tuning))parsed[key]=gain(key,parsed[key])
    return parsed
  } catch { return {...defaults} }
}
export const prefs=settings()
export function persist() {
  try { localStorage.setItem(storageKey,JSON.stringify(prefs)) }
  catch { notify('Preferences will last for this session only.') }
}
let toastTimer
export function notify(msg,duration=2400) {
  const toast=$('notice')
  if($('sheet').open)$('sheet').append(toast)
  else document.body.append(toast)
  toast.textContent=msg
  toast.hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>toast.hidden=true,duration)
}
export const sheet={
  el:$('sheet'),
  inside:$('inside'),
  get open(){return this.el.open},
  show(title,body,key=''){
    this.el.dataset.page=key
    $('sheet-title').textContent=title
    this.inside.innerHTML=body
    mountIcons(this.inside)
    if(!this.open)this.el.showModal()
    this.inside.scrollTop=0
  },
  hide(){this.el.close()}
}
$('dismiss').onclick=()=>sheet.hide()
sheet.el.addEventListener('click',e=>{if(e.target===sheet.el)sheet.hide()})
sheet.el.addEventListener('close',()=>{
  document.body.append($('notice'))
  sheet.inside.replaceChildren()
  sheet.el.removeAttribute('data-page')
})

export function writeGreeting(wish=prefs.wish,name=prefs.name) {
  const title=$('wish'),sign=$('name').querySelector('span')
  title.textContent=wish
  sign.textContent=name
  title.classList.toggle('han',/[\u3040-\u9fff]/.test(wish))
  title.removeAttribute('style')
  sign.removeAttribute('style')
  const rect=title.getBoundingClientRect()
  const compact=innerHeight<=505&&innerWidth/innerHeight>=1.3
  const max=innerWidth*(compact?.42:.925)
  if(rect.width>max)title.style.fontSize=(parseFloat(getComputedStyle(title).fontSize)*max/rect.width)+'px'
  const signW=sign.getBoundingClientRect().width
  const labelMax=innerWidth*(compact?.28:.44)
  if(signW>labelMax)sign.style.fontSize=(parseFloat(getComputedStyle(sign).fontSize)*labelMax/signW)+'px'
}
export function editGreeting(field) {
  sheet.show('Make a Wish',`<form id="edit-form" class="form">
    <label>Greeting<input id="edit-wish" type="text" required maxlength="50" autocomplete="off" placeholder="Merry Christmas" dir="auto"></label>
    <label>To<input id="edit-name" type="text" required maxlength="32" autocomplete="off" placeholder="Your Name" dir="auto"></label>
    <div class="edit-preview"><p></p><span></span></div>
    <button class="gold wide" type="submit">${icon('checked')}Save Greeting</button>
  </form>`,'edit')
  const name=$('edit-name'),wish=$('edit-wish'),form=$('edit-form')
  name.value=prefs.name
  wish.value=prefs.wish
  form.oninput=()=>{
    for(const el of [name,wish]) el.setCustomValidity(el.value.trim()?'':'Enter a greeting and a name.')
    form.querySelector('p').textContent=wish.value.trim()
    form.querySelector('span').textContent=name.value.trim()
  }
  form.oninput()
  form.onsubmit=e=>{
    e.preventDefault()
    prefs.name=name.value.trim()
    prefs.wish=wish.value.trim()
    persist()
    writeGreeting()
    sheet.hide()
    $('greeting').animate([{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)'}],{duration:prefs.reduced?0:720})
  }
  const focus=field==='name'?name:wish
  focus.focus()
  focus.select()
}
export function reflectLook(){
  document.body.dataset.look=prefs.look
  for(const button of document.querySelectorAll('button[data-look]')){
    button.setAttribute('aria-pressed',button.dataset.look===prefs.look)
  }
}

export function previewPanel(){
  const choice=(camera,label)=>`<label>
    <input type="radio" name="preview" value="${camera?'camera':'gestures'}" ${prefs.showCamera===camera?'checked':''}>
    <span>${icon(camera?'camera':'hand')}${label}</span>
  </label>`
  return `<section class="preview-panel" role="radiogroup" aria-labelledby="preview-label">
    <strong id="preview-label">Preview</strong>
    <div class="preview-body">
      <canvas id="preview-sample" width="320" height="240" aria-hidden="true" hidden></canvas>
      <div class="preview-choices">
        ${choice(false,'Show gestures')}
        ${choice(true,'Show camera')}
      </div>
    </div>
  </section>`
}
export function bindPreview(hands){
  for(const input of sheet.inside.querySelectorAll('input[name="preview"]')){
    input.onchange=()=>{
      if(!input.checked)return
      prefs.showCamera=input.value==='camera'
      hands?.refreshPreview()
      persist()
    }
  }
  hands?.refreshPreview()
}

export function sensitivityPanel(){
  const lines=Object.entries(tuning).map(([key,{label,min,max,step}])=>
    `<div class="tune"><label for="${key}">${label}</label><output for="${key}" id="${key}-value"></output>
       <input type="range" id="${key}" min="${min}" max="${max}" step="${step}" value="${prefs[key]}"></div>`).join('')
  return `<section class="sensitivity">
    <div class="tune-title"><strong>Gesture sensitivity</strong><button id="reset-gains" type="button">${icon('replay')}Reset</button></div>
    ${lines}<p>Rotation starts at 2× normal speed. Higher spread sensitivity scatters more stars with a smaller movement.</p>
    <div id="hand-live" class="hand-live" hidden><span>Show your hand</span><meter min="0" max="1" value="0" aria-label="Current spread"></meter><b>0%</b></div>
  </section>`
}
export function bindSensitivity(){
  const show=key=>{
    const control=$(key),value=prefs[key]
    const text=value.toFixed(1)+'×'
    control.value=String(value)
    control.setAttribute('aria-valuetext',text)
    $(key+'-value').textContent=text
    const {min,max}=tuning[key]
    control.style.setProperty('--fill',(value-min)/(max-min)*100+'%')
  }
  for(const key of Object.keys(tuning)){
    show(key)
    $(key).oninput=e=>{
      prefs[key]=gain(key,e.target.valueAsNumber)
      show(key)
      persist()
    }
  }
  $('reset-gains').onclick=()=>{
    for(const [key,option] of Object.entries(tuning)){
      prefs[key]=option.initial
      show(key)
    }
    persist()
  }
}
export function showHelp(app){
  const items=[
    ['magic','Light and scatter','Once lit, tap the tree to scatter or gather stars. Tap the sky for fireworks.'],
    ['move','Rotate and zoom','Drag sideways to rotate, up to scatter or down to gather. Scroll or pinch to zoom. Double-tap the sky to reset.'],
    ['photo','Hang a memory','Add photos, then tap one to see it up close. Tap again to put it back.'],
    ['edit','Make it personal','Tap the greeting or name to edit it. Controls disappear in your saved card.'],
    ['hand','Use your hands','Open your hand halfway and hold it there. Adjust sensitivity in Gestures or Settings.']
  ]
  sheet.show('How to Play',`<div class="help-list">${items.map(([i,h,t])=>`<div>${icon(i)}<div><strong>${h}</strong><p>${t}</p></div></div>`).join('')}</div>
    <button id="go-settings" class="glass wide">${icon('settings')}Style & Gesture Settings</button>
    <p class="fine desktop">Press Space to light the tree or scatter stars. Use arrows to rotate, H to hide controls and Esc to exit.</p>`,'help')
  $('go-settings').onclick=()=>showSettings(app)
}
export function showSettings(app){
  sheet.show('Settings',`<div class="style-options" role="group" aria-label="Style">
      <button type="button" data-look="silver"><span>Silver</span><small>Silver stardust</small></button>
      <button type="button" data-look="joy"><span>Joy</span><small>Golden pines</small></button>
    </div>
    ${previewPanel()}
    ${sensitivityPanel()}
    <div class="options">
      ${switchControl('auto','Auto-rotate',prefs.auto)}
      ${switchControl('fireworks','Auto fireworks',prefs.fireworks)}
      ${switchControl('reduced','Reduce motion',prefs.reduced)}
    </div>
    <div class="two"><button id="reset" class="glass">${icon('replay')}Reset view</button>
    <button id="hide-ui" class="glass">${icon('eye')}Hide controls</button></div>`,'settings')
  bindPreview(app.hands)
  bindSensitivity()
  reflectLook()
  for(const b of sheet.inside.querySelectorAll('button[data-look]'))b.onclick=()=>app.chooseLook(b.dataset.look)
  for(const k of ['auto','fireworks','reduced']){
    $('switch-'+k).onchange=e=>{
      prefs[k]=e.target.checked
      persist()
      app.options()
    }
  }
  $('reset').onclick=()=>{app.reset();sheet.hide()}
  $('hide-ui').onclick=()=>{sheet.hide();app.immersive(true)}
}
export function switchControl(id,label,value) {
  return `<label class="switch"><span>${label}</span><input id="switch-${id}" role="switch" type="checkbox" ${value?'checked':''}><i></i></label>`
}
export async function toggleFullscreen(app) {
  if(!document.fullscreenEnabled) {app.immersive(!document.body.classList.contains('immersive'));return}
  try{
    if(document.fullscreenElement)await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{app.immersive(true);notify('Controls hidden')}
}
export function fullscreenState(){
  const full=!!document.fullscreenElement
  const btn=$('fullscreen')
  btn.innerHTML=icon(full?'shrink':'expand')
  btn.title=document.fullscreenEnabled ? (full?'Exit full screen':'Full screen') : 'Immersive mode'
  btn.setAttribute('aria-label',btn.title)
}
