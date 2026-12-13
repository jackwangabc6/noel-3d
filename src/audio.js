import { songs,originals } from './scores.js'
import { Player } from './player.js'
import { warmup } from './instruments.js'
import { $,prefs,persist,notify,sheet,switchControl } from './interface.js'
import { icon } from './icons.js'
import { media } from './library.js'

function inspectAudio(file){
  return new Promise((resolve,reject)=>{
    const temp=new Audio()
    const url=URL.createObjectURL(file)
    let settled=false
    const end=ok=>{
      if(settled)return
      settled=true
      clearTimeout(deadline)
      URL.revokeObjectURL(url)
      temp.removeAttribute('src')
      temp.load()
      if(ok)resolve()
      else reject(Error('Cannot play this file. Try MP3, M4A, WAV or OGG.'))
    }
    const deadline=setTimeout(()=>end(false),12000)
    temp.onloadeddata=()=>end(Number.isFinite(temp.duration)&&temp.duration>0)
    temp.onerror=()=>end(false)
    temp.preload='auto'
    temp.src=url
  })
}

export class Soundtrack extends Player {
  constructor(){
    super(prefs,()=>this.paint(),notify)
    this.file=null
  }
  async init(){
    warmup()
    if(!songs.some(s=>s.id===prefs.track) && prefs.track!=='local')prefs.track='wish'
    try{
      const stored=await media('track')
      if(stored?.blob instanceof Blob){
        this.file=stored.blob
        this.localName=stored.name
        this.localArtist=stored.artist
      }
    }catch{}
    if(prefs.track==='local'&&!this.file)prefs.track='wish'
    this.paint()
  }
  get list(){
    if(!this.file)return songs
    return [...songs,{id:'local',title:this.localName,artist:this.localArtist}]
  }
  get now(){
    const id=this.channel?.id??(this.paused?this.pausedId:this.intro?'dawn':prefs.track)
    return this.list.find(s=>s.id===id)||songs[0]
  }
  paint(){
    const live=this.active&&prefs.music&&prefs.volume>0
    $('music').classList.toggle('playing',live)
    $('music').title=live?this.now.title:'Music & Sound'
    if(!sheet.open||sheet.el.dataset.page!=='music')return
    $('song-title').textContent=this.now.title
    $('artist').textContent=this.now.artist
    const on=this.active&&prefs.music
    $('play').innerHTML=icon(on?'pause':'play')
    $('play').setAttribute('aria-label',on?'Pause':'Play')
    $('music-state').textContent=on?(prefs.volume===0?'Muted':this.intro&&!this.userChosen?'Prelude':'Now playing'):!prefs.music?'Music off':this.paused?'Paused':'Ready'
    $('switch-music').checked=prefs.music
    $('switch-fx').checked=prefs.fx
    $('vol-output').textContent=Math.round(prefs.volume*100)+'%'
    for(const row of sheet.inside.querySelectorAll('.track'))row.setAttribute('aria-pressed',row.dataset.id===prefs.track?'true':'false')
  }
  select(id){
    this.choose(id)
    persist()
  }
  cycle(n){
    const tracks=this.list
    const index=tracks.findIndex(t=>t.id===this.now.id)
    this.select(tracks[(index+n+tracks.length)%tracks.length].id)
  }
  async importFile(file,song){
    if(!file)return
    if(file.size>96*1024*1024){notify('Choose a track up to 96 MB.');return}
    try{await inspectAudio(file)}catch(e){notify(e.message);return}
    this.file=file
    this.localName=song?.title||file.name.replace(/\.[^.]+$/,'')
    this.localArtist=song?.artist||'Local music'
    if(this.intro&&!this.userChosen){
      prefs.track='local'
      prefs.music=true
      this.update()
      persist()
    }else this.select('local')
    if(sheet.open && sheet.el.dataset.page==='music')this.panel()
    try {
      await media('track',{blob:file,name:this.localName,artist:this.localArtist})
      notify(this.intro&&!this.userChosen?'This song will play when the tree lights up.':'Saved as your celebration song.')
    } catch {
      notify('Audio is available for this session only.')
    }
  }
  async forget(){
    if(this.now.id==='local'||prefs.track==='local'){
      if(this.active&&prefs.music)this.select('wish')
      else{prefs.track='wish';this.pausedId='wish';this.pausedAt=0;persist()}
    }
    this.file=null
    try{await media('track',null)}catch{notify('Could not clear the saved track.')}
    if(sheet.open&&sheet.el.dataset.page==='music')this.panel()
  }
  panel(){
    const original=(s,i)=>`<div class="official-row"><a href="https://music.apple.com/us/song/${s.apple}" target="_blank" rel="noopener noreferrer">
      <span>${s.title} ${icon('arrow')}</span><small>${s.artist}${i===0?' · Apple Music · Featured':''}</small></a><button class="plain circle" aria-label="Import ${s.title}" title="Import a licensed copy" data-import="${i}">${icon('upload')}</button></div>`
    sheet.show('Music & Sound',`
      <section class="now">
        <div class="record">${icon('music')}</div>
        <div><small id="music-state"></small><strong id="song-title" dir="auto"></strong><p id="artist"></p></div>
      </section>
      <div class="transport">
        <button class="plain circle" id="previous" aria-label="Previous track">${icon('previous')}</button>
        <button class="gold circle" id="play" aria-label="Play">${icon('play')}</button>
        <button class="plain circle" id="next" aria-label="Next track">${icon('skip')}</button>
      </div>
      <div class="volume">${icon('volume')}<input type="range" id="volume" aria-label="Music volume" min="0" max="100" step="1" value="${Math.round(prefs.volume*100)}"><output id="vol-output"></output></div>
      <div class="toggles">${switchControl('music','Music',prefs.music)}${switchControl('fx','Sound effects',prefs.fx)}</div>
      <section class="original-pick">
        ${original(originals[0],0)}
        <p>Tap the title to listen or use the upload icon to import a licensed copy.</p>
      </section>
      <h3>After the intro</h3>
      <div id="tracks"></div>
      <input type="file" id="select-audio" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" hidden>
      <button class="glass wide" id="pick-track">${icon('upload')}${this.file?'Replace track':'Import music'}</button>
      <details class="official">
        <summary>More songs on Apple Music ${icon('right')}</summary>
        ${originals.slice(1).map((s,i)=>original(s,i+1)).join('')}
      </details>
      <p class="fine">The built-in score uses instrument samples and synths. Imported music stays on this device. Listen to original recordings on Apple Music or import a licensed copy.</p>`,'music')
    const container=$('tracks')
    for(const [i,song] of this.list.entries()){
      const line=document.createElement('div')
      line.className='track-row'
      const btn=document.createElement('button')
      btn.className='track'
      btn.dataset.id=song.id
      btn.innerHTML=`<span class="number">0${i+1}</span><span class="track-label"><span></span><small></small></span>${icon('checked')}`
      btn.querySelector('.track-label span').textContent=song.title
      btn.querySelector('small').textContent=song.artist
      btn.onclick=()=>this.select(song.id)
      line.append(btn)
      if(song.id==='local'){
        const drop=document.createElement('button')
        drop.className='plain circle'
        drop.setAttribute('aria-label','Remove track')
        drop.innerHTML=icon('remove')
        drop.onclick=()=>this.forget()
        line.append(drop)
      }
      container.append(line)
    }
    $('play').onclick=()=>{
      if(this.active&&prefs.music)this.pause()
      else{
        prefs.music=true
        if(!this.active)this.resume()
        this.update()
        persist()
      }
    }
    $('previous').onclick=()=>this.cycle(-1)
    $('next').onclick=()=>this.cycle(1)
    $('volume').oninput=e=>{
      prefs.volume=Number(e.target.value)/100
      this.update()
      persist()
    }
    $('switch-music').onchange=e=>{
      prefs.music=e.target.checked
      if(prefs.music&&!this.active)this.resume()
      this.update()
      persist()
    }
    $('switch-fx').onchange=e=>{
      prefs.fx=e.target.checked
      this.update()
      if(prefs.fx)this.effect('photo')
      persist()
    }
    const input=$('select-audio')
    let selection
    const pick=k=>{
      selection=originals[k]
      input.value=''
      input.click()
    }
    $('pick-track').onclick=()=>pick(-1)
    input.onchange=()=>this.importFile(input.files[0],selection)
    for(const btn of sheet.inside.querySelectorAll('[data-import]'))btn.onclick=()=>pick(Number(btn.dataset.import))
    for(const link of sheet.inside.querySelectorAll('.official-row a'))link.onclick=()=>this.pause()
    this.paint()
  }
}
