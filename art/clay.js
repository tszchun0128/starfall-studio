// A little confectioner's tree. Each tier has a scalloped skirt, a separate
// rolled icing layer and a batch of hand-shaped sweets pressed into the clay.
import * as T from '../vendor/three.js';

const {cos, sin, PI, max, min, abs} = Math;
const tau = PI * 2;
const clamp = x => min(1, max(0, x));
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const point = (x=0, y=0, z=0) => new T.Vector3(x, y, z);

const cream = 0xfff6e6, red = 0xe52d43, coral = 0xff4352, gold = 0xffbb33;
const rose = 0xff859e, cocoa = 0x48231e, biscuit = 0xc77638;

// Broad, warm softbox, blue bounce and a narrow edge light. Vertex data
// includes local occlusion and the warm light spilled by nearby bulbs.
function clayMaterial() {
  return new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, frost:{value:1} },
    vertexShader: `
      attribute vec3 paint;
      attribute vec3 shading;
      varying vec3 n, dye, data, p;
      void main() {
        p = position;
        n = normalMatrix * normal;
        vec4 local = vec4(position,1.);
        #ifdef USE_INSTANCING
          n = normalMatrix * mat3(instanceMatrix) * normal;
          local = instanceMatrix * local;
        #endif
        dye = paint; data = shading;
        gl_Position = projectionMatrix * modelViewMatrix * local;
      }`,
    fragmentShader: `
      varying vec3 n, dye, data, p;
      uniform float time, frost;
      void main() {
        vec3 N = normalize(n);
        vec3 key = normalize(vec3(-.56,.80,.67));
        float diffuse = smoothstep(-.81, .96, dot(N,key));
        float facing = max(N.z,0.);
        float gloss = max(0.,dot(N,normalize(key + vec3(0.,0.,1.))));
        float rim = pow(1. - min(1.,facing), 2.5);
        vec3 shade = mix(vec3(.46,.52,.68),vec3(1.02,1.01,.99),diffuse);
        vec3 tint = data.z < -1. ? mix(dye,vec3(.965,.958,.955),frost) : dye;
        vec3 c = tint * shade;
        c += vec3(.044,.071,.103) * max(0.,N.x);
        c += vec3(.12,.145,.172) * rim;
        c += vec3(.17,.065,.025) * pow(max(0.,dot(N,normalize(vec3(.83,.58,.12)))),4.);
        c += vec3(.106,.108,.103) * (pow(gloss,10.) + .40*pow(gloss,48.));
        c *= data.x;
        c += vec3(.072,.043,.014)*pow(max(0.,-N.y),3.);
        c += data.y * vec3(.47,.23,.035);
        if(data.z > 0.) {
          float f = sin(data.z + time * 3.2)*.5+.5;
          c = mix(vec3(1.,.50,.10),vec3(1.,1.,.89),.25 + .55*facing + .19*f);
        }
        vec3 q = fract(floor(p * 620.)*vec3(.1031,.1030,.0973));
        q += dot(q, q.yzx+33.33);
        c += .018*(fract((q.x+q.y)*q.z)-.5);
        gl_FragColor = sRGBTransferEOTF(vec4(clamp(c,0.,1.),1.));
        #include <colorspace_fragment>
      }`
  });
}

function frame(x=0, y=0, z=0, rx=0, ry=0, rz=0) {
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z);
}

// Combine the little pieces after sculpting so the tree needs only nine draws.
class Batch {
  pos = []; normals = []; paint = []; shade = []; index = [];
  add(g, matrix, color, ao=1, light=0) {
    const {position, normal} = g.attributes;
    const start = this.pos.length/3, v = point(0,0,0);
    for(let i=0; i<position.count; ++i) {
      v.fromBufferAttribute(position,i).applyMatrix4(matrix);
      this.pos.push(v.x,v.y,v.z);
      const k = typeof color === 'function' ? color(i) : color;
      this.paint.push((k>>16)/255, ((k>>8)&255)/255, (k&255)/255);
      const occlusion = typeof ao === 'function' ? ao(v,i) : ao;
      this.shade.push(occlusion,0,light);
      v.fromBufferAttribute(normal,i).transformDirection(matrix);
      this.normals.push(v.x,v.y,v.z);
    }
    for(const i of g.index.array) this.index.push(i+start);
  }
  mesh(material) {
    const g = new T.BufferGeometry();
    for(const [key,array] of Object.entries({position:this.pos, normal:this.normals,
      paint:this.paint,shading:this.shade})) {
      g.setAttribute(key,new T.Float32BufferAttribute(array,3));
    }
    g.setIndex(this.index);
    return new T.Mesh(g,material);
  }
  ball(matrix, color, x,y,z, rx,ry=rx,rz=rx, turn=0, bulb=0) {
    const m = matrix.clone().multiply(frame(x,y,z,0,0,turn));
    const g = new T.SphereGeometry(1,rx>.018 ? 20 : 12,rx>.018 ? 14 : 8);
    g.scale(rx,ry,rz);
    this.add(g,m,color,1,bulb);
  }
}

// A snowball pressed out of the same warm icing as the tree. Seat the eyes,
// blush and coal smile on the curved surface so they turn with the head.
export function claySnowball() {
  const b = new Batch(), base = frame(), radius = .83;
  const mint = 0x26bf9b;
  b.add(new T.SphereGeometry(radius, 56, 40), base, 0xfffaf0, p => {
    const ear = Math.max(0, (abs(p.x) - .61) * 4);
    const nose = Math.max(0, 1 - Math.hypot(p.x, p.y + .13) * 4);
    return 1 - .19 * ear - .18 * nose;
  });
  b.add(new T.TorusGeometry(.848,.079,14,52,PI), base, mint);
  const surface = (x,y) => Math.sqrt(radius*radius - x*x - y*y);
  for (const side of [-1,1]) {
    b.ball(base, red, side*.816, .005, 0, .205, .31, .292);
    b.ball(base, coral, side*.928, .005, 0, .125, .232, .222);
    b.ball(base, gold, side*1.027, .005, 0, .042, .102, .102);
    const x = side*.275, z = surface(x,.084);
    b.ball(base, cocoa, x, .084, z, .078, .096, .064);
    b.ball(base, cream, x-.017, .115, z+.06, .02);
    b.ball(frame(side*.423,-.107,surface(.423,.107),.15,side*.54),
      rose, 0,0,0, .133,.075,.028);
  }
  for (let i=-2; i<=2; i++) {
    const x=i*.12, y=-.36+.026*i*i;
    b.ball(base,cocoa,x,y,surface(x,y),.035);
  }
  // Tapered carrot with a soft, rolled tip.
  const carrot = new T.LatheGeometry([[0,0],[.106,0],[.122,.05],[.11,.132],
    [.067,.276],[.046,.312],[.024,.328],[0,.332]].map(([x,y]) => new T.Vector2(x,y)),24);
  b.add(carrot, frame(0,-.086,.79,PI*.55,-.38), 0xff8323);
  return b.mesh(clayMaterial());
}

// Closed horizontal rings, traversed from bottom to top.
function shell(around, rows, fn) {
  const pos = [], indices=[];
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<around;i++) {
      const a = i*tau/around;
      const [radius,y] = fn(a,j/rows,j);
      pos.push(radius*sin(a), y, radius*cos(a));
      if(j!==rows) {
        const l=j*around+i, r=j*around+(i+1)%around;
        indices.push(l,r,l+around,r,r+around,l+around);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function planter(b) {
  const profile = [[0,0],[.092,0],[.103,.004],[.108,.011],[.121,.134],[.118,.148],[0,.149]];
  b.add(shell(56,6,(_,u,j)=>profile[j]),frame(),red, v=>.64+.36*sin(PI*v.y/.14));
  for(const [radius,y,width,color] of [[.121,.132,.014,cream],[.118,.088,.004,gold],
    [.109,.021,.004,gold]]) {
    b.add(new T.TorusGeometry(radius,width,10,54),frame(0,y,0,PI/2),color);
  }
  for(let i=0;i<14;i++) {
    const a=i*tau/14;
    b.ball(frame(),cream,.112*sin(a),.054,.112*cos(a),.006);
  }
}

function bow(b,m) {
  for(const side of [-1,1]) {
    b.ball(m,red,.023*side,-.029,0,.013,.034,.010,.49*side);
    b.ball(m,coral,.032*side,.005,.007,.030,.025,.016,.34*side);
    b.ball(m,red,.021*side,.002,.016,.016,.005,.008,.18*side);
  }
  b.ball(m,red,0,0,.016,.016,.020,.015);
  b.ball(m,coral,0,.001,.019,.014,.018,.014);
}

function gingerbread(b,m) {
  const ball = (...args) => b.ball(m,...args);
  for(const d of [-1,1]) {
    ball(biscuit,d*.019,-.036,0,.014,.028,.013,d*.46);
    ball(biscuit,d*.029,.002,0,.026,.012,.012,d*.22);
    ball(cream,d*.037,.004,0,.003,.0128,.0128,d*.22);
    ball(cream,d*.025,-.048,0,.0135,.003,.0126,d*.46);
  }
  ball(biscuit,0,-.012,0,.025,.030,.016);
  ball(biscuit,0,.034,0,.033,.031,.019);
  for(const d of [-1,1]) {
    ball(cocoa,d*.011,.038,.0175,.0039);
    ball(rose,d*.018,.029,.0155,.005,.003,.0025);
  }
  const smile = new T.QuadraticBezierCurve3(point(-.008,.030,.0185),point(0,.020,.019),point(.008,.030,.0185));
  b.add(new T.TubeGeometry(smile,10,.0019,6,false),m,cocoa);
  ball(cream,0,.006,.009,.021,.004,.009);
  ball(red,0,-.006,.015,.005);
  ball(red,0,-.021,.015,.005);
}

function candyCane(b,m) {
  // Twist the radial samples of a bent tube to form continuous candy stripes.
  const path = new T.CurvePath();
  path.add(new T.LineCurve3(point(-.020,-.063,0),point(-.020,.029,0)));
  path.add(new T.CubicBezierCurve3(point(-.020,.029,0),point(-.020,.062,0),
    point(.024,.062,0),point(.024,.029,0)));
  const around=16, rows=96;
  const g = shell(around,rows,(a,u) => [.011,u]);
  for(let j=0;j<=rows;j++) {
    const u=j/rows, c=path.getPointAt(u), dir=path.getTangentAt(u);
    for(let i=0;i<around;i++){
      const a=tau*(i/around-u*4.8);
      g.attributes.position.setXYZ(j*around+i,c.x+.011*dir.y*sin(a),c.y-.011*dir.x*sin(a),.011*cos(a));
    }
  }
  g.computeVertexNormals();
  b.add(g,m,i=>i%around<8 ? cream : red);
  for(const u of [0,1]) {
    const p=path.getPointAt(u);
    b.ball(m,cream,p.x,p.y,0,.011);
  }
}

function bauble(b,m,color) {
  const r = color===gold ? .031 : .035;
  b.ball(m,0xe69937,0,r,0,.010,.009,.010);
  b.ball(m,color,0,0,0,r,r,r);
  b.ball(m,cream,-r*.40,r*.45,r*.79,.0055,.007,.0025,-.6);
}

const tiers = [
  {r:.388, y:-.376, lobes:13, green:0x29a987, jewels:[rose,'c',gold,'g',red,'b',gold]},
  {r:.312, y:-.197, lobes:11, green:0x37be92, jewels:[red,'b',rose,'c',gold]},
  {r:.239, y:-.016, lobes:9, green:0x48c99b, jewels:[gold,'c','b',red]},
  {r:.164, y:.166, lobes:7, green:0x5ad6a1, jewels:[gold,'b',rose]}
];

function makeTier(k,material) {
  const tier=tiers[k], crown=k===3;
  const fir=new Batch(), sweets=new Batch(), glaze=new Batch();
  const lobes=tier.lobes, phase=1.47*k;
  // h is measured along the profile before adding the scallops.
  function surface(a,h) {
    const v=max(0,h-.045);
    const scallop=(.5+.5*cos(a*lobes+phase))**1.45;
    const fade=1-smooth((h-.019)/.14);
    const dent=fade*scallop;
    const bend=min(0,h-.045)/.045;
    const base=tier.r-.045*(1-cos(bend));
    let r=(crown ? base * max(0, 1-(v/.289)**1.6)**.74 : base-v*v*5.8)-.022*dent;
    r+=.002*sin(3*a+phase)*(1-h/.30);
    const y=.045+.045*sin(bend)+v+.044*dent+.0035*sin(4*a+1.4*k)*(1-h/.30);
    return [max(.0001,r),y];
  }
  const around=lobes*10;
  const lower=shell(around,24,(a,t,j)=>{
    const [r,y]=surface(a,-.026+(crown ? .231 : .20)*t);
    return j===0 ? [.001,.017] : [r,y];
  });
  fir.add(lower,frame(),tier.green,v=>.71+.29*smooth((v.y-.016)/.043)-.36*smooth((v.y-.092)/.049));

  const icing=shell(around,18,(a,t,j)=>{
    const edge=(crown ? .161 : .119)-.014*cos((lobes-1)*a+phase)-.009*sin(3*a-1.7*k);
    const arc=min(PI/2,(j-3)*PI/6);
    const h=edge+(j<6 ? .015*(1-cos(arc)) : .015+(j-6)/12*((crown ? .333 : .214)-edge-.015));
    const [r,y]=surface(a,h);
    if(j===18) return [.0001,crown ? .334 : .216];
    const extra=j<6 ? .015*sin(arc) : .015*(1-smooth((j-6)/12));
    return [r+extra,y];
  });
  glaze.add(icing,frame(),tier.green,v=>crown ? .94 : .96-.39*smooth((v.y-.126)/.063),-2);

  
  const count=tier.jewels.length*2;
  for(let i=0;i<count;i++) {
    const a=tau*(i-(count/2-1)/2)/count;
    const kind=tier.jewels[i%(count/2)];

    const h=(crown ? .145 : .091)+.023*sin(2.7*i+.9*k);
    const tilt=kind==='c' ? ((i+k)%2 ? .49 : -.47) : .28*sin(4*i-.6*k);
    const [r,y]=surface(a,h);
    const d=r+(typeof kind==='number' ? .010 : .012);
    const center = point(d*sin(a),y,d*cos(a));
    const m=frame(center.x,y,center.z,crown ? -.34 : -.39,a,tilt);
    if(kind==='b') continue;
    else if(kind==='g') gingerbread(sweets,m);
    else if(kind==='c') candyCane(sweets,m);
    else bauble(sweets,m,kind);

  }

  return [fir.mesh(material),sweets.mesh(material),glaze.mesh(clayMaterial())];
}

export function createTree() {
  const group=new T.Group(), tree=new T.Group(), material=clayMaterial();
  group.add(tree);
  const pot=new Batch();
  planter(pot);
  const base=pot.mesh(material);
  base.position.y=-.5;
  tree.add(base);
  const layers=tiers.map(({y},i)=>{
    const pivot=new T.Group(), [branches,ornaments,glaze]=makeTier(i,material);
    pivot.position.y=y;
    pivot.add(branches,ornaments,glaze);
    tree.add(pivot);
    return {pivot,ornaments,glaze,y};
  });

  function update(t,grow,yaw,layersState) {
    tree.rotation.y=yaw;
    material.uniforms.time.value=t;
    base.visible=grow>.79;
    base.scale.setScalar(max(.0001,smooth((grow-.79)/.17)));
    for(const [i,{pivot,ornaments,glaze,y}] of layers.entries()) {
      const p=clamp((grow-(3-i)*.185)/.38);
      pivot.visible=p>0;
      const wobble=sin(PI*p)*sin(2*PI*p);
      const rise=smooth(p/.69);
      pivot.scale.set(max(.001,rise-.122*wobble),max(.001,rise+.14*wobble),max(.001,rise-.122*wobble));
      pivot.position.y=y+(i===3?.327:.231)*(1-rise)+.012*wobble;
      pivot.rotation.z=.11*wobble*(i%2 ? 1 : -1)+.007*sin(t*1.65+i*.55);
      const ornamentsIn=layersState?smooth((layersState.ornaments-(3-i)*.16)/.4):1;
      glaze.material.uniforms.frost.value=layersState?smooth((layersState.snow-(3-i)*.16)/.5):1;
      ornaments.scale.setScalar(.74+.26*ornamentsIn+.045*sin(PI*ornamentsIn));
      ornaments.visible=p>.38 && ornamentsIn>.01;
    }
  }
  update(0,1,0);
  return {group,update};
}

// Radius at a height in screen-space tree coordinates. The same four
// scalloped skirt profiles are used to seat lights and ornaments.
export function clayRadius(y) {
  let r=0
  for(const [i,level] of tiers.entries()){
    const h=-y-level.y
    if(h<-.012)continue
    const v=max(0,h-.045)
    const width=i===3?level.r*max(0,1-(v/.289)**1.6)**.74:level.r-v*v*5.8
    r=max(r,width*smooth((h+.012)/.047))
  }
  return max(0,r)
}

// Identical pigment and studio lighting for the held, airborne and attached
// pieces. Instancing keeps even a full coil of bulbs to a few draw calls.
export function clayDecorations(){
  const group=new T.Group(), material=clayMaterial(), meshes=[]
  const tmp=new T.Object3D()
  let screenHeight=0
  function instances(batch,capacity){
    const mesh=new T.InstancedMesh(batch.mesh(material).geometry,material,capacity)
    mesh.frustumCulled=false
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.count=0
    group.add(mesh)
    meshes.push(mesh)
    return mesh
  }
  function put(mesh,x,y,z,rx,ry,rz,s){
    if(s<.001 || mesh.count>=mesh.instanceMatrix.count)return
    tmp.position.set(x,screenHeight-y,z)
    tmp.rotation.set(rx,ry,rz,'YXZ')
    tmp.scale.setScalar(s)
    tmp.updateMatrix()
    mesh.setMatrixAt(mesh.count++,tmp.matrix)
    mesh.instanceMatrix.needsUpdate=true
  }
  const b=new Batch()
  bow(b,frame())
  const bows=instances(b,16)

  // Plump five-point stars with rolled edges, shaped like a clay cookie.
  const starsBatch=new Batch()
  const shape=new T.Shape()
  const outline=Array.from({length:10},(_,i)=>{
    const r=i%2?.245:.48
    return new T.Vector2(sin(PI*i/5)*r,cos(PI*i/5)*r)
  })
  outline.forEach((v,i)=>{
    const u=v.clone().lerp(outline[(i+9)%10],.26)
    const w=v.clone().lerp(outline[(i+1)%10],.26)
    if(i)shape.lineTo(u.x,u.y)
    else shape.moveTo(u.x,u.y)
    shape.quadraticCurveTo(v.x,v.y,w.x,w.y)
  })
  shape.closePath()
  const cookie=new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelThickness:.099,bevelSize:.064,bevelSegments:7,curveSegments:6})
  cookie.translate(0,0,-.0375)
  cookie.setIndex(Array.from({length:cookie.attributes.position.count},(_,i)=>i))
  starsBatch.add(cookie,frame(),0xffbf35)
  starsBatch.ball(frame(),0xffeb98,-.11,.086,.137,.048,.021,.006,.55)
  const stars=instances(starsBatch,20)
  const bulbs=[0xffc145,0xff6476,0xfff0b5,0xffa85e].map(tint=>{
    const bulb=new Batch()
    bulb.ball(frame(),0xbc7438,0,-.23,0,.37,.34,.37)
    bulb.ball(frame(),tint,0,-1,0,.84,.88,.84)
    bulb.ball(frame(),0xfff8df,-.32,-.65,.699,.162,.185,.073,-.53)
    return instances(bulb,100)
  })
  // Two flexible tubes, one for the settling helix and one for the free end.
  const cords=[640,24].map(cap=>{
    const sides=7
    const tube=new Batch()
    for(let i=0;i<cap;i++){
      for(let j=0;j<sides;j++){
        const k=i*sides+j, next=i*sides+(j+1)%sides
        tube.pos.push(0,0,0);tube.normals.push(0,0,1)
        tube.paint.push(.99,.73,.24);tube.shade.push(1,0,0)
        if(i)tube.index.push(k-sides,next-sides,k,k,next-sides,next)
      }
    }
    const mesh=tube.mesh(material)
    mesh.frustumCulled=false
    mesh.material.side=T.DoubleSide
    group.add(mesh)
    return mesh
  })
  function cord(points,thickness,wound=false){
    const mesh=cords[+!wound], g=mesh.geometry
    if(points.length<2)return
    mesh.visible=true
    const {position,normal}=g.attributes
    for(let i=0;i<points.length;i++){
      const v=points[i],a=points[max(0,i-1)],b=points[min(i+1,points.length-1)]
      const axis=point(b.x-a.x,a.y-b.y,(b.depth||0)-(a.depth||0)).normalize()
      const e1=point().crossVectors(axis,wound?point(0,1,0):point(0,0,1)).normalize()
      const e2=point().crossVectors(axis,e1)
      for(let j=0;j<7;j++){
        const n=e1.clone().multiplyScalar(cos(j*tau/7)).addScaledVector(e2,sin(j*tau/7))
        normal.setXYZ(i*7+j,n.x,n.y,n.z)
        position.setXYZ(i*7+j,v.x+n.x*thickness,screenHeight-v.y+n.y*thickness,(v.depth??screenHeight*.85)+n.z*thickness)
      }
    }
    g.setDrawRange(0,(points.length-1)*42)
    position.needsUpdate=normal.needsUpdate=true
  }
  return {
    group,cord,
    start(h,time){
      material.uniforms.time.value=time
      screenHeight=h
      for(const mesh of meshes)mesh.count=0
      for(const mesh of cords)mesh.visible=false
    },
    lamp(x,y,z,i,r,lean){
      put(bulbs[i%bulbs.length],x,y,z??screenHeight*.85,0,0,-lean,r*1.65)
    },
    ornament(p){
      const z=p.depth??(screenHeight*.82+p.z*60)
      put(p.bow?bows:stars,p.x,p.y,z,p.pitch,p.turn,-p.rotation,p.width*(p.bow?8.5:1.1)*p.alpha)
    },
    topper(x,y,r,tilt,turn){
      put(stars,x,y,screenHeight,.11,turn,-tilt,r*2.08)
    }
  }
}
