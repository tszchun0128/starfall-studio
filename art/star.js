import * as T from '../vendor/three.js'
import {paintedDetails} from './watercolor.js'

// A rounded five-lobed solid. Interpolate from the front crown to the lip,
// around the bevel and back to the rear crown for a continuous specular rim.
export function goldStar() {
  const profile = new T.Shape()
  const tips = Array.from({length:10}, (_,i) => {
    const r = (i % 2 ? .495 : 1.08)
    return new T.Vector2(Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r)
  })
  for (let i=0;i<10;i++) {
    const v = tips[i], r = i%2 ? .21 : .185
    const a = v.clone().lerp(tips[(i+9)%10], r)
    const b = v.clone().lerp(tips[(i+1)%10], r)
    if (i) profile.lineTo(a.x,a.y)
    else profile.moveTo(a.x,a.y)
    profile.quadraticCurveTo(v.x,v.y,b.x,b.y)
  }
  profile.closePath()
  const ring = profile.getSpacedPoints(300).slice(0,-1)
  const geom = new T.BufferGeometry()
  const vertices=[], elements=[], count=ring.length
  for(let j=0; j<=64; j++) {
    const angle=Math.PI * (.0001+.9998*j/64)
    const a=Math.sin(angle)
    for(let i=0; i<count; i++){
      const v=ring[i]
      const tangent = ring[(i+2)%count].clone().sub(ring[(i+count-2)%count]).normalize()
      const bevel = Math.sqrt(1-a*a)*.055*a
      const z=Math.cos(angle)
      vertices.push(a*v.x+tangent.y*bevel, a*v.y-tangent.x*bevel, z*(.31-.12*a*a*v.length())*(.96-.24*a*a))
      if(j>0){
        const k=(j-1)*count+i, n=(j-1)*count+(i+1)%count
        elements.push(k,n,k+count,n,n+count,k+count)
      }
    }
  }
  geom.setIndex(elements)
  geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geom.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec3 N,P;
      void main(){
        N=normalMatrix*normal;
        P=position;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N,P;
      void main(){
        vec3 n = normalize(N);
        if(n.z < 0.) n = -n;
        vec3 r=reflect(vec3(0.,0.,-1.),n);
        float light=dot(n,normalize(vec3(-.45,.84,.72)));
        float high=max(dot(n,normalize(vec3(-.32,.55,1.))),0.);
        float rim=pow(1.-max(n.z,0.),2.);
        vec3 col=mix(vec3(1.,.46,.012),vec3(1.,.87,.23),smoothstep(-.12,.85,light+P.y*.26));
        col+=vec3(.21,.14,.16)*pow(high,8.);
        col+=vec3(.54,.46,.58)*pow(high,48.);
        float streak = r.y - r.x*.34;
        col+=vec3(.48,.44,.58)*smoothstep(.93,1.,streak);
        col-=vec3(.06,.18,.04)*smoothstep(-.6,-.87,streak);
        col+=vec3(.7,.7,.35)*pow(max(0.,dot(r,normalize(vec3(.9,-.75,.18)))),28.);
        col=mix(col,vec3(1.,.96,.65),smoothstep(.07,.6,rim));
        col+=vec3(.15,.12,.14)*pow(1.-n.z,3.);
        gl_FragColor=vec4(col,1.);
      }`
  })
  return new T.Mesh(geom,mat)
}

export function starPath(ctx,x,y,r) {
  ctx.beginPath()
  for(let i=0;i<10;i++){
    let a=i*Math.PI/5,rr=r*(i%2?.5:1)
    ctx.lineTo(x+rr*Math.sin(a),y-rr*Math.cos(a))
  }
  ctx.closePath()
}

const pixelStar=[
  '       1       ',
  '      131      ',
  '      131      ',
  '     13331     ',
  '111113333311111',
  ' 1333333333321 ',
  '  13333333321  ',
  '   133333321   ',
  '   133333321   ',
  '   133333321   ',
  '  13332222221  ',
  '  13221112221  ',
  '  1211   1121  ',
  '  11       11  ',
]
export function flatStar(ctx,key,x,y,r,tilt,t) {
  ctx.save()
  ctx.translate(x,y)
  ctx.rotate(tilt)
  if(key==='watercolor'){
    ctx.drawImage(paintedDetails().star,-1.15*r,-1.15*r,2.3*r,2.3*r)
  }else if (key==='pixel'||key==='ascii') {
    const step=r/7.5
    ctx.font='900 '+step*1.15+'px Menlo,monospace'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    for(let j=0;j<pixelStar.length;j++){
      for(let i=0;i<15;i++){
        const v=+pixelStar[j][i]
        if(!v)continue
        ctx.fillStyle=v===1?'#fff8c6':v===2?'#ffa032':'#ffda48'
        if(key==='pixel')ctx.fillRect((i-7.5)*step,(j-7)*step,step+.6,step+.6)
        else ctx.fillText(v===1?'*':v===2?'+':Math.sin(j*i+t*2)>.73?'#':'+',(i-7)*step,(j-6.5)*step)
      }
    }
  }else{
    const g=ctx.createLinearGradient(0,-r,0,r)
    g.addColorStop(0,'#fffcc4')
    g.addColorStop(.42,'#ffde64')
    g.addColorStop(1,'#ff9d24')
    ctx.fillStyle=g
    ctx.lineWidth=r*.11
    ctx.lineJoin='round'
    ctx.strokeStyle=g
    starPath(ctx,0,0,.95*r)
    ctx.stroke();ctx.fill()
  }
  ctx.restore()
}
