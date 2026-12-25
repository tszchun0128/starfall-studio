import {starPath} from './art/star.js'
const {PI,cos,sin,random}=Math
const tau=PI*2
const rand=(lo,hi)=>lo+(hi-lo)*random()
const clamp=v=>Math.max(0,Math.min(1,v))
const snowGlow={noel:'#75d8ff',clay:'#92f1e1',pixel:'#74aaff',ascii:'#34ffc1',watercolor:'#b4ebeb'}
function dot(ctx,x,y,r,color){
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.arc(x,y,r,0,tau)
  ctx.fill()
}
function glow(ctx,x,y,r,c,opacity=1){
  ctx.save()
  ctx.globalAlpha*=opacity
  const g=ctx.createRadialGradient(x,y,0,x,y,r)
  for(const [p,v] of [[0,'ff'],[.31,'82'],[.64,'28'],[1,'00']])g.addColorStop(p,c+v)
  ctx.fillStyle=g
  ctx.fillRect(x-r,y-r,r*2,r*2)
  ctx.restore()
}
function glint(ctx,x,y,r,color,rotation=0){
  if(r<.1)return
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(rotation)
  ctx.scale(r*.77,r)
  ctx.fillStyle=color
  ctx.beginPath()
  ctx.moveTo(0,-1)
  for(let i=0;i<4;i++){
    ctx.quadraticCurveTo(.089,-.089,1,0)
    ctx.rotate(PI/2)
  }
  ctx.fill()
  ctx.restore()
}

function arrow(ctx,s){
  const {x,y,r,w,h,portrait}=s
  if(portrait||w/2-x<r*2.85)return
  ctx.save()
  const start=x+r*1.38, end=w*.48
  ctx.translate(start,y-r*.12)
  ctx.scale((end-start)/230,Math.min(1,r/60))
  ctx.lineWidth=1.55
  ctx.strokeStyle='#ffe09cba'
  ctx.lineCap='round'
  ctx.setLineDash([5,7])
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.bezierCurveTo(67,29,133,-9,110,-39)
  ctx.bezierCurveTo(87,-67,63,9,151,-25)
  ctx.quadraticCurveTo(186,-38,227,-78)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.moveTo(210,-75)
  ctx.quadraticCurveTo(223,-78,229,-82)
  ctx.lineTo(225,-63)
  ctx.stroke()
  ctx.restore()
}

const ledges={
  clay:[[-.33,.115],[-.112,.18],[.071,.25],[.247,.339]],
  pixel:[[-.34,.101],[-.15,.19],[.04,.278],[.27,.36]],
  ascii:[[-.384,.106],[-.214,.164],[-.054,.228],[.144,.291],[.35,.35]],
  noel:[[-.396,.06],[-.287,.103],[-.18,.15],[-.083,.185],[.013,.22],[.103,.253],[.186,.3],[.271,.323],[.352,.372]],
  watercolor:[[-.31,.085],[-.22,.135],[-.10,.162],[.022,.2],[.12,.22],[.22,.27],[.31,.315],[.41,.35]]
}
export function atmosphere(sky,front,lowMotion){
  const sparkles=Array.from({length:78},(_,i)=>({angle:random()*tau,dist:rand(.91,2.04),speed:rand(.26,.7),offset:random()*8,size:i<10?rand(4,11):rand(.7,2.25)}))
  const crystals=Array.from({length:240},(_,i)=>({x:random(),y:random(),size:rand(.55,1.95),v:rand(8,42),p:rand(0,tau),shine:i<18}))
  const dust=Array.from({length:145},()=>({a:random()*tau,v:random()**.67,offset:random(),p:random()*7}))
  let flakes=[],sparks=[]
  function releaseSnow(s){
    const {x,y,r,t,yaw}=s
    for(let i=0;i<270;i++){
      const a=rand(-1.48,1.48),dir=random()*tau,rad=Math.sqrt(random())*r*.64
      const x0=x+cos(dir)*rad,y0=y+sin(dir)*rad
      flakes.push({i:random(),p:random(),amp:rand(.0026,.0078),a:a-yaw,t:t+rand(0,.32),
        x0,y0,drift:rand(-.1,.12),duration:rand(1.22,2.65),extra:rand(-.012,.011),
        travel:i%5===0?rand(-.5,.5):null})
    }
    if(flakes.length>880)flakes.splice(0,flakes.length-880)
  }
  function burst(x,y,n=40,amp=1){
    for(let i=0;i<n;i++){
      const speed=rand(20,170)*amp,a=rand(0,tau)
      sparks.push({x,y,vx:cos(a)*speed,vy:sin(a)*speed-30,life:1,total:rand(.38,.98),size:i%6?rand(1,3.2):rand(4,11)})
    }
  }
  function background(s) {
    const {t,w,h,size,tx,ty,yaw,portrait,live,grow,style}=s
    const now=lowMotion?0:t
    sky.save()
    for(let c of crystals){
      const x=(c.x*w+18*sin(now*.74+c.p)+now*7+w)%w,y=(c.y*h+c.v*now)%h
      if(live && (portrait?y<h*.42:x<w/2))continue
      const alpha=.45+.29*cos(c.p+now*1.5)
      sky.globalAlpha=alpha
      if(c.shine){
        glint(sky,c.x*w,c.y*h,c.size*4,'#ffffff',.13)
      }else dot(sky,x,y,c.size,'#f1f7ff')
    }
    sky.globalAlpha=1
    if(!grow){sky.restore();return}
    const base=ty+size*.5
    sky.save()
    sky.translate(tx,base)
    sky.scale(1,.18)
    glow(sky,0,0,size*.54,'#9dc6ff',.58)
    glow(sky,0,-size*.07,size*.44,'#081e45',grow*.86)
    glow(sky,0,0,size*.18,'#010a20',grow*.95)
    sky.restore()
    if(style==='watercolor')glow(sky,tx,ty,.66*size,'#9cdafb',.29)
    if(style==='ascii')glow(sky,tx,ty,.75*size,'#000921',.96)
    if(style==='pixel')glow(sky,tx,ty,.6*size,'#083180',.48)
    // A short spray at ground level follows the unfurling branches.
    if(grow<1 && s.phase==='land' && s.mode==='star'){
      for(const d of dust){
        const phase=(d.v+now*(.6+d.offset*.55))%1
        const spread=(.045+.35*grow)*size
        sky.globalAlpha=(1-phase)*.72*clamp((1-grow)*8)
        dot(sky,tx+cos(d.a)*spread*(.65+phase*.51),base-size*.125*phase,
          .6+d.offset*1.3,'#ffe496')
      }
    }
    sky.restore()
  }
  function pickup(s,starR){
    const {mode,style,x,y,r,phase,t,tx,ty,size,planted,portrait,live}=s
    const now=lowMotion?0:t
    const isStar=mode==='star'
    if(phase==='idle'||phase==='held'||phase==='flight'){
      const rad=isStar?starR:r
      const c=isStar||mode==='snow'?sky:front
      c.save()
      if(isStar){
        c.globalCompositeOperation='lighter'
        glow(c,x,y,rad*2.6,'#ff9425',.58)
        glow(c,x,y,rad*1.55,'#ffcc41',.67)
        c.globalCompositeOperation='source-over'
      }else if(phase==='idle'){
        glow(c,x,y,rad*2.6,mode==='snow'?snowGlow[style]:'#ff9930',.25)
      }
      if(phase==='idle'){
        for(let p of sparkles){
          const angle=p.angle+.31*sin(now*p.speed+p.offset)
          const sparkX=x+cos(angle)*rad*p.dist*(isStar?1.11:1.32)
          const sparkY=y+sin(angle)*rad*p.dist*.85
          const flash=.52+.46*cos(3*p.speed*now+p.offset)
          c.globalAlpha=flash
          if(mode==='snow' && style==='pixel'){
            const d=Math.ceil(p.size*.32)
            c.fillStyle=p.size>4?'#fff6a7':'#bfe6ff'
            c.fillRect(sparkX-d,sparkY-d,2*d,2*d)
            if(p.size>4){
              c.fillRect(sparkX-d/2,sparkY-2*d,d,4*d)
              c.fillRect(sparkX-2*d,sparkY-d/2,4*d,d)
            }
          }else if(mode==='snow' && style==='ascii' && p.size>4){
            c.font='bold '+Math.round(2*p.size)+'px monospace'
            c.fillStyle='#abffda'
            c.fillText(p.offset<4?'+':'*',sparkX,sparkY)
          }else if(mode==='snow' && style==='watercolor'){
            dot(c,sparkX,sparkY,Math.min(2.7,p.size),p.size>4?'#ffd882':'#e5fffb')
          }else if(mode==='snow' && style==='clay' && p.size>4){
            dot(c,sparkX,sparkY,p.size*.47,p.offset<4?'#ffbdd0':'#97ffe6')
          }else if(p.size>4)glint(c,sparkX,sparkY,p.size*(.57+flash*.5),mode==='snow'?'#e6fbff':'#ffeb91',p.offset*.055)
          else dot(c,sparkX,sparkY,p.size,mode==='snow'?'#ebffff':'#ffe496')
        }
        c.globalAlpha=1
        if(!s.quiet && !s.recording)arrow(c,s)
      }
      c.restore()
      if(!lowMotion && mode!=='snow' && (phase==='held'||phase==='flight'))burst(x+rand(-5,5),y+rand(-4,4),3,.34)
    }
    if(!planted && isStar && phase==='held' && !s.quiet && !s.recording){
      const active=phase==='held', yy=ty+(.45-s.grow)*size
      const rad=size*(active?.094:.072)
      sky.save()
      sky.globalAlpha=active?.9:.56+sin(now*2)*.13
      glow(sky,tx,yy,rad*1.65,'#ffb53e',active?.78:.39)
      sky.lineJoin='round'
      sky.lineWidth=active?2.2:1.5
      sky.strokeStyle='#ffe19d'
      sky.setLineDash([4,4])
      starPath(sky,tx,yy,rad)
      sky.stroke()
      sky.restore()
    }
    if(planted){
      const yy=ty+size*(.45-s.grow)
      glow(sky,tx,yy,size*.19,'#ffc04d',.72+.1*sin(now*2))
      for(let i=0;i<6;i++){
        const a=i*2.4+now*.18
        glint(front,tx+size*.107*cos(a),yy+size*.1*sin(a),4+4*sin(now*3+i*2),'#fff4a6')
      }
    }
  }
  function snow(s){
    const {t,dt,yaw,size,tx,ty,style,grow}=s
    const levels=ledges[style]
    front.save()
    flakes=flakes.filter(f=>{
      const life=(t-f.t)/f.duration
      const scatter=f.travel!==null
      const frosted=style==='clay'||style==='noel'||style==='pixel'
      if(frosted && life>1.32)return true
      if(scatter && life>1)return false
      const progress=clamp(life)
      const [y,r]=levels[Math.floor(f.i*levels.length)]
      const angle=f.a+yaw
      let base=y+f.extra+.012*cos(angle)
      let xpos=scatter?f.travel:sin(angle)*r*(.78+.24*f.p)
      const fly=1-progress
      const gust=1-fly**2.4
      const targetY=ty+size*((scatter?.61:base)+(1-grow))
      const targetX=tx+size*xpos
      const curl=sin(PI*progress)
      const xx=f.x0+(targetX-f.x0)*gust+size*curl*(f.drift+.037*sin(progress*8+f.i*15)+(s.portrait?.19:0))
      const yy=f.y0+(targetY-f.y0)*progress-size*curl*((s.portrait?.03:.225)+f.drift+.045*cos(progress*9+f.p*8))
      const opacity=scatter?clamp(fly*4):Math.max(fly,clamp(cos(angle)*7)*clamp((grow-.47-base)*10))
      const sz=f.amp*size*(.8+.25*progress)
      if(life<0 || (yy>ty+.5*size && !scatter && life>=1))return true
      front.globalAlpha=clamp(opacity)*(frosted?clamp((1.32-life)/.32):style==='watercolor'&&life>=1?.59:1)
      if(life<.8 && f.p>.95)glint(front,xx,yy,sz*2.8,'#ddffff',life*5)
      if(style==='pixel'){
        front.fillStyle='#f6ffff'; front.fillRect(xx,yy,sz*2,sz*2)
      }else if(style==='ascii'){
        front.fillStyle='#f6ffff';front.font='bold '+Math.max(9,sz*3.8)+'px monospace';front.fillText('*',xx,yy)
      }else{
        if(life>=1){
          front.fillStyle='#afd3ff';front.beginPath();front.ellipse(xx,yy+sz*.32,sz*1.4,sz*.9,0,0,tau);front.fill()
        }
        dot(front,xx,yy,sz,'#f4fcff')
        if(life>=1)dot(front,xx+sz*.7,yy,sz*.69,'#f4fcff')
      }
      return true
    })
    sparks=sparks.filter(f=>{
      f.life-=dt/f.total
      if(f.life<=0)return false
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=dt*73
      front.globalAlpha=f.life
      if(f.size>4)glint(front,f.x,f.y,f.size*f.life,'#ffefac',f.life)
      else dot(front,f.x,f.y,f.size*f.life,'#ffe391')
      return true
    })
    front.restore()
  }
  return {background,pickup,burst,releaseSnow,snow,reset(){sparks=[];flakes=[];}}
}
