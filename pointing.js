import {localRect} from './frame.js'
// Map a comfortable, central pointing range in the video to the whole studio.
// Expanded magnetic targets compensate for the small tremor at the fingertip.
const clamp=v=>Math.min(1,Math.max(0,v))
export function createPointer(){
  const cursor=document.querySelector('#pointer')
  const video=document.querySelector('video')
  let x,y,aimed,since=0,confirmed=false,lastPoint=0
  function clear(){
    cursor.classList.remove('active')
    aimed?.classList.remove('aim')
    aimed=null
    confirmed=false
    x=y=undefined
    lastPoint=0
  }
  function update(gesture,state){
    const now=performance.now()
    if(!gesture.pointing){
      if(lastPoint && now-lastPoint<155)return true
      clear()
      return false
    }
    lastPoint=now
    const r=localRect(video)
    const finger=gesture.xy[8]
    const x1=clamp(((finger.x-r.left)/r.width-.15)/.70)*state.w
    const y1=clamp(((finger.y-r.top)/r.height-.09)/.60)*state.h
    const factor=x==null?1:Math.min(.78,.28+Math.hypot(x1-x,y1-y)/210)
    x=x==null?x1:x+(x1-x)*factor
    y=y==null?y1:y+(y1-y)*factor
    let target=null,best=Infinity
    const controls=document.querySelectorAll('#modes button, #styles:not([inert]) button, #fold, #layout, #hints')
    for(const button of controls){
      const b=localRect(button)
      const sx=b.left+b.width*.5,sy=b.top+b.height*.5
      const dx=Math.abs(x-sx),dy=Math.abs(y-sy)
      const pad=button===aimed?1.18:1
      if(dx>(b.width*.5+18)*pad || dy>(b.height*.5+Math.max(22,.06*state.h))*pad)continue
      const distance=Math.hypot(dx,dy)*(button===aimed?.82:1)
      if(distance<best){target=button;best=distance}
    }
    if(target!==aimed){
      aimed?.classList.remove('aim')
      aimed=target
      aimed?.classList.add('aim')
      since=now
      confirmed=false
    }
    let px=x,py=y
    if(aimed){
      const b=localRect(aimed)
      px=Math.min(b.right-5,Math.max(b.left+5,x))
      py=Math.min(b.bottom-5,Math.max(b.top+5,y))
    }
    const progress=aimed?clamp((now-since)/720):0
    cursor.classList.add('active')
    cursor.style.left=px+'px'
    cursor.style.top=py+'px'
    cursor.style.setProperty('--dwell',progress*360+'deg')
    if(progress===1 && !confirmed){
      confirmed=true
      if(!aimed.matches('[aria-pressed="true"][data-mode], [aria-pressed="true"][data-style]'))aimed.click()
    }
    return true
  }
  return {update,clear,active:()=>lastPoint>0}
}
