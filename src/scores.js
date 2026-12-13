import { random } from './motion.js'

export const songs=[
  {id:'wish',title:'We Wish You a Merry Christmas',artist:'Noël Ensemble · Christmas Waltz'},
  {id:'silent',title:'Silent Night',artist:'Noël Ensemble · Piano'},
  {id:'jazz',title:'Christmas Jazz',artist:'Noël Ensemble · Jazz Trio'},
  {id:'dawn',title:'Under the Aurora',artist:'Noël Ensemble · Music Box'}
]
export const originals=[
  {title:'All I Want for Christmas Is You',artist:'Mariah Carey',apple:'1777295881'},
  {title:'Last Christmas',artist:'Wham!',apple:'1485908120'},
  {title:'Jingle Bell Rock',artist:'Bobby Helms',apple:'1358462132'},
  {title:'Santa Tell Me',artist:'Ariana Grande',apple:'1443114846'}
]

const pitchMap={C:0,D:2,E:4,F:5,G:7,A:9,B:11}
export function note(str) {
  const m=/^([A-G])([#b]?)([0-7])$/.exec(str)
  if(!m)throw Error('Unrecognised pitch '+str)
  return (+m[3]+1)*12+pitchMap[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)
}
const chordBook={
 G:'G2 D3 B3 D4 G4', D:'D2 A2 A3 D4 F#4', D7:'D2 A2 C4 D4 F#4', A:'A2 E3 C#4 E4 A4',
 Am:'A2 E3 C4 E4 A4', Em:'E2 B2 B3 E4 G4', C:'C3 G3 C4 E4 G4',
 F:'F2 C3 A3 C4 F4', G7:'G2 D3 B3 D4 F4',Bm:'B2 F#3 B3 D4 F#4',
 C6:'C2 G2 A3 E4 G4', Am7:'A2 E3 G3 C4 E4', Dm9:'D2 A2 F3 C4 E4', G13:'G2 D3 B3 E4 F4',
 Em7:'E2 B2 G3 D4 F#4', A7:'A2 E3 G3 C#4 F#4', F6:'F2 C3 A3 D4 G4',Fm:'F2 C3 Ab3 C4 F4',
 Cmaj:'C2 G2 B3 E4 G4', B7:'B2 F#3 A3 D#4 F#4',D9:'D2 A2 C4 E4 F#4'
}
const chords=Object.fromEntries(Object.entries(chordBook).map(([id,v])=>[id,v.split(' ').map(note)]))

// Timing in beats, not animation frames. An event is converted to seconds once.
function score(bpm,beats,bars,seed=21) {
  const events=[]
  const b=60/bpm,rand=random(seed)
  function play(t,key,len,gain,voice='piano',pan=0){
    events.push({time:Math.max(0,t*b),key,len:len*b,voice,gain,pan})
  }
  function tune(start,row,voice,gain,octave=0,pan=0,swing=false) {
    let t=0
    for(const spec of row.split(' ')){
      const [name,duration]=spec.split(':')
      const len=+duration||1
      const time=start+t+(swing&&t%1===.5?.143:0)
      if(name!=='_')play(time,note(name)+octave,len*1.12+.16,gain*(.93+.12*rand()),voice,pan)
      t+=len
    }
    if(Math.abs(t-beats)>.0001)throw new Error('Check melody meter: '+row)
  }
  const end=()=>({events:events.sort((a,b)=>a.time-b.time),beat:b,duration:b*bars*beats,bars})
  return {play,tune,rand,end}
}

function dawn(){
  const progression='G Em C D G Bm C D Em Bm C G Am Em C D'.split(' ')
  const parts=[
    'D5:1.5 G5:0.5 B5 A5','G5:2 E5:1.5 B4:0.5','C5 G5 E5 D5','A4:2 F#5 A5',
    'B5:1.5 A5:0.5 G5 D5','F#5:2 D5 A4','E5:1.5 G5:0.5 B5 D6','A5:3 _:1',
    'B4 E5 G5 B5','D6:1.5 B5:0.5 A5 F#5','E5 G5 D6 C6','B5:2 G5:2',
    'A5 E5 C5 E5','G5 D5 B4 E5','D5:1.5 E5:0.5 G5 B5','A5:2 F#5:1.5 _:0.5']
  const {play,tune,end}=score(75,4,16)
  progression.forEach((id,i)=>{
    const c=chords[id],t=i*4
    tune(t,parts[i],'box',.55,0,.035)
    play(t,c[0],3.9,.29,'piano',-.22)
    for(let j=0;j<3;j++)play(t+j*.045,c[2+j],4.65,(i===0?.14:.245),'silk',.27-j*.24)
    ;[1,2,3,4,2,3,4,3].forEach((k,j)=>play(t+j*.5+.008*j,c[k],2,.15+(j%2?0:.026),'harp',-.34+j*.069))
    if(i%2!==0)play(t+3.51,c[4]+12,.96,.17,'bell',.38)
  })
  return end()
}

function carol(){
  const harmony='G C A D B7 Em Am D7 G D G D G C Am G'.split(' ')
  const melody=[
    'G4 G4:0.5 A4:0.5 G4:0.5 F#4:0.5','E4 E4 E4',
    'A4 A4:0.5 B4:0.5 A4:0.5 G4:0.5','F#4 D4 D4',
    'B4 B4:0.5 C5:0.5 B4:0.5 A4:0.5','G4 E4 D4:0.5 D4:0.5',
    'E4 A4 F#4','G4:2 D4',
    'G4 G4 G4','F#4:2 F#4','G4 F#4 E4','D4:2 A4',
    'B4 A4 G4','D5 D4 D4:0.5 D4:0.5','E4 A4 F#4','G4:2 D4'
  ]
  const {play,tune,rand,end}=score(116,3,32)
  for(let i=0;i<32;i++){
    const j=i%16,t=i*3,c=chords[harmony[j]]
    // The last beat of each preceding measure is the pickup to the next phrase.
    tune(t,melody[j],'piano',.73,12,.08)
    tune(t+.016,melody[j],i<16?'box':'bell',i<16?.29:.25,12,-.12)
    if(i>15)tune(t+.033,melody[j],'silk',.17,0,.24)
    play(t,c[0],1.47,.64,'bass',-.08)
    play(t,c[0]+12,2.36,.36,'piano',-.31)
    for(let k=2;k<5;k++){
      if(i>=2)play(t+.019*k,c[k],3.34,.18,'silk',(k-3)*.32)
      for(let b=1;b<=2;b++)play(t+b+rand()*.046,c[k],.84,b===1?.225:.194,'piano',-.21)
    }
    if(j%4===3||i>=16){
      ;[2,3,4,3].forEach((n,b)=>play(t+1+b*.5,c[n]+12,1.56,.144,'harp',.38))
    }
    play(t,55,.62,.23,'thump')
    for(let b=0;b<6;b++){
      if(b===0||i>=2)play(t+.5*b+rand()*.013,69+Math.floor(rand()*5),.27,b%2?.086:.16,'sleigh',.36)
    }
    if(j===3||j===7||j===15)play(t+1.5,c[4]+24,1.58,.22,'box',.45)
  }
  return end()
}

function silent(){
  const harmony='C C C C G7 G7 C C F F C C F F C C G7 G7 C Am C G7 C C'.split(' ')
  const melody=[
    'G4:1.5 A4:0.5 G4','E4:3','G4:1.5 A4:0.5 G4','E4:3',
    'D5:2 D5','B4:3','C5:2 C5','G4:3',
    'A4:2 A4','C5:1.5 B4:0.5 A4','G4:1.5 A4:0.5 G4','E4:3',
    'A4:2 A4','C5:1.5 B4:0.5 A4','G4:1.5 A4:0.5 G4','E4:3',
    'D5:2 D5','F5:1.5 D5:0.5 B4','C5:3','E5:3',
    'C5:1.5 G4:0.5 E4','G4:1.5 F4:0.5 D4','C4:3','_:3'
  ]
  const {play,tune,end}=score(78,3,24)
  harmony.forEach((h,i)=>{
    const t=i*3,c=chords[h]
    tune(t,melody[i],'piano',.81,0,.1)
    if(i>=8&&i<22)tune(t+.035,melody[i],'box',.19,12,.29)
    play(t,c[0],3.45,.42,'piano',-.3)
    ;[1,2,3,2,3].forEach((n,j)=>play(t+.5*(j+1)+.044,c[n],1.69,.216-j*.011,'piano',-.26+.088*j))
    ;[2,3,4].forEach((k,j)=>play(t+.03*j,c[k],4.08,.114,'silk',.41-j*.31))
  })
  return end()
}

function jazz(){
  const harmony='C6 Am7 Dm9 G13 Em7 A7 Dm9 G13 Cmaj C6 F6 Fm Em7 Am7 Dm9 G13'.split(' ')
  const phrases=[
    '_:0.5 E4:0.5 G4:0.5 A4:0.5 C5:1.5 A4:0.5','G4 E4:0.5 C4:0.5 E4:2',
    'D4 F4:0.5 A4:0.5 C5 A4:0.5 F4:0.5','B4:1.5 A4:0.5 G4:2',
    'B4:0.5 G4:0.5 F#4:0.5 D4:0.5 E4:1.5 G4:0.5','A4 C#5:0.5 B4:0.5 A4:2',
    'F4:1.5 G4:0.5 A4 C5','D5:0.5 B4:0.5 A4 G4:1.5 _:0.5',
    'G4:0.5 C5:0.5 E5:1.5 D5:0.5 B4','C5:1.5 A4:0.5 G4 E4',
    'F4:0.5 A4:0.5 C5 A4:1.5 G4:0.5','Ab4:1.5 F4:0.5 C4:2',
    '_:0.5 B4:0.5 A4:0.5 G4:0.5 E4 G4','C5:0.5 A4:0.5 G4 E4:2',
    'D4 F4 G4 A4','B4:0.5 D5:0.5 B4:0.5 A4:0.5 G4:1.5 _:0.5']
  const {play,tune,end,rand}=score(105,4,32)
  for(let i=0;i<32;i++){
    const j=i%16,t=i*4,c=chords[harmony[j]]
    tune(t,phrases[j],i<16?'keys':'piano',.72,0,.13,true)
    if(i>=16)tune(t+.034,phrases[j],'box',.17,12,.25,true)
    for(const [b,key] of [c[0],c[1],c[0]+12,chords[harmony[(j+1)%16]][0]+(j%2?1:-1)].entries()){
      play(t+b,key,1.13,b%2?.5:.59,'bass',-.09)
      play(t+b,70+rand()*3,.61,b%2?.187:.116,'brush',.27)
      if(b%2)play(t+b+.67,70,.32,.084,'brush',.17)
    }
    for(const beat of (i%2?[.66,2,3.65]:[0,1.64,3])){
      for(let k=2;k<5;k++)play(t+beat+.018*k,c[k],beat===0?1.44:.83,.23,'keys',-.32)
    }
    if(i%4===0)play(t+.017,c[4]+12,2.3,.27,'bell',.42)
  }
  return end()
}
export const scores=Object.freeze({wish:carol(),silent:silent(),jazz:jazz(),dawn:dawn()})
