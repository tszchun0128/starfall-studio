import {paintedDetails} from './watercolor.js'
import {clayRadius} from './clay.js'
// The free end is a chain of distance-constrained particles. As the lead
// catches, it lays down a strand on the tree, leaving a progressively shorter
// length in flight. Screen coordinates and lengths are in CSS pixels.
const { sin, cos, PI, hypot, min, max } = Math
const tau = PI * 2
const clamp = x => max(0, min(1, x))
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
const mix = (a,b,w) => a + (b-a)*w
const colors = ['#ffaf29','#ffe177','#fff4ac','#ffb947','#ffc453']
const order = [1,0,3,1,2,4,1,3,0,1,2,0,4,3,1,0,2]
const bulbs = new Map()
const cords = new WeakMap()

// Cache the glow and glass together so that even at full length the string
// needs only a single drawImage per lamp. The socket pivot is at (0,0).
function sprite(color, style) {
  const key = color + style
  if (bulbs.has(key)) return bulbs.get(key)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 192
  const c = canvas.getContext('2d')
  c.translate(96,96)
  const corona = c.createRadialGradient(0,0,1,0,0,95)
  for (const [u,a] of [[0,'ff'],[.16,'e8'],[.28,'89'],[.52,'38'],[.74,'15'],[1,'00']])
    corona.addColorStop(u,color+a)
  c.fillStyle = corona
  c.fillRect(-96,-96,192,192)
  if (style==='ascii') {
    c.fillStyle = '#fffcec'
    c.font = 'bold 40px Menlo,monospace'
    c.textAlign = 'center'
    c.fillText('*',0,19)
  } else if (style==='pixel') {
    c.fillStyle = '#ffe59d'
    c.fillRect(-7,-29,14,13)
    c.fillStyle = color
    c.fillRect(-14,-13,28,26)
    c.fillRect(-7,-20,14,40)
    c.fillStyle = '#fffbea'
    c.fillRect(-7,-12,13,19)
    c.fillRect(-1,7,6,6)
  } else {
    const metal=c.createLinearGradient(-9,0,9,0)
    for(const [u,v] of [[0,'#47301f'],[.25,'#ffd775'],[.53,'#fff8ba'],[1,'#936230']]) metal.addColorStop(u,v)
    c.fillStyle=metal
    c.beginPath()
    c.moveTo(-8,-30);c.lineTo(8,-30);c.lineTo(7,-16);c.lineTo(-7,-16)
    c.fill()
    c.fillStyle='#59432b'
    c.fillRect(-8,-26,16,1.8)
    c.fillRect(-8,-21,16,1.5)
    const glass=c.createRadialGradient(-3,-7,2,0,0,21)
    glass.addColorStop(0,'#fffffc')
    glass.addColorStop(.34,'#fffce9')
    glass.addColorStop(.93,color)
    glass.addColorStop(1,'#fffac9')
    c.fillStyle=glass
    c.beginPath()
    c.moveTo(0,-19)
    c.bezierCurveTo(20,-19,15,14,3,21)
    c.quadraticCurveTo(0,23,-3,21)
    c.bezierCurveTo(-15,14,-20,-19,0,-19)
    c.strokeStyle='#ffffcddb'
    c.lineWidth=1.3
    c.stroke();c.fill()
    c.fillStyle='#fff'
    c.beginPath();c.ellipse(-8,-8,2.1,4,.4,0,tau);c.fill()
  }
  bulbs.set(key,canvas)
  return canvas
}

function lamp(c,s,x,y,i,r,lean,alpha,depth){
  if(s.clay){
    const size=r*(.96+.09*sin(s.t*2.3+i))
    s.clay.lamp(x,y,depth,i,size,lean)
    return
  }
  if (alpha<.01) return
  const style = s.style
  const pulse = .5+.5*cos(i*2.41+s.t*(2.1+.07*(i%8)))
  const color = colors[order[i%order.length]]
  if(s.claySprites){
    c.save()
    c.translate(x,y)
    c.rotate(lean)
    c.globalAlpha*=alpha
    c.drawImage(s.claySprites['lamp'+i%4],-2*r,-.34*r,4*r,4*r)
    c.restore()
    return
  }
  if(style==='watercolor'){
    const kit=paintedDetails()
    c.save()
    c.translate(x,y)
    c.rotate(lean)
    c.globalAlpha*=alpha*(.84+.16*pulse)
    c.drawImage(kit.balls[i%4===2?1:0],-r*1.55,0,r*3.1,r*3.2)
    if(pulse>.55){
      c.fillStyle='#fff9cc'
      c.fillRect(-r*.9,.86*r,r*1.1,r*.19)
      c.fillRect(-r*.51,.4*r,.16*r,r*1.1)
    }
    c.restore()
    return
  }
  if(style==='ascii'){
    c.save()
    c.font='bold '+max(8,r*4.1)+'px Menlo,monospace'
    c.textAlign='center';c.textBaseline='middle'
    c.shadowColor='#ffc13c';c.shadowBlur=r*1.9
    c.globalAlpha*=alpha
    c.fillStyle=pulse>.8?'#fffbeb':i%4===2?'#8fefff':'#ffdd5f'
    c.fillText(i%3?'*':'o',x,y+r)
    c.restore()
    return
  }
  if(style==='pixel'){
    const k=max(1,Math.round(r*.59))
    const rows=['  1  ',' 111 ',' 232 ','23432',' 232 ','  1  ']
    const palette=['','#953831',i%4===1?'#e8344a':'#ff9734','#ffdc5a',pulse>.5?'#fff':'#fffc9f']
    c.save()
    c.globalAlpha*=alpha
    for(let j=0;j<rows.length;j++)for(let l=0;l<5;l++){
      if(rows[j][l]===' ')continue
      c.fillStyle=palette[+rows[j][l]]
      c.fillRect(Math.round(x+(l-2.5)*k),Math.round(y+j*k),k,k)
    }
    c.restore()
    return
  }
  const bulb = sprite(color,style)
  const sz = r*(.92+.09*pulse)
  c.save()
  c.translate(x,y)
  if (style!=='pixel' && style!=='ascii') c.rotate(lean)
  c.globalAlpha *= alpha*(.81+.19*pulse)
  c.drawImage(bulb,-6*sz,-4.15*sz,12*sz,12*sz)
  if (pulse>.94) {
    const ray = sz*3.1*ease((pulse-.94)/.06)
    c.translate(-sz*.28, sz*1.55)
    c.rotate(-lean+.15)
    c.fillStyle = '#fffce9'
    c.beginPath()
    for(let k=0;k<8;k++) {
      const d = k%2 ? ray*.106 : ray
      c.lineTo(d*cos(k*PI/4),d*sin(k*PI/4))
    }
    c.fill()
  }
  c.restore()
}

function wire(c,w,s,points,wound) {
  if(s.clay){s.clay.cord(points,w*1.23,wound);return}
  if(s.style==='ascii'||s.style==='pixel'){
    c.save()
    const step=max(1.6,s.size/161)
    c.font='bold '+max(7,step*2.9)+'px Menlo,monospace'
    c.textAlign='center';c.textBaseline='middle'
    const pixel=s.style==='pixel'
    let distance=0
    for(let k=1;k<points.length;k++){
      const a=points[k-1],b=points[k]
      if(wound && (a.z<-.01||b.z<-.01))continue
      const dx=b.x-a.x,dy=b.y-a.y
      const length=hypot(dx,dy)
      if(length<.001)continue
      for(;distance<=length;distance+=pixel?step*.62:step*1.92){
        const x=a.x+dx*distance/length,y=a.y+dy*distance/length
        if(pixel){
          c.fillStyle='#ffc646'
          c.fillRect(Math.round(x/step)*step,Math.round(y/step)*step,step+.4,step+.4)
        }else{
          c.fillStyle='#ffcd61'
          c.fillText('·',x,y)
        }
      }
      distance-=length
    }
    c.restore()
    return
  }
  if(s.style==='watercolor'){
    c.lineWidth=w*2;c.strokeStyle='#b57528a4';c.stroke()
    c.lineWidth=w*.85;c.strokeStyle='#ffe19db5';c.stroke()
    return
  }
  c.lineJoin=c.lineCap='round'
  for(const [scale,color] of [[1.8,'#201928ac'],[1,'#ad793d'],[.5,'#fff1af']]){
    c.lineWidth=w*scale
    c.strokeStyle=color
    c.stroke()
  }
}

// A hand-shaped loose coil, sampling the cubics by arc length for even spacing.
const segments=16
function coilPoints() {
  const curve=[{x:1.59,y:-.59,d:0}]
  for(const [a,b,g,h,x,y] of [
    [1.16,.12,.83,.55,.13,.17],
    [-.49,-.13,-.26,-.92,.13,-.78],
    [.65,-.59,.15,.33,-.49,.42],
    [-1.12,.54,-1.42,.16,-1.65,-.42]
  ]){
    const p=curve[curve.length-1]
    for(let i=1;i<=42;i++){
      const t=i/42, u=1-t, y0=curve[curve.length-1]
      const q={x:p.x*u**3+3*a*u*u*t+3*g*u*t*t+x*t**3,y:p.y*u**3+3*b*u*u*t+3*h*u*t*t+y*t**3}
      q.d=y0.d+hypot(q.x-y0.x,q.y-y0.y)
      curve.push(q)
    }
  }
  let k=1
  return Array.from({length:segments+1},(_,j)=>{
    const d=curve[curve.length-1].d*j/segments
    while(k<curve.length-1 && curve[k].d<d)k++
    const a=curve[k-1],b=curve[k],t=(d-a.d)/(b.d-a.d)
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}
  })
}
const coil=coilPoints()
function idleCord(s) {
  return coil.map((p,i)=>{
    const x=s.x+s.r*(p.x+.039*sin(1.4*s.t+i*.45))
    const y=s.y+s.r*(p.y+.047*cos(s.t*1.8+.48*i))
    return {x,y,px:x,py:y}
  })
}

function simulate(cord,s,x,y,length) {
  const dt=min(.06,max(.001,s.dt||1/60))
  const steps=Math.ceil(dt*90)
  const h=dt/steps
  const pts=cord.pts
  const ax=pts[0].x, ay=pts[0].y
  const drag=Math.exp(-3*h)
  const gap=length/segments
  for(let k=1;k<=steps;k++){
    pts[0].x=mix(ax,x,k/steps)
    pts[0].y=mix(ay,y,k/steps)
    for(let i=1;i<pts.length;i++){
      const p=pts[i]
      const r=drag*h/(cord.lastStep||h)
      const vx=(p.x-p.px)*r
      const vy=(p.y-p.py)*r
      p.px=p.x;p.py=p.y
      p.x+=vx+s.r*h*h*1.45*sin(s.t*3-i*.12)
      p.y+=vy+s.r*h*h*31
    }
    cord.lastStep=h
    // Relax the constraints, pinning only the lead particle to the hand.
    for(let pass=0;pass<15;pass++) for(let i=1;i<pts.length;i++){
      const p=pts[i-1],q=pts[i]
      const dx=q.x-p.x,dy=q.y-p.y
      const d=hypot(dx,dy)
      if(!d)continue
      const correction=1-gap/d
      const fraction=i===1 ? 0 : .5
      p.x+=dx*correction*fraction;p.y+=dy*correction*fraction
      q.x-=dx*correction*(1-fraction);q.y-=dy*correction*(1-fraction)
    }
  }
}

function drawFree(c,s,cord,r,alpha) {
  if(alpha<=0)return
  const pts=cord.pts
  c.save()
  c.globalAlpha*=alpha
  c.beginPath()
  for(const p of pts)c.lineTo(p.x,p.y)
  wire(c,max(1.2,r*.27),s,pts,false)
  for(let i=0;i<pts.length;i++) {
    const p=pts[i]
    const vx=(p.x-p.px)/max(.001,cord.lastStep||1/60)
    const lean=.23*sin(s.t*1.4+i*.84)+.38*cos(i*3.24)+.55*Math.tanh(vx/(s.r*6))
    lamp(c,s,p.x,p.y,i,r,lean,1)
  }
  c.restore()
}

// Five turns with an irregular, scalloped sag. Parameter u runs from the
// snag at the crown to the lowest bough. Hide the rear half in tree space.
const turns=5.30
function helix(s,u,front,settled) {
  const a = u*tau*turns-.74
  const ph = a+s.yaw
  const z = cos(ph)
  const isClay=s.style==='clay'
  const h = u*(isClay?.804:.842)
  const maturity = ease(u*6)
  const sag = (.007+.013*u)*sin(a*2+.47)*maturity
  const lag = max(0,front-u)
  const swing = settled?0:Math.exp(-lag*21)*sin(lag*56)
  const radius = (.39*(isClay?1.025:1)*u**.91 + (isClay?.043:.010)*maturity)
      *(1+.017*sin(5*a)+.075*swing)
  if(isClay){
    const height=-.5+h+sag+.018*swing*maturity
    const R=(clayRadius(height)+.014)*(1+.045*swing)
    return {x:s.tx+sin(ph)*R*s.size,y:s.ty+height*s.size,z,depth:z*R*s.size,radius:R}
  }
  const x=s.tx+sin(ph)*radius*s.size
  const y=s.ty+s.size*(-.5+h+sag+radius*.082*z+.034*swing*maturity)
  return {x,y,z,radius}
}

function wind(c,s) {
  const p=s.phase==='done'?1:clamp(s.progress)
  const u=clamp((p-.04)/.895)
  // Let the top catch read for a beat before accelerating through the turns.
  const front=u-.7*sin(tau*u)/tau
  const point=helix(s,front,front,p===1)
  const arc=[],path=[]
  let last, distance=0,next=0
  c.beginPath()
  const steps=Math.ceil(front*620)
  for(let i=0;i<=steps;i++){
    const v=i/620
    const q=helix(s,v,front,p===1)
    path.push(q)
    if(q.z<-.025 || !last || last.z<-.025)c.moveTo(q.x,q.y)
    else c.lineTo(q.x,q.y)
    if(last) distance+=hypot(q.radius*tau*turns/620,.84/620)
    if(distance>=next){
      arc.push(q)
      next=distance+(s.clay?.056:.047)
    }
    last=q
  }
  wire(c,max(.85,s.size*.0028),s,path,true)
  const r=max(1.6,s.size*.00765)
  for(let i=0;i<arc.length;i++) {
    const q=arc[i]
    const sway=.15*sin(i*1.24+s.t*1.85)+.27*cos(i*2.1)
    lamp(c,s,q.x,q.y,i,r*(.91+q.z*.12),sway,ease((q.z+.05)/.2),q.depth)
  }
  if(p<.23){
    const beat=sin(p/.23*PI)
    const x=s.tx,y=s.ty-s.size*.5
    c.save()
    c.globalAlpha*=beat
    c.translate(x,y)
    c.rotate(p*3)
    for(let i=0;i<12;i++){
      c.rotate(PI/6)
      c.fillStyle=i%2?'#fff6b4':'#ffcc68'
      c.beginPath()
      c.ellipse(s.size*(.03+p*.45),0,s.size*.027*beat,r*.31,0,0,tau);c.fill()
    }
    c.restore()
  }
  return {point,p}
}

export function drawLights(ctx,s) {
  ctx.save()
  let cord=cords.get(ctx)
  if(!cord || s.phase==='idle'){
    cord={pts:idleCord(s),grab:s.t}
    cords.set(ctx,cord)
  }
  const r=s.r*.1
  if(s.phase==='land' || s.phase==='done'){
    const {point,p}=wind(ctx,s)
    // Keep the trailing length loose and tug it into the final winding.
    const loose=1-ease((p-.08)/.54)
    if(loose>0){
      const fade=ease((point.z+.08)/.34)
      const length=s.r*loose*(3.95-2.4*ease(p/.27))
      simulate(cord,s,point.x,point.y,length)
      drawFree(ctx,s,cord,mix(r,max(1.6,s.size*.00765),ease(p/.32)),fade*loose)
    }
  } else {
    if(s.phase!=='idle'){
      const grab=ease((s.t-cord.grab)/.18)
      const isFlying=s.phase==='flight'
      const x=s.x+coil[0].x*s.r*(1-grab)
      const y=s.y+coil[0].y*s.r*(1-grab)
      const length=s.r*mix(5.5,isFlying?3.95:3.41,grab)
      simulate(cord,s,x,y,length)
    }
    drawFree(ctx,s,cord,r,1)
  }
  ctx.restore()
}
