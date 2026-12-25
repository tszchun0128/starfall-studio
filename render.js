import * as T from './vendor/three.js'
import {goldStar, flatStar} from './art/star.js'
import {createBall,ballPose} from './art/snowball.js'
import {createTree as classic} from './art/noel.js'
import {createTree as clay,clayDecorations,claySnowball} from './art/clay.js'
import {createTree as ascii,drawAsciiBall} from './art/ascii.js'
import {createTree as watercolor,drawWatercolorBall} from './art/watercolor.js'
import {createTree as pixel,drawPixelBall} from './art/pixel.js'

const paintedBalls={pixel:drawPixelBall,ascii:drawAsciiBall,watercolor:drawWatercolorBall}
const styles = [
  ['noel','Classic',classic,'#113452'],
  ['clay','Clay',clay,'#7781ad'],
  ['pixel','Pixel',pixel,'#224e97'],
  ['ascii','ASCII',ascii,'#073336'],
  ['watercolor','Watercolor',watercolor,'#e6efe0']
]
const imageUrl = name => window.packed?.[name] || './assets/'+name+'.webp'
export function setupPicker(onSelect) {
  const nav=document.querySelector('#styles')
  for(const [key,label,,color] of styles){
    const button=document.createElement('button')
    button.className='style'
    button.dataset.style=key
    button.setAttribute('aria-pressed',String(key==='noel'))
    button.innerHTML='<span class="disc"><img draggable="false" alt=""></span>'+label
    button.querySelector('.disc').style.background=color
    button.querySelector('img').src=imageUrl(key)
    button.onclick=()=>{
      for (let b of nav.children) b.setAttribute('aria-pressed',String(b===button))
      onSelect(key)
    }
    nav.appendChild(button)
  }
}

export function createRenderer(){
  const canvas=document.querySelector('#gl')
  const ctx=document.querySelector('#tree').getContext('2d')
  const front=document.querySelector('#effects').getContext('2d')
  const sky=document.querySelector('#night').getContext('2d')
  const scenes={}, fallback={}, snowballs={}
  let gl=null,scene,foreground,cam,jewel,ground,decor,ball
  if(canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true})){
    gl=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
    gl.setClearColor(0,0)
    scene=new T.Scene()
    cam=new T.OrthographicCamera()
    jewel=goldStar()
    jewel.renderOrder=10
    foreground=new T.Scene()
    foreground.add(jewel)
    gl.autoClear=false
  }
  function loadFallback(){
    if(fallback.star)return
    fallback.ball=new Image()
    fallback.ball.src=imageUrl('snowball')
    const keys=['star','bow','lamp0','lamp1','lamp2','lamp3','snowball']
    for(const key of keys){
      fallback[key]=new Image()
      fallback[key].src=imageUrl('clay-'+key)
    }
    for(const name of ['noel','clay'])for(const layer of ['00','01','10','11']){
      const key=name+'-'+layer
      fallback[key]=new Image()
      fallback[key].src=imageUrl(key)
    }
  }
  if(!gl)loadFallback()
  let lost=false
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;loadFallback()})
  canvas.addEventListener('webglcontextrestored',()=>{lost=false})
  const hasGL=()=>gl && !lost
  let w,h
  function resize(width,height,captureScale){
    w=width;h=height
    const dpr=captureScale || Math.min(2,window.devicePixelRatio||1,Math.max(1,Math.sqrt(4800000/w/h)))
    for(const c of [sky,ctx,front]){
      c.canvas.width=Math.round(w*dpr);c.canvas.height=Math.round(h*dpr)
      c.setTransform(dpr,0,0,dpr,0,0)
    }
    if(gl){
      gl.setPixelRatio(captureScale || Math.min(dpr,1.65))
      gl.setSize(w,h,false)
      cam.left=0;cam.right=w;cam.top=h;cam.bottom=0
      cam.near=1;cam.far=8*h
      cam.position.z=4*h
      cam.updateProjectionMatrix()
    }
  }
  function clear(){
    for(const c of [sky,ctx,front])if(!c.canvas.hidden)c.clearRect(0,0,w,h)
    if(gl) jewel.visible=false
    if(ball)ball.visible=false
  }
  function tree(state,layers){
    let {t,grow,yaw,tx,ty,size,style}=state
    const gpu=!!hasGL() && (style==='noel'||style==='clay')
    if(canvas.hidden===gpu)canvas.hidden=!gpu
    const painted=!gpu && grow>0
    if(ctx.canvas.hidden===painted){
      ctx.canvas.hidden=!painted
      if(painted)ctx.clearRect(0,0,w,h)
    }
    if(decor)decor.group.visible=false
    state.clay=null
    state.claySprites=style==='clay' && !hasGL()?fallback:null
    if(style==='clay' && hasGL()){
      if(!decor){decor=clayDecorations();scene.add(decor.group)}
      decor.group.visible=true
      decor.start(h,t)
      state.clay=decor
    }
    if(!scenes[style]){
      const factory=styles.find(s=>s[0]===style)[2]
      scenes[style]=!gl && (style==='noel'||style==='clay')?{}:factory()
      if(gl && scenes[style].group) scene.add(scenes[style].group)
    }
    for(const s of Object.values(scenes)) if(s.group) s.group.visible=false
    ground=grow>0&&grow<1?ty+.5*size:h
    ty+=(1-grow)*size
    if(!grow) return
    const art=scenes[style]
    if(art.group && hasGL()){
      art.group.visible=true
      art.group.position.set(tx,h-ty,0)
      art.group.scale.setScalar(size)
      art.update(t,grow,yaw,layers)
    }else{
      ctx.save()
      ctx.beginPath();ctx.rect(0,0,w,ground+1);ctx.clip()
      ctx.translate(tx,ty)
      ctx.scale(size,size)
      if(art.draw) art.draw(ctx,t,grow,yaw,size,layers)
      else {
        ctx.scale(.87+.13*grow,1)
        ctx.transform(1-.1*Math.sin(yaw)**2,0,.065*Math.sin(yaw),1,0,0)
        const key=style+'-'+Number(layers.ornaments>.48)+Number(layers.snow>.48)
        if(fallback[key].naturalWidth)ctx.drawImage(fallback[key],-.55,-.55,1.1,1.1)
      }
      ctx.restore()
    }
  }
  function star(style,x,y,r,tilt,spin,t){
    if(hasGL() && style==='clay'){decor.topper(x,y,r,tilt,spin)}
    else if(style==='clay' && fallback.star?.naturalWidth){
      front.save()
      front.translate(x,y)
      front.rotate(tilt)
      front.drawImage(fallback.star,-1.3*r,-1.3*r,2.6*r,2.6*r)
      front.restore()
    }
    else if(hasGL() && style==='noel'){
      jewel.visible=true
      jewel.scale.setScalar(r)
      jewel.position.set(x,h-y,h)
      jewel.rotation.set(.12*Math.cos(.85*t),spin,-tilt)
    } else flatStar(front,style,x,y,r,tilt,t)
  }
  function snowball(s,scale,still){
    const pose=ballPose(s,still)
    const r=s.r*scale, paint=paintedBalls[s.style]
    if(paint){
      front.save()
      front.translate(s.x,s.y)
      paint(front,r,pose)
      front.restore()
      return
    }
    if(hasGL()){
      if(!snowballs[s.style]){
        snowballs[s.style]=s.style==='clay'?claySnowball():createBall()
        foreground.add(snowballs[s.style])
      }
      ball=snowballs[s.style]
      ball.visible=true
      ball.position.set(s.x,h-s.y,h+r*2)
      ball.rotation.set(pose.pitch,pose.yaw,pose.roll)
      ball.scale.setScalar(r/1.08)
    }else{
      const sprite=s.style==='clay'?fallback.snowball:fallback.ball
      if(!sprite?.naturalWidth)return
      front.save()
      front.translate(s.x,s.y)
      front.rotate(-pose.roll+.08)
      front.drawImage(sprite,-r,-r,r*2,r*2)
      front.restore()
    }
  }
  return {sky,front,tree,star,snowball,clear,resize,finish(){
    if(!hasGL() || canvas.hidden)return
    gl.clear()
    // Reveal successively lower boughs above the surface of the snow.
    gl.setScissor(0,Math.max(0,h-ground-1),w,ground+1)
    gl.setScissorTest(true)
    gl.render(scene,cam)
    gl.setScissorTest(false)
    if(jewel.visible||ball?.visible){gl.clearDepth();gl.render(foreground,cam)}
  }}
}
