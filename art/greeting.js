// Single-line pen paths shaped after the supplied lowercase lettering.
// Keeping each pen lift separate lets the dots and crossbar appear in order.
const strokes=[
  // merry
  'M201 186 C195 202 181 251 186 245 C201 216 213 195 216 198 C218 201 212 233 221 230 C227 228 242 188 244 198 C245 229 255 231 277 207 C291 194 309 172 300 174 C289 176 266 222 279 240 C292 257 322 220 337 197 C344 184 355 157 345 166 C326 181 320 210 343 204 C355 201 367 186 363 198 C354 224 344 267 353 267 C365 267 387 226 405 196 C412 183 422 157 412 166 C393 181 388 210 411 204 C423 201 434 186 431 198 C422 224 411 267 421 267 C433 267 457 223 471 191 C461 223 470 246 498 194 C491 250 466 397 440 386 C428 381 431 312 486 249 C507 225 534 209 541 204',
  // chri
  'M606 206 C610 181 587 202 586 228 C585 263 610 251 645 197 C653 166 698 66 680 84 C657 109 636 230 627 276 C643 232 667 194 670 227 C671 259 692 236 717 196 C725 183 735 157 725 166 C706 181 699 210 722 204 C735 201 747 186 743 198 C734 224 723 267 733 267 C744 267 766 230 780 201 C769 244 779 257 820 204',
  'M782 183 Q784 181 786 182',
  // s, tall t and its long crossbar
  'M848 186 C833 179 816 195 821 213 C825 231 849 249 844 272 C841 294 814 315 822 290 C830 266 872 220 886 202',
  'M914 100 C895 169 854 371 867 336',
  'M840 141 C899 140 1012 136 1023 141',
  // mas!
  'M918 186 C911 202 898 251 903 245 C918 216 930 195 933 198 C935 201 929 233 938 230 C944 228 959 188 961 198 C962 229 975 232 997 206 C1007 185 1017 183 1025 193',
  'M1021 188 C1007 181 990 216 992 230 C994 239 1011 215 1020 203 C1022 240 1030 261 1062 206',
  'M1090 186 C1075 179 1058 195 1063 213 C1067 231 1091 249 1086 272 C1083 294 1056 315 1064 290 C1072 266 1115 220 1130 202',
  'M1163 151 Q1150 199 1140 243',
  'M1136 258 L1138 258'
]
let lettering
function prepare(){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  let total=0
  const lines=strokes.map(d=>{
    path.setAttribute('d',d)
    const length=path.getTotalLength(),start=total
    total+=length+44
    return {d,line:new Path2D(d),length,start}
  })
  const canvas=document.createElement('canvas')
  canvas.width=2100;canvas.height=720
  const pen=canvas.getContext('2d')
  pen.scale(2,2)
  pen.translate(-148,-52)
  pen.lineWidth=7
  pen.lineJoin=pen.lineCap='round'
  const gold=pen.createLinearGradient(0,82,0,388)
  for(const [at,color] of [[0,'#ffcf63'],[.38,'#fff3ad'],[.62,'#ffda79'],[1,'#ffb845']])gold.addColorStop(at,color)
  pen.strokeStyle=gold
  let previous=-1,tip
  return progress=>{
    if(progress!==previous){
      previous=progress
      const distance=progress*total
      pen.clearRect(148,52,1050,360)
      for(const {line,d,length,start} of lines){
        const written=distance-start
        if(written<=0)break
        pen.setLineDash(written>=length?[]:[written,length+4])
        pen.stroke(line)
        if(written<length+44){
          path.setAttribute('d',d)
          tip=path.getPointAtLength(Math.min(length,written))
          break
        }
      }
    }
    return {canvas,tip}
  }
}

function glint(c,x,y,r){
  c.save()
  c.translate(x,y)
  c.scale(r*.7,r)
  c.beginPath()
  c.moveTo(0,-1)
  for(let i=0;i<4;i++){
    c.quadraticCurveTo(0,0,1,0)
    c.rotate(Math.PI*.5)
  }
  c.fillStyle='#fffde2'
  c.fill()
  c.restore()
}

function charm(c,x,y,r,kind){
  c.save()
  c.translate(x,y)
  c.shadowColor='#ffaf39'
  c.shadowBlur=r
  if(kind==='v')glint(c,0,0,r*1.3)
  else{
    c.scale(r,r)
    c.beginPath()
    c.moveTo(0,.86)
    c.bezierCurveTo(-.21,.67,-1.42,-.04,-.82,-.69)
    c.bezierCurveTo(-.58,-.96,-.15,-.89,0,-.55)
    c.bezierCurveTo(.15,-.89,.58,-.96,.82,-.69)
    c.bezierCurveTo(1.42,-.04,.21,.67,0,.86)
    c.lineWidth=.14
    c.strokeStyle='#fff0a1'
    c.stroke()
    c.fillStyle='#ffbf372b'
    c.fill()
  }
  c.restore()
}

export function drawSign(c,s,pose){
  const r=Math.min(24,s.r*.42)
  const t=pose.progress
  c.save()
  c.globalAlpha=Math.min(1,t*4)
  charm(c,pose.x,pose.y,r*(.25+.75*t),pose.kind)
  for(let i=0;i<9;i++){
    const a=i*2.4+t*1.7,d=r*(1.4+(1-t)*(1+i%3))
    glint(c,pose.x+Math.sin(a)*d,pose.y+Math.cos(a)*d,r*.16)
  }
  c.restore()
}

// The light leaves the hand and reaches the exact start of the first m.
function trail(c,s,origin,k,t){
  const x0=origin.x*s.w,y0=origin.y*s.h
  const x1=s.tx+(201-673)*k,y1=s.ty+s.size*.37+(186-232)*k
  const r=Math.min(23,s.r*.42)
  const point=u=>{
    const arc=Math.sin(u*Math.PI)
    return [x0+(x1-x0)*u+arc*(s.portrait?-s.r*1.45:s.r*.25),
      y0+(y1-y0)*u-arc*(s.portrait?s.r*.64:s.r*1.75)]
  }
  c.save()
  c.lineCap='round'
  c.strokeStyle='#ffdf88'
  c.shadowBlur=7
  c.shadowColor='#ff9b31'
  for(let i=1;i<33;i++){
    const u=t-i/80
    if(u<0||u>1)continue
    const strength=1-i/33,[x,y]=point(u)
    c.globalAlpha=strength*.88
    c.lineWidth=.5+strength*r*.13
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(...point(Math.min(1,u+.015)))
    c.stroke()
    if(i%2===0)glint(c,x+Math.sin(i*7)*r*(1-strength),y+Math.cos(i*4)*r*(1-strength),r*.26*strength)
  }
  if(t<=1){
    c.globalAlpha=1
    charm(c,...point(t),r*(1-.5*t*t),origin.kind)
  }
  c.restore()
}

export function drawGreeting(c,s,age,still,origin){
  const k=Math.min(s.size*1.11,s.w*(s.portrait?.87:.427))/986
  if(origin && !still){
    if(age<1.17)trail(c,s,origin,k,age/.82)
    age-=.6
  }
  const progress=still?1:Math.max(0,Math.min(1,(age-.22)/3.85))
  if(!progress)return
  lettering??=prepare()
  const {canvas,tip}=lettering(progress)
  c.save()
  if(!s.portrait){
    c.beginPath();c.rect(s.w/2,0,s.w/2,s.h);c.clip()
  }
  c.translate(s.tx,s.ty+s.size*.37)
  c.scale(k,k)
  c.translate(-673,-232)
  c.save()
  c.globalAlpha=Math.min(1,progress*6)
  c.translate(673,223)
  c.scale(1,.265)
  const shade=c.createRadialGradient(0,0,55,0,0,690)
  shade.addColorStop(0,'#04102edb')
  shade.addColorStop(.66,'#061632ab')
  shade.addColorStop(1,'#06163200')
  c.fillStyle=shade
  c.fillRect(-690,-690,1380,1380)
  c.restore()
  const ratio=k*c.canvas.width/s.w
  c.shadowColor='#031030'
  c.shadowBlur=14*ratio
  c.drawImage(canvas,148,52,1050,360)
  c.shadowBlur=9*ratio
  c.shadowColor='#ffba3fa6'
  c.drawImage(canvas,148,52,1050,360)
  if(progress<1 && tip){
    glint(c,tip.x,tip.y,25)
    for(let i=0;i<10;i++){
      const t=(age*1.7+i*.193)%1
      glint(c,tip.x-72*t,tip.y+Math.sin(i*51)*t*56,6*(1-t))
    }
  }else if(origin && origin.kind!=='v'){
    const pop=still?1:Math.min(1,(age-4.07)/.32)
    charm(c,1180,147,24*(pop+.25*Math.sin(pop*Math.PI)),origin.kind)
  }else if(!still && age<4.78)glint(c,1137,258,29*Math.sin(Math.PI*(age-4.07)/.71))
  c.restore()
}
