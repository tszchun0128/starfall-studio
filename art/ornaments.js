import {paintedDetails} from './watercolor.js'
import {clayRadius} from './clay.js'
// Positions are relative to the middle of the tree. Opposite faces are staggered
// so the silhouette changes as it turns. Each pair shares a launch point.
const { sin, cos, PI, max, min, abs } = Math
const tau = 2 * PI
const clamp = v => max(0, min(1, v))
const ease = v => clamp(v) ** 2 * (3 - 2 * clamp(v))
const mix = (a, b, p) => a + (b - a) * p

// Kind, azimuth, height, width, then resting tilt.
const anchors = [
  ['star', -.44, -.344, .056, -.05],
  ['bow',   .64, -.255, .092,  .13],
  ['star', -.84, -.157, .067, -.18],
  ['bow',  -.07, -.077, .106, -.17],
  ['star',  .98, -.008, .062,  .21],
  ['bow',  -.79,  .085, .110,  .14],
  ['star',  .16,  .166, .077, -.09],
  ['bow',   .86,  .235, .119,  .15],
  ['star', -.50,  .300, .078, -.13]
]

// The large bow sits in front of the smaller pieces, with room for each tail.
const clayAnchors=[
  ['star',-.71,-.381,.068,.12], ['bow',.03,-.28,.117,.09],
  ['star',.89,-.188,.075,-.14], ['bow',.394,-.078,.117,-.15],
  ['star',-.75,-.072,.08,.16], ['bow',-.626,.11,.131,.17],
  ['star',.34,.146,.087,-.1], ['bow',.898,.284,.132,.17],
  ['star',-.26,.31,.083,-.16]
]
const bunch = [
  [-1.28,  .22, .38, -.31],
  [  .97, -.28, .95,  .38],
  [ -.42, -.69, .47, -.26],
  [ -.88, -.16, .98, -.40],
  [ 1.20,  .45, .47,  .28],
  [  .00,  .10, 1.33, .09],
  [  .35, -.63, .58,  .23],
  [  .97, -.28, .95,  .38],
  [ -.71,  .61, .51, -.18]
]

let atlas
function makeAtlas() {
  function stamp(paint) {
    const sheet = document.createElement('canvas')
    sheet.width = sheet.height = 288
    const c = sheet.getContext('2d')
    c.translate(144,144)
    c.scale(2,2)
    paint(c)
    return sheet
  }

  function gradient(c, x, y, u, v, ...colors) {
    const g = c.createLinearGradient(x,y,u,v)
    colors.forEach((color,i) => g.addColorStop(i / (colors.length-1), color))
    return g
  }

  function path(c,d,color,rim) {
    const p = new Path2D(d)
    c.fillStyle = color
    c.fill(p)
    if (rim) {
      c.lineWidth = .72
      c.strokeStyle = rim
      c.stroke(p)
    }
  }

  const tails = [0,1].map(i=>stamp(c=>{
    // A rolled edge on each streamer catches the light opposite the fold.
    const red = gradient(c,5,-4,28,47,'#4d0019','#b00023','#f62235','#ff625c','#f11326','#b80024','#ee2437')
    const cut = i ? 'Q33 36 38 47L25 42L20 55Q15 47 14 37' : 'Q38 38 46 42L31 43L28 56Q19 51 14 37'
    path(c,'M0 -7C12 -2 31 8 33 28'+cut+'C12 22 7 13 -5 5Z',red,'#ff7270')
    path(c,'M1 1C19 6 25 21 25 35C26 23 12 9 1 6Z','#7400169c')
    path(c,'M1 2Q14 13 16 31Q18 42 25 48Q17 34 19 27Q12 7 1 2Z','#ffb79473')
    path(c,'M9 0Q31 12 33 30Q27 12 9 0Z','#ffccc098')
  }))

  const bow = stamp(c=>{
    for(const sign of [-1,1]){
      c.save()
      c.scale(sign,1)
      const silk = gradient(c,20,-29,29,14,'#ffa5a6','#ff5357','#ee132f','#ef0927','#b9032b','#760019','#cc0425')
      const fold = gradient(c,4,2,50,8,'#5a0015','#a3001c','#7a001c','#410218','#a70923')
      const band = gradient(c,8,-4,50,-13,'#760017','#fd051e','#ff7672','#ffb18e','#ff3938','#b60021')
      path(c,'M2 -4C11 -12 31 -37 43 -27C50 -21 54 3 47 10Q41 17 24 11Q10 7 3 6Z',silk,'#ff8780')
      path(c,'M6 4C26 0 42 -7 48 3C56 16 29 14 17 8Z',fold)
      path(c,'M5 3C23 -1 45 -12 49 4C47 -25 29 -32 17 -15Q26 -12 5 3Z',band)
      path(c,'M6 1C15 0 22 -12 27 -16C21 -13 17 -12 7 -6Z','#81001b7a')
      path(c,'M7 4C19 7 31 -8 42 -3Q36 -7 25 -4Z','#ffb68cb0')
      path(c,'M9 -7Q25 -29 41 -28Q30 -32 9 -7Z','#fff0d4')
      path(c,'M15 8Q46 14 48 7Q47 16 15 8Z','#ff8a86')
      c.restore()
    }
    path(c,'M-8 -8Q0 -13 8 -8Q12 -3 9 7Q2 14 -8 8Q-12 1 -8 -8Z',
      gradient(c,-9,-4,9,4,'#a70020','#f6253e','#ff7772','#f6102e','#b30122','#6e0018'),'#ff6b58')
    path(c,'M-7 -6Q0 -10 6 -7Q3 -7 0 -5Q-5 -2 -7 -6Z','#ffd2b7bb')
  })

  const star = stamp(c=>{
    // Round the ten corners, retaining a faint raised rim like blown glass.
    const vertices=Array.from({length:10},(_,i)=>{
      const r=i%2 ? 25 : 55
      return [r*sin(i*PI/5),-r*cos(i*PI/5)]
    })
    function edge(i,j){
      const [x,y]=vertices[i], [u,v]=vertices[(i+j+10)%10]
      return [mix(x,u,.19),mix(y,v,.19)]
    }
    const p=new Path2D()
    for(let i=0;i<10;i++){
      p.lineTo(...edge(i,-1))
      p.quadraticCurveTo(...vertices[i],...edge(i,1))
    }
    p.closePath()
    c.fillStyle=gradient(c,-7,-46,12,43,'#fffde6','#fff596','#ffc332','#ff8412','#fff9bd')
    c.fill(p)
    c.strokeStyle='#ffea87'
    c.lineWidth=2
    c.stroke(p)
    c.clip(p)
    for(let i=0;i<10;i++){
      const [x,y]=vertices[i], [u,v]=vertices[(i+1)%10]
      const tint = i%2 ? '#ff780097' : '#fff7a690'
      path(c,'M0 0 L'+x+' '+y+' L'+u+' '+v+'Z', gradient(c,0,0,(x+u)/2,(y+v)/2,tint,'#ffffcc00'))
    }
    const glint=c.createRadialGradient(-12,-14,1,-10,-10,24)
    glint.addColorStop(0,'#fffff6')
    glint.addColorStop(.35,'#fffbb8bf')
    glint.addColorStop(1,'#fff58800')
    c.fillStyle=glint
    c.fillRect(-50,-50,100,100)
    path(c,'M-46 -12Q-28 -16 -16 -20Q-19 -16 -46 -12Z','#fffedb')
    path(c,'M-10 -21L-1 -47Q-4 -27 -10 -21Z','#fffedb')
  })

  const halo=stamp(c=>{
    const g=c.createRadialGradient(0,0,0,0,0,72)
    g.addColorStop(0,'#ffbe33be')
    g.addColorStop(.25,'#ffac194f')
    g.addColorStop(1,'#ff8d0000')
    c.fillStyle=g
    c.fillRect(-72,-72,144,144)
  })

  return {tails,bow,star,halo}
}

function sparkle(c,x,y,r){
  c.fillStyle='#fffcd8'
  c.beginPath()
  c.moveTo(x,y-r)
  c.quadraticCurveTo(x+r*.06,y-r*.04,x+r*.8,y)
  c.quadraticCurveTo(x+r*.06,y+r*.04,x,y+r)
  c.quadraticCurveTo(x-r*.06,y+r*.04,x-r*.8,y)
  c.quadraticCurveTo(x-r*.06,y-r*.04,x,y-r)
  c.fill()
}

const bowPixels = [
  ' 222       222 ', '23322     22332','232222333222232','222112232211222',
  '211111222111112',' 2222122212222 ','    122 221    ','   122   221   ',
  '  122     221  ',' 1222     2221 ',' 2  1     1  2 '
]
const starPixels = [
  '     3     ', '    333    ','    322    ','33332222222',' 322222221 ',
  '  3222221  ','  2222221  ',' 222212211 ',' 2211 1121 ',' 11     11 '
]
function retro(c,bow,type){
  const colors=bow ? ['','#9b143d','#ff3048','#ffb694'] : ['','#ff9323','#ffde37','#fffbd8']
  const rows=bow ? bowPixels : starPixels
  const cell=100/rows[0].length
  c.scale(cell,cell)
  c.translate(-rows[0].length/2, bow ? -4 : -5)
  if(type==='ascii') c.font='bold 1.3px Menlo,monospace'
  rows.forEach((line,j)=>{
    for(let i=0;i<line.length;i++){
      const k=+line[i]
      if(!k) continue
      c.fillStyle=colors[k]
      if(type==='ascii') c.fillText(bow?'@':'+',i,j+1)
      else c.fillRect(i,j,1.12,1.12)
    }
  })
}

function trinket(c,p,s) {
  const {bow,x,y,width,rotation,tail,pulse,alpha,face,settled}=p
  if(alpha<.001 || width<.2) return
  if(s.clay){s.clay.ornament(p);return}
  c.save()
  c.globalAlpha *= alpha
  c.translate(x,y)
  c.scale(width*.01,width*.01)
  if(!bow && s.style==='noel'){
    const diameter=240+pulse*35
    c.drawImage(atlas.halo,-diameter/2,-diameter/2,diameter,diameter)
  }
  // The ribbon knot is the pivot. Stars swing from the top of a fine cord.
  if(!bow && settled>0){
    c.translate(0,-72*settled)
    c.rotate(rotation)
    c.translate(0,72*settled)
    c.fillStyle='#ffc86a'
    c.fillRect(-1.3,-72*settled,2.6,30*settled)
    c.fillStyle='#fff3b0'
    c.fillRect(-4,-49,8,6)
  } else if(s.style!=='pixel'&&s.style!=='ascii')c.rotate(rotation)
  c.scale(face,1)
  if(s.claySprites){
    c.drawImage(s.claySprites[bow?'bow':'star'],-67,-67,134,134)
  }else if(s.style==='watercolor'){
    const kit=paintedDetails()
    if(bow)c.drawImage(kit.ribbons[p.index%3],-61,-40,122,100)
    else c.drawImage(kit.star,-55,-55,110,110)
  }else if(s.style==='ascii' && width<65){
    c.fillStyle=bow?'#ff5579':'#fff187'
    c.textAlign='center'
    c.textBaseline='middle'
    c.font=bow?'bold 42px Menlo,monospace':'bold 92px Menlo,monospace'
    c.fillText(bow?'>@<':'*',0,0)
    if(bow)c.fillText('/\\',0,25)
  }else if(s.style==='pixel'||s.style==='ascii'){
    retro(c,bow,s.style)
  }else if(bow){
    for(let i=0;i<2;i++){
      c.save()
      c.scale(i ? -1 : 1,1)
      c.rotate(i ? tail*.8 : -tail)
      c.drawImage(atlas.tails[i],-72,-72,144,144)
      c.restore()
    }
    c.drawImage(atlas.bow,-72,-72,144,144)
  }else c.drawImage(atlas.star,-72,-72,144,144)
  if(s.style==='noel' && pulse>.5) sparkle(c,bow ? -34 : -12,bow ? -22 : -18, (pulse-.5)*(bow ? 20 : 44))
  c.restore()
}

function position(i,s){
  const j=i%9
  const [type,a,h,width,tilt] = (s.style==='clay'?clayAnchors:anchors)[j]
  const [bx,by,scale,angle] = bunch[j]
  const bow=type==='bow', back=i>=9
  const seed=i*2.399
  const {t,x,y,r,phase,progress,size,yaw,tx,ty}=s
  const landing=phase==='land'||phase==='done'
  const flying=phase==='flight'
  const gather = phase==='idle' ? 0 : phase==='held' ? 1-(1-clamp(progress))**3 : 1
  const flight = landing ? 1 : flying ? progress : 0
  const turn=flight*PI*(s.portrait?-.25:.29)
  const spread=1-.58*gather
  const wobble=sin(t*2.6+seed)
  const dx=(bx+.055*cos(t*1.8+seed))*r*spread
  const dy=(by+.060*wobble)*r*spread
  const startX=x+dx*cos(turn)-dy*sin(turn)
  const startY=y+dy*cos(turn)+dx*sin(turn)
  const startAngle=angle+.09*wobble+turn
  const startW=scale*r*(1-.42*gather)
  const pulse=(.5+.5*sin(3*t+seed))**7
  const extras = back || j===7
  const base={
    index:i,turn:.31*sin(t*1.7+seed)+flight*2*PI,pitch:.19*cos(t*1.4+seed),bow,x:startX,y:startY,width:startW,alpha:extras?0:1,rotation:startAngle,face:1,
    tail:wobble*.08+sin(flight*PI)*.65,settled:0,pulse,z:scale
  }
  if(!landing)return base

  const p=phase==='done'?1:clamp((progress-.011*(i*7%11))/(.73+.13*sin(seed)))
  const a3=a+yaw+(back ? PI+.16 : 0)
  const z=cos(a3)
  const boughRadius=.374*((.51+h)/.85)**.92
  const radius=s.style==='clay'?clayRadius(h)+.022:boughRadius*(s.style==='pixel'?1.03:.99)
  const targetX=tx+sin(a3)*radius*size
  const targetY=ty+(h+(back && s.style!=='clay' ? .033*cos(seed) : 0)+.035*z*radius)*size
  const reach=1-(1-clamp(p*1.28))**2.7
  const settle=ease((p-.48)/.36)
  const arc=4*p*(1-p)**2
  const drift=sin(seed+t*3.6)*.046
  const pendulum=sin(13*p+seed)*sin(PI*p)**2
  // The initial kick flares out; the last motion is a short damped swing.
  base.x=mix(startX,targetX,reach)+size*arc*(.19*sin(seed)+drift)
  base.y=mix(startY,targetY,reach)-size*arc*(.28+.12*cos(seed))+.02*size*pendulum
  base.alpha=(extras?ease(p*5):1)*mix(1,ease((z+.08)/.35),ease((p-.12)/.38))
  base.rotation=mix(startAngle,tilt+.052*wobble,reach)+pendulum*(bow ? .48 : 1.14)
  base.width=mix(startW,size*width,ease(p*1.56))*(1+.24*sin(PI*p))
  base.face=mix(1,.68+.32*max(0,z),settle)*(1-.64*sin(PI*p)*abs(sin(9*p+seed)))
  base.tail=.074*wobble+.67*sin(p*12+seed)*sin(PI*p)
  base.settled=settle
  base.z=mix(scale,z,ease(p*3))
  if(s.clay){
    // Carry every piece around the back. The tree itself occludes it.
    base.alpha=extras?ease(p*5):1
    base.depth=mix(s.h*.82+scale*60,size*radius*z,reach)
    base.turn=mix(.31*sin(t*1.7+seed),Math.atan2(sin(a3),cos(a3)),reach)+pendulum
    base.pitch=mix(.19*cos(t*1.4+seed),-.26,reach)
  }
  return base
}

export function drawOrnaments(ctx,s){
  atlas ||= makeAtlas()
  ctx.save()
  const count = s.phase==='land' || s.phase==='done' ? 18 : 9
  const items = Array.from({length:count},(_,i)=>position(i,s))
  items.sort((a,b)=>a.z-b.z)
  for(const p of items) trinket(ctx,p,s)
  if(s.phase==='land'){
    for(let i=0;i<56;i++){
      const a=i*2.4
      const p=clamp((s.progress-.06*(i%6))/.55)
      if(p<=0 || p>=1)continue
      const spread=s.size*(1-(1-p)**3)*(.31+.2*cos(i*1.5))
      const x=s.x+sin(a)*spread
      const y=s.y+spread*(cos(a)+.7*p*p-.33)
      sparkle(ctx,x,y,(2+i%4)*sin(PI*p)**2)
    }
  }
  ctx.restore()
}
