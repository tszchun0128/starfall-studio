import * as THREE from '../vendor/three.js'

// Each part is baked in tree space. All of a branch's vertices share its
// emergence time and pivot, so the whole tree fits into five draw calls.
const tau = 2 * Math.PI
const { sin, cos, max, min } = Math
const scale = (v, n) => v.map(x => x * n)
const mix = (a, b, t) => a.map((x, i) => x + t * (b[i] - x))
const polar = (a, r, h, w = 0) => [sin(a)*r + cos(a)*w, h - .5, cos(a)*r - sin(a)*w]

class Batch {
  position = []
  normal = []
  pigment = []
  timing = []
  indices = []

  start(h, offset = 0, pivot = h) {
    this.delay = min(.809, max(.001, (1-h) * .825 + offset))
    this.pivot = pivot - .5
  }

  vertex(p, normal, pigment) {
    this.position.push(...p)
    this.normal.push(...normal)
    this.pigment.push(...pigment)
    this.timing.push(this.delay, this.pivot)
    return this.position.length/3 - 1
  }

  // Stitch two adjacent rows of a curved surface.
  stitch(start, width) {
    for(let i = start; i < start + width - 1; i++) {
      this.indices.push(i, i + width, i+1, i + width, i+1, i+width+1)
    }
  }

  mesh(uniforms, vertexShader, fragmentShader, extra = {}) {
    const g = new THREE.BufferGeometry()
    for (const key of ['position','normal','pigment','timing']) {
      g.setAttribute(key, new THREE.Float32BufferAttribute(this[key], key === 'timing' ? 2 : 3))
    }
    g.setIndex(this.indices)
    const material = new THREE.ShaderMaterial({
      uniforms, vertexShader, fragmentShader, side: THREE.DoubleSide, ...extra
    })
    return new THREE.Mesh(g, material)
  }
}

function ellipsoid(batch, center, size, color, sides, stacks) {
  for(let i = 0; i <= stacks; ++i) {
    const lat = Math.PI*(i/stacks - .5)
    for(let j = 0; j <= sides; ++j) {
      const lon = tau * j/sides
      const n = [cos(lat)*sin(lon), sin(lat), cos(lat)*cos(lon)]
      const p = n.map((v, k) => center[k]+size[k]*v)
      const v = batch.vertex(p, n, color)
      if (j === 0 && i > 0) batch.stitch(v-sides-1,sides+1)
    }
  }
}

function cylinder(batch, [x,y,z], r, topR, height, color, sides) {
  for(let level=0; level<=1; level++) {
    const radius = level ? topR : r
    for(let j=0; j<=sides; j++) {
      const a = j/sides*tau
      const n = [sin(a), .14, cos(a)]
      const p = [x+n[0]*radius, y + level*height, z+n[2]*radius]
      const i = batch.vertex(p, n, color)
      if (level && !j) batch.stitch(i-sides-1, sides+1)
    }
  }
}

const emerging = /* glsl */ `
  uniform float time;
  uniform float growth;
  attribute vec3 pigment;
  attribute vec2 timing;
  varying vec3 dye;
  varying vec3 N;
  varying float progress;

  vec3 growBranch(){
    float g = clamp((growth-timing.x)*5.25,0.,1.);
    progress = g;
    float spring = 1.-pow(1.-g,3.)*(1.-3.8*g);
    vec3 pivot = vec3(0,timing.y,0);
    vec3 p = mix(pivot,position,spring);
    float rise = p.y + .5;
    p.x += .003*rise*sin(2.*rise+1.75*time);
    p.y += .002*length(p.xz)*sin(1.61*time + 9.*p.y + 6.*p.z);
    return p;
  }
`
const vertex = emerging + /* glsl */ `
  void main(){
    vec3 p = growBranch();
    dye = pigment;
    N = normalMatrix * normal;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
  }
`

// Colours here are artist-selected display values. Convert back to linear
// before Three's output transform so offscreen renders work too.
const finish = /* glsl */ `
    gl_FragColor = sRGBTransferEOTF(vec4(col,1.));
    #include <colorspace_fragment>
  }
`
const fir = /* glsl */ `
  varying vec3 N;
  varying vec3 dye;
  void main(){
    vec3 n = normalize(N);
    float key = dot(n,vec3(-.62,.74,.25));
    float sky = max(dot(n,vec3(.81,.45,-.39)),0.);
    vec3 col = dye*(.79+.37*key);
    col += sky*vec3(.016,.08,.105)*smoothstep(.09,.25,dye.g);
    col += vec3(.065,.055,.006)*max(0.,key)*smoothstep(.23,.49,dye.g);
` + finish
const snow = /* glsl */ `
  varying vec3 N;
  varying vec3 dye;
  void main(){
    vec3 n = normalize(N);
    float key = dot(n,vec3(-.44,.84,.31));
    vec3 col = mix(vec3(.20,.35,.55),vec3(.72,.86,.99),smoothstep(-.68,.65,key));
    col += .24 * smoothstep(.6,1.,key) * vec3(1.,.69,.4);
    col += .08 * pow(1.-abs(n.z),3.) * vec3(.5,.85,1.);
    col *= dye;
` + finish

// Reflections move across the baubles in camera space as they swing into view.
const glass = /* glsl */ `
  varying vec3 N;
  varying vec3 dye;
  void main(){
    vec3 n = normalize(N);
    float sun = max(0.,dot(n,vec3(-.54,.76,.37)));
    float rim = pow(1.-abs(n.z),1.8);
    float band = smoothstep(-.31,.19,n.y);
    vec3 col = dye*(.46+.35*band+.43*sun+.12*n.x);
    col += dye*vec3(.43,.29,.13)*exp(-26.*(n.y+.54)*(n.y+.54));
    col += (.1+.45*rim)*dye;
    col += vec3(.61,.78,1.)*.28*rim;
    float spark = max(0.,dot(n,normalize(vec3(-.44,.56,.69))));
    col += vec3(1.,.74,.48)*(.38*pow(spark,12.)+1.53*pow(spark,116.));
    col += vec3(1.,.87,.57)*pow(max(0.,dot(n,vec3(-.07,.66,.747))),350.);
    col += vec3(1.,.73,.29)*pow(max(0.,dot(n,vec3(.66,-.31,.684))),148.);
    col += vec3(.83,.92,1.)*.68*pow(max(0.,dot(n,vec3(.80,.50,.329))),37.);
` + finish

const lightVertex = emerging + /* glsl */ `
  varying vec2 corner;
  varying float glint;
  void main(){
    vec3 p = growBranch();
    corner = normal.xy;
    float wave = time*(2.4+.9*pigment.x)+pigment.y;
    float pulse = .5+.5*sin(wave);
    glint = pow(pulse,6.)*pigment.z;
    dye = mix(vec3(1.,.54,.10), vec3(1.,.84,.48),pigment.x)*(.72+.28*pulse);
    vec4 view = modelViewMatrix * vec4(p,1.);
    float unit = length(modelViewMatrix[0].xyz);
    view.xy += unit * corner * normal.z * min(1.,progress*1.7) * (.95+.10*pulse);
    view.z += .014 * unit;
    gl_Position = projectionMatrix * view;
  }
`
const lightFragment = /* glsl */ `
  varying vec3 dye;
  varying vec2 corner;
  varying float glint;
  void main(){
    vec2 q = abs(corner);
    float d = length(q);
    float glow = max(0.,1.-d);
    float rays = exp(-152.*min(q.x,q.y))*glint*glow*glow;
    vec3 col = dye*(.65*exp(-4.8*d)*glow + 1.3*exp(-17.*d));
    col += vec3(1.,.95,.77)*(.96*(1.-smoothstep(.034,.093,d))+rays*1.65);
    gl_FragColor = vec4(col,clamp(max(col.r,col.g)*.42,0.,1.));
  }
`

function fairy(batch, p, radius, hue, phase, sparkle) {
  const style = [hue, phase, sparkle]
  for (const x of [-1, 1]) {
    const v = batch.vertex(p, [x,-1,radius], style)
    batch.vertex(p, [x, 1,radius], style)
    if(x===1) batch.stitch(v-2,2)
  }
}

export function createTree() {
  let seed = 819
  const random = (lo = 0, hi = 1) => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return lo + (hi - lo) * seed/4294967296
  }
  const firs = new Batch(), drifts = new Batch(), jewels = new Batch(), lights = new Batch()
  const string = new Batch()
  const gold = [.98,.68,.235]
  const ruby = [1.,.059,.117]
  const pine = [.038,.24,.185]
  const radius = h => .374 * Math.pow(max(0, (.99-h)/.85),.924)

  firs.start(0,0,0)
  cylinder(firs, [0,-.5,0],.039,.019,.19,[.315,.155,.093],20)

  // One spray of needles. The spine bends upwards, with alternating fans
  // and a darker underlayer that stays visible at grazing angles.
  function spray(a, r, h, w, dr, dh, dw, width, color) {
    const norm = 1/max(.0001,Math.hypot(dr,dw))
    const c = dr*norm, s = dw*norm
    function at(t, side, lift) {
      return polar(a, r+dr*t-side*s, h + dh*t - width*.25*sin(Math.PI*t) + lift, w+dw*t+side*c)
    }
    const begin = firs.vertex(at(0,0,0),[0,1,0],scale(color,.56))
    firs.vertex(at(.43,-width*.53,-width*.44),[-cos(a),.2,sin(a)],color)
    firs.vertex(at(.52,0,width*.35),[0,1,0],color)
    firs.vertex(at(.43, width*.53,-width*.44),[cos(a),.2,-sin(a)],color)
    firs.vertex(at(1,0,0),[sin(a),.6,cos(a)],scale(color,1.37))
    firs.indices.push(begin,begin+1,begin+2, begin+2,begin+1,begin+4,
                     begin,begin+2,begin+3, begin+3,begin+2,begin+4)
    for (const side of [-1,1]) {
      const angle = a + Math.atan2(dw,dr) + side*1.05
      const n = [sin(angle),random(.14,1.2),cos(angle)]
      for (let j=0; j<7; ++j) {
        const t = j*.105+random(.02,.07)
        const length = width * (1.34 - .97*t) * random(.71,1.13)
        const tone = scale(color, random(.83,1.22) * (.67+.55*t))
        const base = firs.vertex(at(t, .06*length*side,0),n,scale(tone,.67))
        firs.vertex(at(t+.237,.25*length*side,width*.09),n,tone)
        firs.vertex(at(t+random(.16,.34),length*side,random(-.74,.46)*width),n,scale(tone,1.27))
        firs.indices.push(base,base+1,base+2)
      }
    }
  }

  function branch(a, R, h, span, snowAmount, rise, upswing) {
    const offset = random(-.037,.002)
    for (const b of [firs,drifts,lights]) b.start(h,offset,h+rise)
    const curl = random(-.15,.15)*R
    function crown(u) {
      return h + rise*(1-u)*(1-u) + upswing*Math.pow(u,6)
    }
    const color = scale(mix(pine,[.067,.386,.257],random()), random(.93,1.22))
    const thick = min(.043, .011+.13*R)
    const wide = min(.076, span*.62)
    // Solid undergrowth between fronds.
    for (let j=0; j<=8; ++j) {
      const u = .06+.94*j/8
      const edge = sin(Math.PI*(.15+.84*u))
      for(let k=0;k<=8;k++){
        const beta = k*tau/8
        const p = polar(a,u*R,crown(u)+thick*edge*(cos(beta)-.42),curl*u*u + sin(beta)*edge*wide)
        const normal = [cos(a)*sin(beta),cos(beta),-sin(a)*sin(beta)]
        const v = firs.vertex(p,normal,scale(color,(.39+.37*u)*random(.8,1.14)))
        if(j && k===0) firs.stitch(v-9,9)
      }
    }
    const count = Math.ceil(3+15*R)
    for (let j=0; j<count; ++j) {
      const u = .25+.62*j/(count-1)
      const end = u + min(1-u,random(.145,.30))
      const f = .91+.17*sin(j)
      for (const side of [-1,1]) {
        const lateral = wide * (1.57-u) * random(.7,1.2)
        const drop = random(-.75,.32)*thick
        spray(a, R*u, crown(u)-thick*.1, curl*u*u,
              R*(end-u), crown(end)-crown(u)+drop, curl*(end*end-u*u) + side*lateral,
              thick*random(.48,.71), scale(color,f*random(.81,1.31)))
      }
    }
    for (let j=0; j<4; ++j) {
      const u = .40+.112*j
      spray(a, R*u, crown(u)-thick*.42,curl*u*u,
        (.985-u)*R, crown(1)-crown(u) + random(-.84,.87)*thick, curl*(1-u*u)+random(-.45,.45)*wide,
        thick*.59, scale(color,random(.92,1.37)))
    }
    if (random()<.62) {
      const u = random(.905,1.045)
      fairy(lights, polar(a,R*u,crown(u)+random(-.012,.018),curl*u*u+random(-.8,.8)*wide),
        random(.019,.045), random(.1,.85), random(0,6.28), random()<.2 ? 1 : 0)
    }
    if(snowAmount <= 0) return

    // The drift is a loft along the bough. Its cross-section curls around
    // the outer needles and tapers back into them near the ends.
    const start = random(.43,.64)
    const stop = random(.905,1.011)
    const bend = random(-.32,.32)
    const tone = random(.86,1.02)
    const phase = random(0,tau)
    for (let j=0; j<=14; ++j) {
      const t = j/14
      const u = start+(stop-start)*t
      const f = Math.pow(.001+sin(Math.PI*t),.47)
      const width = wide * f * (.98-.30*t) * snowAmount
      const slope = (2*rise*(1-u) - 6*upswing*u**5)/R
      for(let k=0; k<=12; ++k) {
        const b = k*tau/12
        const bulge = .97+.11*sin(15*t+b+phase)+.094*cos(18*t-b*2)+.058*cos(4*b-6*t)
        const lift = (cos(b)*.56+.46) * f * thick * snowAmount * bulge
        const dh = .087*thick*sin(t*15+phase) + .065*thick*sin(t*21+b*3)
        const p = polar(a,R*u,crown(u)+lift+dh, curl*u*u + width*(sin(b)*bulge+bend))
        const nx = .74*sin(b) + .07*sin(b*4+t*15)
        const ny = cos(b) + .073*cos(b*3+phase)
        const nz = ny*slope + 1.55*(2*t-1)**3 + .079*sin(t*18+phase)
        const n = [cos(a)*nx+sin(a)*nz,ny,-sin(a)*nx+cos(a)*nz]
        const v = drifts.vertex(p,n,scale([1,1,1],tone*random(.954,1.03)))
        if(j && k===0) drifts.stitch(v-13,13)
      }
    }
  }

  for(let tier=0;tier<=12;++tier){
    const level = .125+.0675*tier
    const r = radius(level)
    const arms = Math.floor(5.5+33*r)
    const span = tau*r/arms
    firs.start(level,-.052,level-.04)
    cylinder(firs, [0,level-.54,0],r*.73,r*.12,min(.164,.963-level),scale(pine,.5),18)
    for(let j=0; j<arms; ++j) {
      const a = (j+random(-.14,.14))/arms*tau + 2.399*tier
      const length = r * random(.875,1.065)
      const h = level + random(-.024,.015)
      const snow = random()<.58 ? random(.86,1.31) : 0
      branch(a,length,h,span,snow,min(.99-h,.052+.27*r), random(.006,.036))
    }
  }
  firs.start(.94,.015,.94)
  for(let i=0;i<24;i++){
    const spread = .002*i+.001
    spray(2.399*i,.001,.901,0,spread,.099-spread*1.1,0,.011,scale(pine,1.56))
  }

  function swag(a) {
    return .179 + .151*a/tau - .024*cos(2*a+.39) + .007*cos(4*a-.2)
  }

  // A fine wire spirals around the canopy in shallow, asymmetric swags.
  let distance = 0
  let nextLight = 0
  let last
  for(let j=0; j<=624; ++j) {
    const a = (j/112-.51)*tau
    const h = swag(a)
    if (h>.951) break
    const r = radius(h) + .004 + .003*sin(a*7)
    const p = polar(a,r,h)
    string.start(h,.022)
    lights.start(h,.028)
    for(let k=0; k<=4; ++k) {
      const b=k*tau/4
      const n=[sin(a)*cos(b),sin(b),cos(a)*cos(b)]
      const v = string.vertex(p.map((x,i)=>x+.00123*n[i]),n,scale(gold,.82))
      if(j && k===0) string.stitch(v-5,5)
    }
    if(last) distance += Math.hypot(...last.map((v,k)=>p[k]-v))
    if(distance >= nextLight){
      fairy(lights,p,random(.039,.065),random(.02,.96),random(0,tau),random()<.23?1:0)
      nextLight = distance + random(.022,.033)
    }
    last=p
  }

  for (const [row,count] of [13,12,10,8,6,4].entries()) {
    for (let j=0; j<count; ++j) {
      const a = tau*((j+random(-.15,.15)+(.39*row+.16)%1)/count-.5)
      const h = swag(a+tau*row)-.062+random(-.019,.019)
      if (h<.085 || h>.902) continue
      const size = random(.022,.033)*(1.08-.43*h)
      const red = (j+Math.floor(row*.5))%2===0
      const p = polar(a,radius(max(.14,h))-.012,h)
      jewels.start(h,.059,h+.05)
      ellipsoid(jewels,p,[size,size,size],scale(red?ruby:gold,random(.9,1.02)),20,14)
      const [x,y,z]=p
      cylinder(jewels,[x,y+size*.92,z],size*.25,size*.20,size*.24,gold,12)
      cylinder(jewels,[x,y+size*1.13,z],.0007,.0007,size*.44,gold,6)
      if (random()<.67) {
        lights.start(h,.064,h+.05)
        fairy(lights,[x-size*.39,y+size*.56,z+size*.77],size*.68,.73,random(0,tau),1.)
      }
    }
  }

  const uniforms = {time:{value:0},growth:{value:1}}
  const group = new THREE.Group()
  group.add(firs.mesh(uniforms, vertex, fir))
  const snowLayer=drifts.mesh({...uniforms,growth:{value:0}},vertex,snow)
  const baubles=jewels.mesh({...uniforms,growth:{value:0}},vertex,glass)
  group.add(snowLayer,baubles)
  const wire = string.mesh(uniforms, vertex, glass)
  group.add(wire)
  const bulbs = lights.mesh(uniforms, lightVertex, lightFragment, {
    transparent:true, premultipliedAlpha:true, blending:THREE.AdditiveBlending, depthWrite:false
  })
  bulbs.renderOrder = 2
  group.add(bulbs)
  function update(t, grow, yaw, layers) {
    group.visible = grow > 0
    bulbs.visible = wire.visible = !layers
    const frost=layers?.snow??1, ornaments=layers?.ornaments??1
    snowLayer.visible=frost>0
    baubles.visible=ornaments>0
    snowLayer.material.uniforms.growth.value=frost
    baubles.material.uniforms.growth.value=ornaments
    uniforms.time.value = t
    uniforms.growth.value = grow
    group.rotation.y = yaw
  }
  return {group,update}
}
