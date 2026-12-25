import {movieStudio} from './movie.js'
import {fitStudio,localRect,localPoint} from './frame.js'
import {createPointer} from './pointing.js'
import {drawGreeting,drawSign} from './art/greeting.js'
import {greetingSigns} from './signs.js'
import {snowClap} from './clap.js'
import {closedHand,selectHand,startGrip,gripSample,followGrip} from './tracking.js'
import {createRenderer,setupPicker} from './render.js'
import {atmosphere} from './magic.js'
import {cameraControl} from './camera.js'
import {drawLights} from './art/lights.js'
import {drawOrnaments} from './art/ornaments.js'

const $=sel=>document.querySelector(sel)
const modes=[...document.querySelectorAll('#modes button')]
const world=$('#world'),stage=$('#stage'),handle=$('#catch'),spin=$('#spin')
const lowMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const touch=matchMedia('(pointer:coarse)').matches
const view=createRenderer()
const pointer=createPointer()
const clap=snowClap()
const signs=greetingSigns()
let greetingAt=null,origin=null,sign=null
$('#fold').onclick=()=>{
  const list=$('#styles')
  list.inert=!list.inert
  $('#fold').setAttribute('aria-expanded',String(!list.inert))
  setLabel($('#fold'),list.inert?'Show tree styles':'Hide tree styles')
}
const magic=atmosphere(view.sky,view.front,lowMotion)
const {sin,cos,PI,hypot,min,max,abs}=Math
const clamp=(x,lo=0,hi=1)=>max(lo,min(hi,x))
const lerp=(a,b,t)=>a+(b-a)*t
const ease=x=>x*x*(3-2*x)
const s={t:0,dt:0,yaw:0,style:'noel',phase:'idle',mode:'star',grow:0,live:false,quiet:false,recording:false,frostAt:null,progress:0}
const landed=new Set()
let clock=0,entered=0,grab=null,rotation=null,angle=0,velocity=0,flight,homeBounce=0
let hand=null,lastHand=0,pinched=false,slipAt=0,handReady=true
let messageId,enabled=false,audio,trackOut
const bellPattern={star:[523,659,784,1047,1319,1568],lights:[784,988,1175,1568,1976],ornaments:[659,784,988,1319]}
function chime(notes,interval=.095,volume=.055){
  if(!enabled)return
  audio.resume()
  notes.forEach((freq,i)=>{
    const now=audio.currentTime+i*interval
    for(const [tone,amp] of [[1,1],[2.012,.15],[3.01,.047]]){
      const osc=audio.createOscillator(), env=audio.createGain()
      osc.frequency.value=freq*tone
      osc.connect(env).connect(audio.destination)
      if(trackOut)env.connect(trackOut)
      env.gain.setValueAtTime(.00001,now)
      env.gain.exponentialRampToValueAtTime(volume*amp,now+.009)
      env.gain.exponentialRampToValueAtTime(.00001,now+1.85/tone)
      osc.start(now);osc.stop(now+1.9)
    }
  })
}
function setLabel(el,text){el.title=text;el.setAttribute('aria-label',text)}
$('#sound').onclick=()=>{
  audio??=new AudioContext()
  enabled=!enabled
  $('#sound').setAttribute('aria-pressed',String(enabled))
  setLabel($('#sound'),enabled?'Mute sound':'Enable sound')
  if(!enabled && !s.recording)audio.suspend()
  else chime([659,988,1319])
}
function message(text,duration=3600){
  const el=$('#status')
  clearTimeout(messageId)
  el.textContent=text
  el.classList.toggle('show',!!text)
  if(text)messageId=setTimeout(()=>el.classList.remove('show'),duration)
}
if(!document.fullscreenEnabled)$('#full').hidden=true
$('#full').onclick=async()=>{
  try{
    if(document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  }catch{message('Full screen is unavailable in this window.')}
}
document.addEventListener('fullscreenchange',()=>setLabel($('#full'),document.fullscreenElement?'Exit full screen':'Full screen'))
const background=new Image()
background.src=window.packed?.night||'./assets/night.png'
const movies=movieStudio(s,background,message,resize,()=>{
  if(!enabled || !audio)return null
  trackOut??=audio.createMediaStreamDestination()
  return trackOut.stream.getAudioTracks()[0].clone()
})
const more=$('#more'),tools=$('#tools')
function menu(show){
  tools.classList.toggle('open',show)
  more.setAttribute('aria-expanded',String(show))
}
more.onclick=()=>menu(!tools.classList.contains('open'))
document.addEventListener('click',e=>{
  if(!more.contains(e.target) && !$('#frame').contains(e.target))menu(false)
})
$('#hints').onclick=()=>{
  s.quiet=!s.quiet
  world.classList.toggle('quiet',s.quiet)
  $('#hints').setAttribute('aria-pressed',String(!s.quiet))
  setLabel($('#hints'),s.quiet?'Show gesture hints':'Hide gesture hints')
}
const layouts={fit:null,landscape:false,vertical:true}
function layoutKey(){
  const frame=$('#frame select').value
  return frame==='fit'?'fit':frame==='9:16'?'vertical':'landscape'
}
$('#frame select').onchange=()=>{menu(false);resize()}
$('#layout').onclick=()=>{
  layouts[layoutKey()]=!s.portrait
  resize()
}
function resize(){
  const previous=[s.w,s.h,s.portrait]
  fitStudio(s)
  movies.invalidate()
  const w=world.clientWidth,h=world.clientHeight
  const portrait=layouts[layoutKey()]??(w/h<=.8 || w<=680 && h>w)
  const wide=portrait && w/h>1.03
  const smallSide=!portrait && (w<680 && h>w || w/h<.78)
  document.documentElement.classList.toggle('stack',portrait)
  document.documentElement.classList.toggle('wide',wide)
  document.documentElement.classList.toggle('narrow',smallSide)
  setLabel($('#layout'),portrait?'Switch to side by side':'Switch to top and bottom')
  $('#layout').setAttribute('aria-pressed',String(portrait))
  const controls=localRect($('#styles')).top
  const top=portrait?h*.46:(h<530?h*.20:max(h*.18,90))
  const floor=wide?h*.939:min(controls-h*.042,h*(portrait?.882:smallSide?.62:.822))
  const clearance=portrait ? localRect($('#modes')).bottom : localRect($('#tools')).bottom
  const size=min(floor-top,w*(portrait?.85:.542),(floor-clearance-10)/1.14)
  const r=portrait?(wide?h*(s.live?.068:.087):min(h*.053,w*.134)):min(h*.092,w*(smallSide?.1:.064),132)
  const tx=w*(portrait?.5:.75),ty=floor-size*.5
  Object.assign(s,{w,h,portrait,wide,tx,ty,size,r,
    homeX:w*(wide&&!s.live?.33:portrait?.5:.25),
    homeY:h*(wide?(s.live?.16:.235):portrait?.14:smallSide?.295:.333)})
  spin.style.cssText='width:'+size*.88+'px;height:'+size*1.12+'px;left:'+(tx-.44*size)+'px;top:'+(ty-size*.62)+'px'
  view.resize(w,h,s.captureScale)
  if(previous[0]!==w || previous[1]!==h || previous[2]!==portrait){
    if(grab||rotation)cancel()
    if(s.phase==='flight' && flight){
      flight.x*=w/previous[0]
      flight.y*=h/previous[1]
    }
  }
  ui()
}
function setPhase(name){
  s.phase=name;entered=s.t
  world.classList.toggle('sending',name==='greeting' && !lowMotion)
  world.classList.toggle('holding',name==='held')
  world.classList.toggle('flying',name==='flight'||name==='land')
  ui()
}
function ui(){
  const {mode,portrait,phase,live}=s
  const to=portrait?'down':'right'
  const source=touch?'Drag':'Pinch'
  const copy={
    star:['Make a <em>wish</em>',source+' the star and toss it to grow a tree.','Pinch the star, then flick '+to+' and let go.','star'],
    lights:['Light it <em>up</em>',source+' the lights and toss them to the top.','Pinch a bulb, pull '+to+' and release the strand.','lights'],
    ornaments:['Tie a <em>bow</em>',touch?'Gather the bows and stars, then toss.':'Close your hand around the bows and stars.','Make a fist over the bows. Toss '+to+' and open your hand.','ornaments'],
    snow:['Let it <em>snow</em>',touch?'Tap for snow or use two fingers for a greeting.':'Blow for snow or clap around the snowball.','Hold the snowball. Blow for snow or clap for a greeting.','snowball']
  }[mode]
  $('h1').innerHTML=copy[0]
  $('#instruction').textContent=copy[1]
  $('#tip').textContent=phase==='held'?(mode==='snow'?'Bring it near your mouth and blow.':'Move '+to+' and open your hand to throw.'):phase==='land'?(mode==='star'?'Watch the tree rise.':'Drag the tree to turn it.'):copy[2]
  if(phase==='greeting')$('#tip').textContent='merry christmas!'
  $('#pointTip').textContent=landed.has('star')?'Point to switch tools · Hold a V or heart for a greeting.':'Point with one finger to switch tools or trees.'
  $('#alternative').textContent=mode==='snow'?'Click for snow or press C for a greeting':'or drag '+(mode==='star'?'the star':mode==='lights'?'the lights':'the bundle')+' with your mouse'
  for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  handle.setAttribute('aria-label',mode==='snow'?'Sprinkle snow':'Toss the '+copy[3])
  handle.disabled=phase!=='idle'
  $('#wish').inert=live || phase!=='idle'
  $('#livePanel').inert=!live
}
function changeMode(mode,manual=true){
  clap.clear()
  mouth=null;blowSince=0
  if(manual && s.mode==='star' && ['land','flight'].includes(s.phase)){
    message('Let the tree finish growing first.',1800)
    return
  }
  if(manual && s.phase==='land')landed.add(s.mode)
  if(mode==='star'){
    greetingAt=origin=sign=null
    signs.clear()
    landed.clear()
    s.frostAt=null
    magic.reset()
  }
  landed.delete(mode)
  s.mode=mode
  grab=rotation=null
  s.grow=landed.has('star')?1:0
  homeBounce=s.t
  handReady=!pinched
  setPhase('idle')
  if(manual){chime([880]);message('')}
}
for(const b of modes)b.onclick=()=>changeMode(b.dataset.mode)
setupPicker(style=>{
  if(s.style===style)return
  s.style=style
  angle=velocity=0
  if(landed.has('star'))magic.burst(s.tx,s.ty,48,1.6)
  chime([659,988])
})
$('#reset').onclick=()=>{
  landed.clear()
  s.frostAt=null
  changeMode('star',false)
  magic.reset()
  angle=velocity=0
  homeBounce=s.t
  message('')
  chime([880,659])
}
let mouth=null,blowSince=0
function onMouth(next){
  mouth=next
  if($('#take').open || !s.live || s.mode!=='snow' || !grab || pointer.active()){blowSince=0;return}
  const nearMouth=mouth && hypot(s.x-mouth.x,s.y-mouth.y)<max(3.65*s.r,2.9*mouth.eyes)
  $('#tip').textContent=nearMouth?'Round your lips and blow, or clap for a greeting.':'Clap around the ball or lift it to your lips and blow.'
  if(!nearMouth||!mouth.blowing||s.t-grab.at<.18){blowSince=0;return}
  if(!blowSince)blowSince=performance.now()
  if(performance.now()-blowSince>102)scatterSnow()
}
function writeGreeting(source){
  greetingAt=s.t
  origin=source?{x:source.x/s.w,y:source.y/s.h,kind:source.kind}:null
  magic.burst(source?.x??s.x,source?.y??s.y,source?26:65,source?.68:1.65)
  chime([784,988,1175,1568,1319,1568,2093],.28,.036)
}
function scatterSnow(greeting=false){
  grab=null
  blowSince=0
  clap.clear()
  if(greeting)writeGreeting(null)
  s.frostAt??=s.t
  magic.releaseSnow(s)
  if(!greeting)chime([1568,2093,1976,2349],.13,.025)
  setPhase('scatter')
  $('#tip').textContent=greeting?'Merry Christmas!':'The snow will settle on the branches.'
  $('#handStatus').textContent='Snowfall'
}
function near(x,y,padding=1){
  return hypot((x-s.x)/(s.mode==='star'||s.mode==='snow'?1.13:1.85),y-s.y)<s.r*padding
}
function pickup(x,y,id){
  if(s.phase!=='idle'||grab||rotation)return
  if(!landed.has('star') && s.mode!=='star'){
    changeMode('star',false)
    message('Toss the star first to grow your tree.',2300)
    return
  }
  grab={id,x,y,at:s.t,sx:s.x,sy:s.y,vx:0,vy:0,lx:x,ly:y,last:performance.now()}
  setPhase('held')
  chime([784,1175],.048)
}
function move(x,y,interval){
  if(!grab)return
  const g=grab, now=performance.now(),elapsed=interval||max(12,now-g.last)
  const handMove=g.id==='hand'
  const dx=x-g.x,dy=y-g.y
  g.vx=lerp(g.vx,1000*(x-g.lx)/elapsed,.68)
  g.vy=lerp(g.vy,1000*(y-g.ly)/elapsed,.68)
  g.last=now;g.lx=x;g.ly=y
  // A hand only has half the frame to move in. Give the toss extra reach
  // after crossing the centre of the camera pane.
  let mx=handMove?x:g.sx+dx,my=handMove?y:g.sy+dy
  if(handMove && s.mode!=='snow'){
    if(s.portrait)my+=max(0,dy-s.r*.68)*1.15
    else mx+=max(0,dx-s.r*.45)*1.55
  }
  if(g.target){g.target.x=mx;g.target.y=my}
  else {s.x=clamp(mx,4,s.w-4);s.y=clamp(my,4,s.h-4)}
}
function release(auto=false){
  if(!grab)return
  const {vx,vy,lx,ly,x,y,id,last}=grab
  const h=id==='hand'
  const diff=s.portrait?ly-y:lx-x
  const flick=h?grab.flickUntil>performance.now():performance.now()-last<170 && (s.portrait?vy:vx)>max(220,s.r*4)
  const onTree=s.portrait?s.y>s.h*.415:s.x>s.w*.5
  const tap=!h && hypot(lx-x,ly-y)<9
  grab=null
  if(s.mode==='snow'){
    scatterSnow();return
  }
  if(!auto&&!tap&&!onTree&&!flick&&diff<(h?(s.portrait?.34:.48):1.45)*s.r){setPhase('idle');return}
  flight={x:s.x,y:s.y,vx:clamp(vx,-1500,1500),vy:clamp(vy,-1500,1500)}
  setPhase('flight')
  chime([988,1319,1568],.08,.036)
}
function cancel(){
  rotation=grab=null
  if(s.phase==='held')setPhase('idle')
}
stage.onpointerdown=e=>{
  if(s.mode==='snow' && grab && grab.id!==e.pointerId && e.pointerType==='touch'){
    scatterSnow(true)
    return
  }
  if(e.button!==0||grab||rotation)return
  const {x,y}=localPoint(e)
  if(s.phase==='idle' && (near(x,y,1.25)||e.target===handle)){
    pickup(x,y,e.pointerId)
  }else if(s.planted && (s.portrait?y>s.h*.43:x>s.w*.5)){
    rotation={x,at:performance.now(),id:e.pointerId}
    velocity=0
  }else return
  stage.setPointerCapture(e.pointerId)
  e.preventDefault()
}
stage.onpointermove=e=>{
  const {x,y}=localPoint(e)
  if(grab?.id===e.pointerId)move(x,y)
  if(rotation?.id===e.pointerId){
    const time=performance.now(),delta=(x-rotation.x)*4.8/s.size
    angle+=delta
    velocity=clamp(lerp(velocity,delta*1000/max(12,time-rotation.at),.48),-6,6)
    rotation.x=x;rotation.at=time
  }
}
stage.onpointerup=e=>{
  if(grab?.id===e.pointerId)release()
  if(rotation?.id===e.pointerId){
    if(performance.now()-rotation.at>90)velocity=0
    rotation=null
  }
}
stage.onpointercancel=cancel
handle.onclick=e=>{
  if(e.detail===0 && s.phase==='idle'){pickup(s.x,s.y,'keyboard');release(true)}
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return
  if($('#take').open)return
  if(e.code==='KeyC' && !e.repeat && s.mode==='snow' && s.planted && ['idle','held'].includes(s.phase)){
    scatterSnow(true)
    return
  }
  if(e.key==='Escape'){cancel();menu(false)}
  if(['ArrowRight','ArrowLeft'].includes(e.key))velocity=e.key==='ArrowRight'?2.45:-2.45
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();handle.click()}
})
window.addEventListener('blur',cancel)

function onHand(hands,stamp=performance.now()){
  if($('#take').open)return
  const ball=s.mode==='snow'
  const eligible=landed.has('star') && !rotation && (!grab||grab.id==='hand') &&
    !['flight','land'].includes(s.phase)
  const previousSign=sign
  sign=signs.update(eligible?hands:[],s,performance.now())
  if(sign){
    pointer.clear()
    clap.clear()
    if(grab?.id==='hand')cancel()
    blowSince=slipAt=0
    pinched=false
    handReady=true
    hand=null
    lastHand=performance.now()
    if(!previousSign || previousSign.kind!==sign.kind){
      $('#handStatus').textContent=sign.kind==='v'?'V sign':'Heart'
      $('#tip').textContent=sign.locked?'merry christmas!':'Hold that pose…'
    }
    if(sign.fire && (greetingAt===null || s.t-greetingAt>5)){
      writeGreeting(sign)
      setPhase('greeting')
    }
    return
  }
  if(previousSign){
    $('#handStatus').textContent='Show your hand'
    ui()
  }
  if(clap.update(hands,s,performance.now())){
    pointer.clear()
    scatterSnow(true)
    return
  }
  if(!hands.length){
    if(grab?.id==='hand' && !ball && grab.flickUntil>performance.now()){
      release(true)
      hand=null
      pinched=false
      handReady=true
    }
    return
  }
  const next=selectHand(hands,s,hand,grab?.id==='hand')
  const interval=clamp(stamp-(hand?.stamp??stamp-33),10,140)
  lastHand=performance.now()
  if(grab?.id==='hand' && ball && next.pointing && hands.length===1)cancel()
  if(!grab && !ball && closedHand(next,s.mode,false) && near(next.x,next.y,1.75))pointer.clear()
  if(!grab && pointer.update(next,s)){
    hand={...next,stamp}
    pinched=false
    $('#handStatus').textContent='Pointing'
    $('#tip').textContent='Hold the cursor over an option until the ring fills.'
    return
  }
  if($('#handStatus').textContent==='Pointing')ui()
  let {x,y}=ball && !next.fist && next.pinch>.4?next.palm:next
  const strength=!hand?1:1-Math.exp(-interval/(13+54*Math.exp(-hypot(hand.x-x,hand.y-y)*4/s.r)))
  const prev=hand||next
  x=lerp(prev.x,x,strength)
  y=lerp(prev.y,y,strength)
  hand={...next,x,y,stamp}
  const holding=grab?.id==='hand'
  const closed=closedHand(next,s.mode,holding)
  if(!closed)handReady=true
  if(ball && (holding||s.phase==='idle')){
    if(!holding && !pointer.active() && near(x,y,1.8)){
      pickup(x,y,'hand')
      if(grab)grab.target={x:s.x,y:s.y}
    }
    if(grab?.id==='hand'){
      move(x,y,interval)
      $('#handStatus').textContent='Holding snowball'
      if(hands.length===1 && (s.portrait?grab.vy:grab.vx)>max(650,s.r*11) && (s.portrait?y-grab.y:x-grab.x)>s.r*1.4)scatterSnow()
    }else $('#handStatus').textContent='Hand detected'
    return
  }
  if(holding){
    const sample=gripSample(grab,s,next,hands,stamp)
    if(sample)move(sample.x,sample.y,sample.dt)
    if(closed)slipAt=0
    else if(!slipAt)slipAt=lastHand
    const directed=grab.flickUntil>lastHand
    if((!closed && (directed || lastHand-slipAt>82)) ||
       (directed && s.portrait && grab.ly-grab.y>1.3*s.r && grab.vy>6*s.r)){
      release()
      slipAt=0
    }
  }else if(s.phase==='idle'){
    if(handReady && closed && near(next.x,next.y,s.portrait?1.78:1.64)){
      pickup(next.x,next.y,'hand')
      if(grab)startGrip(grab,s,next,hands,stamp)
      handReady=false
      slipAt=0
    }
  }
  pinched=closed
  $('#handStatus').textContent=grab?.id==='hand'?'Holding':next.fist?'Fist detected':'Hand detected'
}
function drawHand(ctx){
  if(!hand||!s.live)return
  if(performance.now()-lastHand>(s.mode==='snow'?630:300)){
    if(grab?.id==='hand'){
      if(s.mode==='snow')cancel()
      else release()
    }
    hand=null
    pointer.clear()
    ui()
    pinched=false
    handReady=true
    $('#handStatus').textContent='Show your hand'
    return
  }
  if(pointer.active())return
  if(s.quiet)return
  const {x,y,xy}=hand
  ctx.save()
  ctx.beginPath()
  ctx.rect(0,0,s.w*(s.portrait?1:.5),s.h*(s.portrait?.42:1));ctx.clip()
  const active=pinched||near(x,y,1.65)
  ctx.strokeStyle=active?'#ffe3a1':'#fff9eaad'
  ctx.lineWidth=2
  ctx.shadowColor='#091d46';ctx.shadowBlur=5
  if(s.mode==='snow'&&grab?.id==='hand'){
    if(mouth && blowSince){
      ctx.strokeStyle='#d4f7ff'
      ctx.beginPath()
      ctx.arc(x,y,s.r*.74,-PI/2,-PI/2+PI*2*clamp((performance.now()-blowSince)/110));ctx.stroke()
    }
    ctx.restore()
    return
  }
  if(!hand.fist){
    for(const index of [4,8]){
      ctx.beginPath();ctx.arc(xy[index].x,xy[index].y,6,0,2*PI);ctx.stroke()
    }
    ctx.setLineDash([3,6]);ctx.beginPath()
    ctx.moveTo(xy[4].x,xy[4].y);ctx.lineTo(xy[8].x,xy[8].y);ctx.stroke()
    ctx.setLineDash([])
  }
  ctx.beginPath();ctx.arc(x,y,pinched?14:9,0,2*PI);ctx.stroke()
  ctx.fillStyle=active?'#ffe8a6':'#fff'
  ctx.beginPath();ctx.arc(x,y,3,0,2*PI);ctx.fill()
  ctx.restore()
}
const camera=cameraControl({
  onStatus:message,onHand,onMouth,needsMouth:()=>s.mode==='snow',
  onStop:()=>{
    clap.clear()
    signs.clear()
    sign=null
    if(grab?.id==='hand')cancel()
    pointer.clear()
    mouth=hand=null;s.live=pinched=false;handReady=true
    world.classList.remove('live')
    $('#enable').disabled=false
    $('#enable span').textContent='Enable camera'
    resize()
  }
})
$('#disable').onclick=camera.stop
$('#enable').onclick=async()=>{
  $('#enable').disabled=true
  $('#enable span').textContent='Starting camera…'
  message('')
  if(await camera.start()){
    world.classList.add('live')
    $('#handStatus').textContent='Show your hand'
    s.live=true
    resize()
  }
  $('#enable').disabled=false
  $('#enable span').textContent='Enable camera'
  ui()
}

function animateState(){
  const {t,phase,mode,r,tx,ty,size,homeX,homeY}=s
  const age=t-entered
  const targetY=ty+size*(mode==='star'?.45:mode==='lights'?-.5:0)
  const duration=mode==='star'?4.05:mode==='lights'?3.6:2.6
  if(!rotation){
    angle+=velocity*s.dt
    velocity*=Math.exp(-3.4*s.dt)
  }
  s.yaw=angle+(lowMotion?0:.157*sin(t*.45))
  if(phase==='idle'){
    s.progress=0
    s.x=homeX
    s.y=homeY+(lowMotion?0:r*.062*sin(1.7*t))
    s.grow=landed.has('star')?1:0
  }else if(phase==='greeting'){
    if(age>.84)world.classList.remove('sending')
    if(age>6.6 && !sign){
      homeBounce=t
      s.x=homeX;s.y=homeY
      setPhase('idle')
    }
  }else if(phase==='scatter'){
    s.progress=clamp(age/1.84)
    // Leave the camera clear for the closing shot while the ink settles.
    const finale=greetingAt===entered && (s.live||s.recording)
    if(age>=(finale?6.75:1.84))changeMode('snow',false)
  }else if(phase==='held'){
    followGrip(grab,s)
    s.progress=clamp(age/.45)
    if(mode==='star')s.grow=0
  }else if(phase==='flight'){
    const p=s.progress=clamp(age/(lowMotion?.36:mode==='star'?1.04:.78))
    const a=1-(1-p)**1.45
    if(mode==='star')s.grow=max(0,s.grow-s.dt*3.8)
    const arc=min(s.h*.18,hypot(tx-flight.x,targetY-flight.y)*.28)
    const xPush=s.portrait?clamp(flight.vx*.065,-r,r)+.35*r:flight.vx*.035
    s.x=lerp(flight.x,tx,mode==='star'?1-(1-p)**2.85:a)+xPush*sin(PI*p)
    if(s.portrait){
      const momentum=clamp(flight.vy*.6/max(1,targetY-flight.y),.63,1.6)
      const down=mode==='star'?p+(momentum-1)*p*(1-p):a
      s.y=lerp(flight.y,targetY,down)
    }else s.y=max(18,lerp(flight.y,targetY,mode==='star'?p*p:a)-arc*sin(PI*p)+flight.vy*.035*sin(PI*p))
    if(p>=1){
      setPhase('land')
      s.progress=0
      if(mode==='star'){s.grow=0;s.y=targetY}
      magic.burst(s.x,s.y,51)
      chime(bellPattern[mode],mode==='lights'?.4:mode==='star'?.58:.19,.052)
    }
  }else if(phase==='land'){
    s.x=tx;s.y=targetY
    s.progress=clamp(age/(lowMotion?.9:duration))
    if(mode==='star'){
      // The topper touches the snow, then leads a rotating, top-first reveal.
      const rise=clamp((s.progress-.05)/.95)
      s.grow=ease(rise)
      s.y=targetY-size*s.grow
      if(!lowMotion)s.yaw+=PI*2*ease(rise)
      if(s.progress<.115)s.y-=size*.042*sin(PI*s.progress/.115)
      if(rise>.05 && rise<.91)magic.burst(tx+(Math.random()-.5)*size*s.grow*.69,ty+size*.49,2,.64)
    }
    if(s.progress>=1){
      landed.add(mode)
      const next=['star','lights','ornaments'].find(key=>!landed.has(key))
      changeMode(next||'snow',false)
      s.x=homeX;s.y=homeY
    }
  }
  s.planted=landed.has('star')||(s.phase==='land'&&s.mode==='star')
  const hit=s.mode==='star'||s.mode==='snow'?2.2:3.58
  handle.style.cssText='width:'+r*hit+'px;height:'+r*2.25+'px;left:'+s.x+'px;top:'+s.y+'px'
}
function draw(){
  const {front}=view
  const {t,r,x,y,size,tx,ty,mode,phase,progress:p}=s
  view.clear()
  const intro=lowMotion?1:clamp((t-homeBounce)/.45)
  const settled=phase==='idle'
  const homeR=r*(1-.38*(1-intro)**3+.09*sin(PI*intro))
  const tipR=size*.080
  const starR=phase==='flight'?lerp(r*.86,tipR,p):settled?homeR:r*.86
  magic.background(s)
  view.tree(s,{
    ornaments:landed.has('ornaments')?1:mode==='ornaments' && phase==='land'?clamp((p-.1)*1.26):0,
    snow:s.frostAt===null?0:clamp((t-s.frostAt-1.1)/1.42)
  })
  const hideProp=phase==='greeting'||(sign && phase==='idle')
  magic.pickup(hideProp?{...s,phase:'greeting'}:s,starR)
  if(s.planted){
    const pop=mode==='star'&&phase==='land'?.25*sin(p*PI*4)*Math.exp(-5*p):0
    view.star(s.style,tx,mode==='star'&&phase==='land'?y:ty-.55*size,tipR*(1+pop),.035*sin(t),.32*sin(t*1.7),t)
  }else if(mode==='star'){
    const tilt=phase==='flight'?PI*2*ease(p):.11*sin(1.19*t)+.077
    const spin=phase==='flight'?PI*2*p:.39*sin(1.16*t)+.13
    view.star(s.style,x,y,starR,tilt,spin,t)
  }
  for(const [key,drawItem] of [['lights',drawLights],['ornaments',drawOrnaments]]){
    if(landed.has(key)){
      front.save()
      front.beginPath();front.rect(0,0,s.w,ty+size*.5);front.clip()
      front.globalAlpha=clamp(s.grow*4)
      if(front.globalAlpha>0)drawItem(front,{...s,ty:ty+(1-s.grow)*size,phase:'done',progress:1,x:tx,y:ty+(1-s.grow)*size-(key==='lights'?.5*size:0)})
      front.restore()
    }
    if(mode===key && !hideProp){
      front.save()
      if(settled)front.globalAlpha=clamp(intro*2)
      drawItem(front,s)
      front.restore()
    }
  }
  if(mode==='snow' && !hideProp){
    const scale=settled?ease(intro):phase==='scatter'?.72*clamp(1-p*5):.72
    if(scale>0)view.snowball(s,scale,lowMotion)
  }
  magic.snow(s)
  if(sign && !sign.locked)drawSign(front,s,sign)
  if(greetingAt!==null)drawGreeting(front,s,t-greetingAt,lowMotion,origin)
  view.finish()
  movies.paint(clock)
  drawHand(front)
}
function loop(time){
  s.dt=clock?clamp((time-clock)/1000,0,.08):.016
  s.t+=s.dt;clock=time
  animateState()
  draw()
  requestAnimationFrame(loop)
}
window.addEventListener('resize',resize)
document.fonts.ready.then(resize)
resize()
homeBounce=-1
requestAnimationFrame(loop)

// Generate a keepsake from only the night sky and the illustration layers.
// The camera is a separate DOM video and is never drawn into this picture.
$('#save').onclick=async()=>{
  if(!s.planted){message('Toss the star to grow your tree before saving.');return}
  await background.decode()
  const {w,h,portrait,wide,tx,ty,size}=s
  const width=min(w*(portrait?1:.5),size*1.39)
  const height=min(h*(portrait?.58:1),size*1.52)
  const left=tx-width*.5
  const top=clamp(ty-.58*height,portrait?h*.42:0,h-height)
  const out=document.createElement('canvas')
  out.height=1600
  out.width=Math.round(width/height*out.height)
  const pen=out.getContext('2d')
  const zoom=out.height/height
  pen.setTransform(zoom,0,0,zoom,-left*zoom,-top*zoom)
  const skyWidth=portrait&&!wide||document.documentElement.classList.contains('narrow')?h*background.width/background.height:w
  pen.drawImage(background,(w-skyWidth)*.64,0,skyWidth,h)
  pen.fillStyle='#04112e33';pen.fillRect(0,0,w,h)
  view.finish()
  for(const layer of document.querySelectorAll('main>canvas')){
    if(!layer.hidden)pen.drawImage(layer,0,0,w,h)
  }
  out.toBlob(blob=>{
    if(!blob){message('Unable to create the picture.');return}
    const file=document.createElement('a')
    file.href=URL.createObjectURL(blob)
    file.download='Starfall-'+s.style+'.png'
    file.click()
    setTimeout(()=>URL.revokeObjectURL(file.href),60000)
  },'image/png')
}
