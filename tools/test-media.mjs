import { createHash } from 'node:crypto'
import { mkdir,writeFile } from 'node:fs/promises'
import { sample } from '../site/src/instruments.js'

const dir=new URL('../tests/tmp/',import.meta.url)
await mkdir(dir,{recursive:true})
const {buffer,rate}=sample('box')
const wav=Buffer.alloc(44+buffer.length*2)
wav.write('RIFF')
wav.writeUInt32LE(wav.length-8,4)
wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16)
wav.writeUInt16LE(1,20)
wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24)
wav.writeUInt32LE(rate*2,28)
wav.writeUInt16LE(2,32)
wav.writeUInt16LE(16,34)
wav.write('data',36)
wav.writeUInt32LE(wav.length-44,40)
for(let i=0;i<buffer.length;i++)wav.writeInt16LE(Math.round(buffer[i]*12300),44+i*2)
await writeFile(new URL('Noel-chime.wav',dir),wav)
console.log('Synthetic WAV fixture,',wav.length,'bytes')
if(process.argv.includes('--hands')){
  const refs={
    'fist':'43fa1cabf3f90d574accc9a56986e2ee48638ce59fc65af1846487f73bb2ef24',
    'pointing_up':'ecf8ca2611d08fa25948a4fc10710af9120e88243a54da6356bacea17ff3e36e',
    'right_hands':'4b5134daa4cb60465535239535f9f74c2842aba3aa5fd30bf04ef5678f93d87f',
    'thumb_up':'5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291'
  }
  for(const [name,hash] of Object.entries(refs)){
    const res=await fetch('https://storage.googleapis.com/mediapipe-assets/'+name+'.jpg')
    if(!res.ok)throw Error(name+' '+res.status)
    const image=Buffer.from(await res.arrayBuffer())
    if(createHash('sha256').update(image).digest('hex')!==hash)throw Error('Image checksum changed for '+name)
    await writeFile(new URL(name+'.jpg',dir),image)
    console.log('Verified',name,hash)
  }
}
