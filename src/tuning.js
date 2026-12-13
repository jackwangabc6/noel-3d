import { clamp } from './motion.js'

// 1× is the original scene's hand rotation. Only the camera uses this gain.
export const tuning={
  rotationGain:{label:'Rotation',min:.5,max:4,step:.1,initial:2},
  spreadGain:{label:'Spread',min:.5,max:2.5,step:.1,initial:1}
}
export function gain(key,n){
  const {min,max,initial}=tuning[key]
  return Number.isFinite(n)?clamp(n,min,max):initial
}
// Bias the stroke, keeping fist and open palm exactly reachable at every gain.
export function expandResponse(openness,sensitivity){
  const x=clamp(openness),s=gain('spreadGain',sensitivity)
  return x*s/(1+(s-1)*x)
}
