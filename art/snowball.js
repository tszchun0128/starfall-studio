import * as T from '../vendor/three.js'

// A hand-packed snowball. Blend little rounded clumps into the silhouette
// but leave a smooth patch of powder on the front for the crystal.
const {sin,cos,PI,max,sqrt}=Math
const drifts=[
  [-.68,.32,.19,.28],[-.29,.65,.17,.33],[.13,.75,.05,.24],
  [.57,.47,.08,.30],[.73,-.05,.19,.255],[.46,-.56,.07,.30],
  [-.05,-.71,.05,.26],[-.56,-.48,.13,.27],[-.79,-.07,0,.205],
  [-.46,.54,.44,.217],[.49,.52,.39,.24],[.62,-.27,.47,.22]
]

function packedSnow(){
  const shape=new T.SphereGeometry(1,112,80)
  shape.rotateY(-PI*.5)
  const p=shape.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    let r=.92
    for(const [a,b,c,radius] of drifts){
      const h=a*x+b*y+c*z
      const d=radius*radius-a*a-b*b-c*c+h*h
      if(d<=0 || h<=0)continue
      const extent=h+sqrt(d)
      const w=max(0,.17-Math.abs(extent-r))
      r=max(r,extent)+w*w/.68
    }
    p.setXYZ(i,x*r,y*r,z*r)
  }
  shape.computeVertexNormals()
  return shape
}

function porcelain(ice){
  return new T.ShaderMaterial({
    defines:ice?{CRYSTAL:1}:{},
    vertexShader:`
      varying vec3 N,P;
      void main(){
        N=normalMatrix*normal;
        P=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 N,P;
      float lineDist(vec2 p,vec2 a,vec2 b){
        vec2 d=b-a;
        return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));
      }
      float crystal(vec2 p){
        float a=mod(atan(p.x,p.y)+.523599,1.047198)-.523599;
        vec2 q=vec2(abs(sin(a)),cos(a))*length(p);
        return min(lineDist(q,vec2(0.),vec2(0.,.575))-.056,
                   lineDist(q,vec2(0.,.305),vec2(.158,.448))-.047);
      }
      void main(){
        vec3 n=normalize(N);
        vec3 light=normalize(vec3(-.58,.82,.57));
        float key=dot(n,light);
        float rim=pow(1.-clamp(n.z,0.,1.),2.4);
        float soft=pow(max(0.,dot(n,normalize(vec3(-.36,.48,1.)))),8.);
        #ifdef CRYSTAL
          vec3 col=mix(vec3(.53,.71,.94),vec3(1.,1.,.99),smoothstep(-.9,.46,key));
          col+=vec3(.13,.13,.11)*soft;
        #else
          vec3 col=mix(vec3(.35,.50,.84),vec3(.72,.88,1.),smoothstep(-.85,.38,key));
          col=mix(col,vec3(.98,1.,1.),smoothstep(.30,1.,key));
          col+=vec3(.047,.024,.01)*soft;
          col+=vec3(.08,.125,.105)*pow(max(0.,dot(n,normalize(vec3(.9,.24,.16)))),4.);
          col+=vec3(.14,.09,.054)*pow(max(0.,-n.y),4.);
          if(P.z>.53){
            float shadow=crystal(P.xy+vec2(-.024,.042));
            float edge=crystal(P.xy);
            col*=1.-vec3(.35,.255,.095)*(1.-smoothstep(-.025,.067,shadow));
            col*=1.-vec3(.21,.14,.045)*(1.-smoothstep(-.026,.055,edge));
          }
        #endif
        col=mix(col,vec3(.92,.99,1.),rim*.82);
        gl_FragColor=vec4(clamp(col,0.,1.),1.);
      }`
  })
}

// A six-armed relief follows the curvature of the ball. Bending the rounded
// strokes individually keeps their sides visible as the ball turns.
function snowflake(){
  const positions=[],normals=[],indices=[]
  function stroke(a,x0,y0,x1,y1,r){
    const dy=y1-y0,dx=x1-x0
    const piece=new T.CapsuleGeometry(r,Math.hypot(dx,dy),6,16)
    piece.rotateZ(-Math.atan2(dx,dy))
    piece.translate((x0+x1)*.5,(y0+y1)*.5,0)
    piece.rotateZ(a)
    const {position:p,normal:n}=piece.attributes,start=positions.length/3
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i)
      const z=sqrt(.92*.92-x*x-y*y)
      positions.push(x,y,z+.022+p.getZ(i))
      normals.push(n.getX(i)+x*n.getZ(i)/z,n.getY(i)+y*n.getZ(i)/z,n.getZ(i))
    }
    for(const j of piece.index.array)indices.push(start+j)
  }
  for(let i=0;i<6;i++){
    const a=i*PI/3
    stroke(a,0,0,0,.575,.056)
    for(const sign of [-1,1])stroke(a,0,.305,sign*.158,.448,.047)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  geo.setIndex(indices)
  return geo
}

export function createBall(){
  const group=new T.Group()
  group.add(new T.Mesh(packedSnow(),porcelain(false)),new T.Mesh(snowflake(),porcelain(true)))
  return group
}

export function ballPose(s,still){
  if(still)return {pitch:-.08,yaw:.15,roll:.08}
  const held=s.phase==='held'
  const tx=held?(s.x-s.homeX)/s.w:0,ty=held?(s.y-s.homeY)/s.h:0
  return {
    pitch:-.08+.135*cos(s.t*.94)+ty*.64,
    yaw:.33*sin(s.t*1.13)+tx*.85,
    roll:.11+.12*sin(s.t*.75)-tx*.6
  }
}
