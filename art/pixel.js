// A tiny software sprite renderer. Keep the whole scene on one pixel grid
// (even during a turn) and let the browser do a single nearest-neighbour blit.
const { sin, cos, PI, round, floor, max, min, abs, sqrt } = Math
const tau = PI*2, width = 152, height = 144
const clamp = x => min(1,max(0,x))
const smooth = x => clamp(x)**2*(3-2*clamp(x))
const rgb = x => (0xff000000 | ((x & 255)<<16) | (x & 65280) | (x>>16)) >>> 0
const pine = [
  0x10163e,0x152268,0x24378c,0x334db1,0x4568d8,0x548af6,
  0x79abff,0x9ed5ff,0xbfe6ff,0xe6f8ff,0xfffdf3
].map(rgb)
const amber = [0x61315c,0xb04c33,0xfa7d26,0xffb635,0xffdb57,0xfff6a7,0xffffef].map(rgb)
const ruby = [0x541544,0xa00e47,0xe82646,0xff4951,0xff8b61,0xffded1,0xffffff].map(rgb)
const plum = [0x271c49,0x4d2862,0x74375b,0xa65259,0xd8805a,0xf4ab63].map(rgb)

// Keep the crystal on the same chunky grid as the icy boughs. The light
// stays fixed as the crystal moves over the stepped bands of shading.
const snowFrames = new Map()
function snowSprite(dx,dy){
  const tile=document.createElement('canvas')
  tile.width=tile.height=25
  const pen=tile.getContext('2d'),image=pen.createImageData(25,25)
  const data=new Uint32Array(image.data.buffer)
  const dot=(x,y,color)=>{ data[(y+12)*25+x+12]=color }
  for(let y=-12;y<=12;y++)for(let x=-12;x<=12;x++){
    const d=x*x+y*y
    if(d>140)continue
    const light=(.56*sqrt(140-d)-.47*x-.68*y)/12
    const band=d>121?1:d>108?6:light<-.16?4:light<.11?5:light<.46?6:light<.81?7:8
    dot(x,y,pine[band])
  }
  for(const [x,y] of [[-8,-5],[-7,-6],[-7,-7],[-6,-7],[-6,-8],[-5,-8],[-4,-8],[-3,-9],[-1,-9],[7,6],[6,7]])
    dot(x,y,pine[10])
  const crystal=[]
  for(let y=-6;y<=6;y++)for(let x=-6;x<=6;x++){
    const a=min(abs(x),abs(y)),b=max(abs(x),abs(y))
    if(!a || (a===b && b<=3) || (a<=2 && b-a===3))crystal.push([x+dx,y+dy])
  }
  for(const [x,y] of crystal){
    dot(x-1,y,pine[5]);dot(x+1,y,pine[4])
    dot(x,y-1,pine[5]);dot(x,y+1,pine[3])
  }
  for(const [x,y] of crystal)dot(x,y,pine[10])
  pen.putImageData(image,0,0)
  return tile
}
export function drawPixelBall(c,r,{pitch,yaw}){
  const x=round(3*sin(yaw*2)),y=round(2*sin(pitch*2.5))
  const key=x+','+y
  if(!snowFrames.has(key))snowFrames.set(key,snowSprite(x,y))
  c.imageSmoothingEnabled=false
  c.drawImage(snowFrames.get(key),-r,-r,r*2,r*2)
}

export function createTree(){
  const sprite=document.createElement('canvas')
  sprite.width=width
  sprite.height=height+24
  const pen=sprite.getContext('2d')
  const image=pen.createImageData(width,sprite.height)
  const pixels=new Uint32Array(image.data.buffer)
  const origin=width*12+width/2
  const dot=(x,y,c)=>{ pixels[origin+round(x)+width*round(y)]=c }
  function line(x,y,X,Y,c){
    const a=X-x,b=Y-y,n=max(1,round(max(abs(a),abs(b))))
    for(let i=0;i<=n;i++)dot(x+a*i/n,y+b*i/n,c)
  }
  function oval(x,y,rx,ry,c){
    x=round(x)
    y=round(y)
    for(let j=-floor(ry);j<=ry;j++){
      const r=round(rx*sqrt(1-j*j/(ry*ry)))
      const k=origin+x+width*(y+j)
      pixels.fill(c,k-r,k+r+1)
    }
  }
  // Small hand-pixeled glass ornaments and a peppermint hook.
  const ball=['   11  ','  444  ',' 01110 ','0563320','0634321','0433321','0322210',' 02110 ','  000  ']
  const hook=['  09990',' 0944490','09449990','09990990','04400440','09900990','0990','0440','0990','0990','0440','0990',' 00 ']
  function trinket(x,y,kind,flip){
    const map=kind===2?hook:ball
    const colors=kind===2?[pine[1],0,0,0,ruby[3],0,0,0,0,pine[10]]:kind?amber:ruby
    for(let j=0;j<map.length;j++){
      for(let i=0;i<map[j].length;i++){
        if(map[j][i]===' ')continue
        const paint=kind!==2&&j<2?amber:colors
        dot(x+(i-3)*flip,y+j,paint[map[j][i]])
      }
    }
  }
  function lamp(x,y,energy,large){
    const r=large?5:3
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      const v=clamp(1-(i*i+j*j)/(r*r))**2*energy
      if(!v)continue
      const k=origin+round(x)+i+width*(round(y)+j)
      const p=pixels[k]
      if(!p)continue
      pixels[k]=0xff000000|min(255,(p&255)+v*232)|min(255,((p>>8)&255)+v*133)<<8|min(255,((p>>16)&255)+v*25)<<16
    }
    if(large&&energy>.8){
      line(x,y-3,x,y+3,amber[5]);line(x-2,y,x+2,y,amber[5])
      dot(x-1,y-1,amber[3]);dot(x+1,y+1,amber[3])
    }else if(energy>.56){
      dot(x,y-1,amber[4]);dot(x,y+1,amber[4])
    }
    dot(x,y,energy>.47?amber[6]:amber[3])
  }
  let seed=12134
  const rnd=()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
  const levels=[
    [74,113,52,24],
    [43,81,40,20],
    [20,52,28,16],
    [6,26,15,10]
  ].map(([top,y,r,n],tier)=>{
    const arms=Array.from({length:n},(_,i)=>({
      a:tau*(i+.36*tier+.13*rnd())/n, length:rnd()*5-2,
      drop:rnd()*5-2.5,cap:.54+rnd()*.26,phase:rnd()*tau,
      kind: i%8===3&&tier<3?2:i%6===1?1:0,
      trinket:i%2===1
    }))
    return {top,y,r,n,arms}
  })
  function stand(g,yaw){
    for(let j=0;j<22*g;j++){
      const y=143-j,w=round(10+j*.18)
      const band=j<3||j>=16&&j<19
      for(let x=-w;x<=w;x++){
        const facing=Math.asin(x/w)
        const seam=sin((facing-yaw)*14)>.86
        let s=round(3.7*cos(facing+.35))
        s=max(0,s)
        const shade=j<1||j>=19?0:band?s+1:seam?max(0,s-2):s
        dot(x,y,(band?amber:plum)[shade])
      }
    }
  }
  // Each radial bough sprouts overlapping sprays. A shorter second set of
  // sprays forms the snow mantle and leaves each cobalt tip in silhouette.
  function bough(l,b,t,g,start,frost){
    const {x,z}=b
    const r=l.r+b.length, light=round(-x*.9+.4*z)
    const wave=sin(t*1.7+b.phase)
    const dy=l.y-l.top+b.drop+z*r*.135+wave*.46
    const half=r*PI/l.n
    const sway=sin(b.phase)*.7
    for(let pass=0;pass<(frost?2:1);pass++){
      const end=(pass?(b.cap+abs(x)*.135)*frost:1)*g
      for(let j=7;j>=1;j--){
        const v=j/7*end, w=half*(1.7-.75*v)*g*min(1,.1+2.75*v)
        const q=g*(1-g)*8
        const y=start+dy*(1-(1-v)**1.55)+q
        const X=r*x*v
        const slope=min(1,v*2)*(1-v)*dy*.29
        const span=w*max(.4,z)
        const tint=pass?8:4
        const lit=min(10,tint+light+(v<.42?-1:0)+(abs(x)>.89?2:0))

        const last=j===7
        for(let s=-1;s<=1;s++){
          const k=s*span*.8
          const a=X+k + (last?x*w*.35:0)+sway
          const h=y-s*x*w*.26-(s===0?-1.1:1.1) + sin(j+s+b.phase)*.95
          const size=max(1,(last?1.7:2.7)*min(1,half*.28)*g)
          const B=a-x*w*.9, Y=h-slope-2
          for(let p=-1;p<=1;p++){
            line(B+p,Y,a+p,h,pine[lit-2])
            line(B+p,Y-2,a+p,h-2,pine[lit])
          }
          oval(a,h-1,size,size+1,pine[lit-2])
          oval(a-.3,h-2,size,size,pine[lit])
          dot(a-1,h-3,pine[min(10,lit+1)])
          if(last&&!pass&&g>.75){
            line(a,h,a+x*3,h+1+abs(s),pine[lit-1])
            dot(a+x*3,h+2+abs(s),pine[lit])
          }
          if(pass && last && sin(b.phase+s)>0){
            line(a,h,a,h+1,pine[7]);dot(a,h+2,pine[9])
          }
        }
      }
    }
  }
  function garland(l,t,yaw,index){
    const lights=[]
    const loops=index===3?3:5
    const count=(5-index)*8
    const angle=i=>tau*i/count+yaw
    const pos=a=>{
      const r=l.r*.99
      const y=l.y-5+.12*r*cos(a)+3.5*sin((a-yaw)*loops+index)
      return [r*sin(a),y]
    }
    let prev=null
    for(let i=0;i<=count*4;i++){
      const a=angle(i/4)
      if(cos(a)<-.04){prev=null;continue}
      const p=pos(a)
      if(prev)line(...prev,...p,amber[3])
      prev=p
      if(i%4===0&&i<count)lights.push([p,.59+.4*sin(t*3+i*1.45+index),i%12===0])
    }
    for(const [p,k,b] of lights)lamp(...p,k,b)
  }
  function draw(ctx,t,grow,yaw,size,layers){
    if(grow<=0||size<=0)return
    pixels.fill(0)
    stand(smooth((grow-.75)/.12),yaw)
    for(let i=0;i<levels.length;i++){
      const l=levels[i]
      const fraction=clamp((grow-(3-i)*.166)/.34)
      if(!fraction)continue
      const g=smooth(fraction/.85)
      const arms=l.arms, start=round(l.top)
      for(const a of arms){
        a.x=sin(a.a+yaw)
        a.z=cos(a.a+yaw)
      }
      arms.sort((a,b)=>a.z-b.z)
      for(let y=round((l.y-l.top)*g);y>=0;y--){
        const r=l.r*y/(l.y-l.top)*.95
        line(-r,start+y,r,start+y,pine[2])
      }
      oval(0,start+g*(l.y-l.top),l.r*.91*g,l.r*.16*g,pine[1])
      if(g>.05)for(const a of arms)bough(l,a,t,g,start,layers?smooth((layers.snow-.21*(3-i))/.37):1)
      if(fraction>.74 && (!layers||layers.ornaments>.14+.18*(3-i))){
        if(!layers)garland(l,t,yaw,i)
        for(const a of arms){
          if(a.z<.22)continue
          if(!a.trinket){
            if(layers)continue
            const E=.56+.44*sin(t*2.8+a.phase)
            lamp(l.r*.94*a.x,l.y+l.r*.15*a.z+a.drop+.5,E,true)
            continue
          }
          const x=l.r*.76*a.x
          const y=l.y-12+l.r*.095*a.z+1.25*a.drop+2*(1-a.z)
          line(x,y-2,x,y+2,amber[4])
          trinket(x,y,a.kind,a.kind!==2||a.x<0?1:-1)
        }
      }
    }
    pen.putImageData(image,0,0)
    ctx.save()
    ctx.imageSmoothingEnabled=false
    ctx.drawImage(sprite,-width/(2*height),-.5-12/height,width/height,sprite.height/height)
    ctx.restore()
  }
  return {draw}
}
