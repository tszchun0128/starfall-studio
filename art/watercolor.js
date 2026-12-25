// A wet-on-wet fir. The swatches, ribbons and gilded baubles are painted once,
// then placed in 3D, so their pigment grain moves with each branch.
const TAU = Math.PI * 2
function ease(v) {
  const f = Math.min(1, Math.max(0, v))
  return f * f * (3 - 2 * f)
}

function paintKit() {
  let seed = 8719
  function rnd() {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
  const between = (a, b) => a + (b - a) * rnd()
  const pick = list => list[Math.floor(rnd() * list.length)]

  function swatch(w, h, paint) {
    const tile = document.createElement('canvas')
    tile.width = Math.round(w * 1.5)
    tile.height = Math.round(h * 1.5)
    const ctx = tile.getContext('2d', { willReadFrequently: true })
    ctx.scale(tile.width / w, tile.height / h)
    ctx.translate(w / 2, h / 2)
    paint(ctx)
    const pixels = ctx.getImageData(0, 0, tile.width, tile.height)
    const rgba = pixels.data
    for (let i = 0; i < rgba.length; i += 4) {
      if (!rgba[i + 3]) continue
      const d = (rnd() + rnd() - 1) * 30
      rgba[i] += d
      rgba[i + 1] += d
      rgba[i + 2] += d
      rgba[i + 3] *= .87 + rnd() * .2
    }
    ctx.putImageData(pixels, 0, 0)
    return tile
  }

  // Perturb the edge at several scales to suggest pigment running into paper.
  function bloom(c, x, y, rx, ry, tilt, color, alpha, rough = .26) {
    c.save()
    c.translate(x, y)
    c.rotate(tilt)
    c.beginPath()
    const offset = rnd() * TAU
    for (let i = 0; i < 35; i++) {
      const a = TAU * i / 35
      const p = 1 + rough * (.5 * Math.cos(5 * a + offset) + rnd() - .5)
      c.lineTo(Math.cos(a) * rx * p, Math.sin(a) * ry * p)
    }
    c.closePath()
    c.globalAlpha = alpha
    c.fillStyle = color
    c.fill()
    c.lineWidth = .9
    c.strokeStyle = color
    c.globalAlpha = alpha * .68
    c.stroke()
    c.restore()
  }

  function dab(c, x, y, r, tint, alpha) {
    c.fillStyle = tint
    c.globalAlpha = alpha
    c.beginPath()
    c.arc(x, y, r, 0, TAU)
    c.fill()
    c.globalAlpha = 1
  }

  const inks = [
    ['#021d21', '#002721', '#073d32', '#145446', '#52936a', '#83c5a0'],
    ['#052e2e', '#024538', '#055141', '#13765e', '#5fa481', '#b9dbc2'],
    ['#034139', '#0d6655', '#248064', '#449e7e', '#8aca9b', '#d3f4d8'],
    ['#125e58', '#367f6c', '#4c9e82', '#84b689', '#abdec0', '#f1fbe3']
  ]

  function foliage(p) {
    return swatch(210, 146, c => {
      // A thin wet underpainting, broken midtones and a few dry brush marks.
      for (let j = 0; j < 4; j++) {
        bloom(c, between(-10, 10), between(-5, 5), 64, 33, between(-.18, .18), p[j], .4, .35)
      }
      for (let j = 0; j < 39; j++) {
        const x = between(-70, 70)
        const y = between(-31, 31) * (1 - Math.abs(x) / 165)
        const grade = Math.max(0, Math.min(4, Math.floor(1.4 + between(-1.5, 2) - y / 18)))
        const slope = x * .009 + between(-.42, .42)
        const w = between(9, 28)
        bloom(c, x, y, w, between(5, 16), slope, p[grade], between(.25, .8))
        if (j % 2) bloom(c, x, y, w * 1.2, between(1, 3), slope, p[grade], .68)
      }
      for (let i = 0; i < 13; i++) {
        const x = between(-81, 81)
        const y = between(-42, 18)
        bloom(c, x, y, between(2, 12), between(1.2, 4), between(-1, 1),
          pick([p[1], p[3], p[4], p[5]]), between(.25, .7))
      }
      for (let i = 0; i < 50; i++) {
        dab(c, between(-99, 99), between(-60, 57), between(.35, 2.6),
          pick([p[2], p[3], p[4], p[5]]), between(.25, .95))
      }
    })
  }

  function ball(gold) {
    const shades = gold ? ['#fffed2', '#ffdd82', '#d69834', '#a55d24', '#f8c273'] :
      ['#ffbeb1', '#ff4534', '#e40022', '#87041c', '#fa3c32']
    return swatch(70, 72, c => {
      bloom(c, 0, 3, 29, 29, 0, '#331320', .35, .08)
      c.fillStyle = '#ebc061'
      c.fillRect(-4, -32, 8, 7)
      c.fillStyle = '#fff4c0'
      c.fillRect(-3, -32, 2, 6)
      const g = c.createRadialGradient(-12, -15, 1, -9, -9, 41)
      shades.forEach((color, i) => g.addColorStop([0, .25, .55, .84, 1][i], color))
      bloom(c, 0, 0, 28.5, 28, 0, g, 1, .042)
      for (let i = 0; i < 58; i++) {
        const a = rnd() * TAU
        const r = Math.sqrt(rnd()) * 26
        bloom(c, r * Math.cos(a), r * Math.sin(a), between(.6, 5),
          between(.5, 3.8), a, pick(shades), between(.18, .66))
      }
      bloom(c, -9, -15, 8, 4, -.45, '#fffeeb', .95)
      bloom(c, -17, -7, 3, 2.2, 0, '#fffef1', 1)
      for (let i = 0; i < 8; i++) {
        const a = between(.25, 2.8)
        dab(c, Math.cos(a) * 26, Math.sin(a) * 26, between(.65, 1.8), '#fff4bd', .76)
      }
    })
  }

  function ribbon() {
    return swatch(156, 128, c => {
      c.translate(0, -10)
      // Two independently painted loops and notched, curling tails.
      for (const side of [-1, 1]) {
        c.save()
        c.scale(side, 1)
        c.rotate(between(-.12, .12))
        function path(d, color) {
          c.fillStyle = color
          c.fill(new Path2D(d))
        }
        path('M0 2 Q6 43 36 60 L36 40 58 45 Q24 24 23 -3Z', '#920717')
        path('M3 1 Q7 30 34 57 L36 39 53 44 Q25 23 22 -3Z', '#e1091c')
        path('M14 0 Q23 33 42 38 Q22 21 23 3Z', '#ff4838')
        path('M3 4 Q10 11 30 18 L21 0Z', '#a10315')
        path('M-1 0 Q28 -30 51 -28 Q65 -27 67 5 Q55 16 36 12 L4 7Z', '#a80b1b')
        path('M3 2 Q39 -30 52 -28 Q61 -28 65 2 Q42 -5 4 6Z', '#ef091c')
        path('M5 3 Q39 -15 56 -18 L60 -6 Q45 -13 5 3Z', '#ff3f35')
        path('M24 5 Q60 -4 65 4 Q50 14 24 5Z', '#59071a')
        path('M8 4 Q50 17 64 5 Q54 20 8 4Z', '#ff5542')
        for (let i = 0; i < 24; i++) {
          const x = between(16, 58)
          bloom(c, x, -x * between(.04, .41), between(1, 6), between(.5, 2.7),
            -.4, pick(['#d80512', '#ff2a24', '#85081f', '#ff6552']), .6)
        }
        bloom(c, 48, -23, 6, 1.8, -.28, '#ffe2bc', .93)
        bloom(c, 34, -18, 4, 1.6, -.5, '#ffcdb5', .8)
        bloom(c, 25, 33, 5, 2, .98, '#ff9e74', .67)
        c.restore()
      }
      bloom(c, 0, 3, 12, 10, 0, '#6d0c17', .98, .1)
      bloom(c, 0, 0, 10, 10, 0, '#ed091e', 1, .12)
      bloom(c, -3, -4, 4, 1.9, -.7, '#ffbf9e', .95)
    })
  }

  function star(){
    return swatch(126,126,c=>{
      for(let j=0;j<5;j++){
        c.globalAlpha=.62
        c.beginPath()
        for(let i=0;i<10;i++){
          const a=i*Math.PI/5,r=(i%2?27:58)+between(-5,3)
          c.lineTo(r*Math.sin(a),-r*Math.cos(a))
        }
        c.closePath()
        const wash=c.createLinearGradient(14,-46,-24,33)
        wash.addColorStop(0,'#fff7ba')
        wash.addColorStop(.5,'#ffc858')
        wash.addColorStop(1,'#cb7028')
        c.fillStyle=wash;c.fill()
      }
      c.clip()
      for(let i=0;i<190;i++){
        bloom(c,between(-55,55),between(-52,52),between(1,6),between(1,4),-1,
          pick(['#fff5ad','#d76915','#ffcd4a','#fffece']),between(.13,.68))
      }
      bloom(c,-9,-16,13,3,-1.14,'#ffffed',.87)
    })
  }
  function snowball(){
    return swatch(160,160,c=>{
      // A cool wash with the paper left white at the upper, lit edge.
      const wash=c.createRadialGradient(-29,-36,3,-10,-12,85)
      for(const [stop,color] of [[0,'#fffffb'],[.42,'#e4fff7'],[.7,'#b0dfdf'],[.92,'#629bb7'],[1,'#b3dddf']])
        wash.addColorStop(stop,color)
      bloom(c,0,0,72,72,0,wash,1,.045)
      for(let i=0;i<185;i++){
        const a=rnd()*TAU, r=between(15,68)
        const x=Math.cos(a)*r, y=Math.sin(a)*r
        const colors=x+y>31?['#397e9f','#087e87','#7fa5cc','#b6dbe4']:['#8ac9c6','#e0fff6','#fffef4']
        bloom(c,x,y,between(3,12),between(2,6),a+1.57,pick(colors),between(.06,.29))
      }
      bloom(c,-32,-35,23,9,-.79,'#fffff8',.87)
      for(let i=0;i<55;i++){
        const a=rnd()*TAU,r=between(48,77)
        dab(c,Math.cos(a)*r,Math.sin(a)*r,between(.5,2.7),pick(['#fffffa','#fffffa','#d39c35']),.9)
      }
    })
  }
  function gildedFlake(){
    return swatch(110,110,c=>{
      for(let i=0;i<6;i++){
        c.rotate(TAU/6)
        for(const [x,y,rx,ry,a] of [[0,23,3.5,25,0],[-7,31,3.2,11,.82],[7,31,3.2,11,-.82]]){
          bloom(c,x+1,y+1,rx+1,ry,a,'#906429',.87,.16)
          bloom(c,x,y,rx,ry,a,'#f0b74a',1,.16)
          bloom(c,x-1,y-1,rx*.46,ry*.82,a,'#fff3a7',.9)
        }
      }
      dab(c,0,0,7,'#fff9ce',1)
    })
  }
  return {
    foliage: inks.map(p => Array.from({ length: 4 }, () => foliage(p))),
    ribbons: [ribbon(), ribbon(), ribbon()],
    balls: [ball(true), ball(false)],star:star(),
    snowball:snowball(), flake:gildedFlake()
  }
}

let kit
export function paintedDetails(){ return kit??=paintKit() }
export function drawWatercolorBall(c,r,{pitch,yaw,roll}){
  const {snowball,flake,ribbons}=paintedDetails()
  c.scale(r/80,r/80)
  c.rotate(-roll)
  c.drawImage(snowball,-80,-80,160,160)
  // Move the gold motif and ribbon over the wash as the ball rolls.
  c.translate(32*Math.sin(yaw),32*Math.sin(pitch))
  c.scale(Math.cos(yaw),Math.cos(pitch))
  c.drawImage(flake,-52,-51,104,104)
  c.translate(39,-45)
  c.rotate(.47)
  c.drawImage(ribbons[1],-33,-23,66,54)
}
export function createTree() {
  kit ??= paintKit()
  let seed = 6291
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296
  const between = (a, b) => a + (b - a) * random()
  const choose = list => list[Math.floor(random() * list.length)]
  const rows = [], ornaments = [], lights = []
  const radius = y => 12 + y * .384
  function place(a, r, y, delay) {
    return { x: Math.sin(a) * r, z: Math.cos(a) * r, y, r,
      start: .73 * y / 1000 + delay, phase: random() * TAU }
  }

  // Overlapping tiers, drawn lowest first so the upper boughs cover the joints.
  for (let i = 12; i >= 0; i--) {
    const y = 58 + i * 71
    const R = radius(y) * between(.94, 1.035)
    const count = 6 + Math.floor(i * .93)
    const row = []
    rows.push(row)
    for (let j = 0; j < count; j++) {
      const a = j * TAU / count + i * 1.59 + between(-.09, .09)
      const taper = .46 + Math.min(y / 420, 1) * .54
      const depth = R * between(.88, 1.04)
      const sway = between(-25, 23) * taper
      for (let k = 0; k < 3; k++) {
        const r = depth * [.22, .52, .815][k]
        const height = y + sway - [49, 17, 0][k] * taper
        const width = [R * .69, R * .5, R * .35][k] + 56 * taper
        const tone = k === 2 ? choose([1, 2, 2, 2, 3]) : k === 1 ? choose([0, 1, 1, 2]) : 0
        const mark = place(a, r, height, k * .025 + random() * .035)
        row.push({ ...mark, swatch: choose(kit.foliage[tone]), k,
          width, height: [170, 147, 110][k] * taper * between(.82, 1.2),
          tilt: between(-.38, .38), bias: between(-.12, .12) })
      }
    }
  }

  // The loosely spaced anchors keep bows clear of the hanging baubles.
  // Fractions are measured horizontally across the local radius of each layer.
  function ornament(kind, y, u, width, back = false) {
    const a = back ? Math.PI + Math.asin(u) : Math.asin(u)
    ornaments.push({ ...place(a, radius(y) * .99, y, .115 + random() * .034),
      width, bow: kind === 'bow', tilt: between(-.4, .4),
      thread: between(21, 56), swatch: kind === 'bow' ? choose(kit.ribbons) : kit.balls[kind === 'red' ? 1 : 0] })
  }
  const anchors = [
    ['bow', 87, -.26, 87], ['red', 156, .37, 34],
    ['bow', 213, -.66, 103], ['gold', 236, .21, 40],
    ['red', 283, -.17, 47], ['bow', 284, .81, 91],
    ['gold', 357, -.71, 49], ['red', 371, .43, 45],
    ['bow', 434, -.1, 121], ['gold', 450, .8, 44],
    ['red', 483, -.82, 53], ['gold', 520, .23, 49],
    ['bow', 558, .74, 139], ['red', 574, -.35, 43],
    ['bow', 629, -.74, 143], ['gold', 646, .06, 57],
    ['red', 677, .87, 49], ['gold', 718, -.39, 46],
    ['bow', 744, .27, 153], ['gold', 776, -.86, 51],
    ['red', 786, .65, 47], ['bow', 829, -.34, 134],
    ['red', 853, -.82, 47], ['gold', 868, .07, 51],
    ['bow', 887, .79, 137], ['red', 924, -.39, 58],
    ['gold', 932, .44, 48]
  ]
  for (const [type, y, u, w] of anchors) {
    ornament(type, y, u, w)
    if (y > 100) ornament(type, y + between(-17, 20), u * .94, w * .96, true)
  }
  for (let i = 0; i < 650; i++) {
    const y = Math.sqrt(random()) * 916 + 18
    const tint = choose(['#ffffe7', '#ffea9e', '#ffbe52', '#ffffea', '#ff3e2e'])
    lights.push({ ...place(random() * TAU, radius(y) * between(.84, 1.16), y, .11),
      tint, size: between(.86, 4.2), flare: i % 14 === 0 })
  }

  function draw(ctx, t, grow, yaw, size, layers) {
    if (grow <= 0 || size <= 0) return
    ctx.save()
    ctx.scale(.001, .001)
    ctx.translate(0, -500)
    const co = Math.cos(yaw), si = Math.sin(yaw)
    const alpha = ctx.globalAlpha
    const depth = p => (p.z * co - p.x * si) / p.r
    const position = p => (p.x * co + p.z * si) / p.r
    const progress = p => grow === 1 ? 1 : ease((grow - p.start) / .126)
    const breeze = y => (1 - y * .001) * Math.sin(t * .92 + y * .003) * 4.5
    const rise = 1

    ctx.fillStyle = '#51362a'
    ctx.beginPath()
    ctx.moveTo(-22, 1000)
    ctx.lineTo(-3, 1000 - rise * 974)
    ctx.lineTo(4, 1000 - rise * 974)
    ctx.lineTo(23, 1000)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#a88049'
    ctx.fillRect(-16, 1000 - rise * 152, 5, rise * 152)
    // Project each swatch in its branch's radial plane. Dark inner marks meet
    // at the trunk while the lightest strokes fan out near the silhouette.
    for (const row of rows) {
      for (let pass = 0; pass < 2; pass++) {
        for (const p of row) {
          const front = depth(p)
          if ((front >= 0 ? 1 : 0) !== pass) continue
          const g = progress(p)
          if (!g) continue
          const side = position(p)
          const edge = Math.abs(side)
          const x = p.r * side * g + breeze(p.y)
          const y = p.y + front * p.r * .071 - (1 - g) * 39 + 2.7 * Math.sin(t * 1.15 + p.phase)
          const w = p.width * (.63 + .37 * edge) * g
          const h = p.height * (.82 + .18 * edge) * g
          ctx.save()
          ctx.translate(x, y)
          ctx.rotate(p.tilt + side * ([.61, .52, .2][p.k] + p.bias))
          ctx.globalAlpha = alpha * g * (.66 + .32 * edge) * (p.k === 2 ? .72 + .28 * edge : 1)
          ctx.drawImage(p.swatch, -w / 2, -h / 2, w, h)
          ctx.restore()
        }
      }
    }
    for (const p of ornaments) {
      if(layers && p.bow)continue
      const g = layers ? ease((layers.ornaments-p.start)/.126) : progress(p)
      const f = depth(p)
      if (!g || f < -.15) continue
      const x = position(p) * p.r * g + breeze(p.y)
      const y = p.y + f * p.r * .07 - (1 - g) * 25
      const sway = .084 * Math.sin(t * 1.7 + p.phase)
      ctx.save()
      ctx.globalAlpha = alpha * ease((f + .15) / .43) * g
      if (p.bow) {
        ctx.translate(x, y)
        ctx.rotate(p.tilt + sway * .51)
        ctx.scale(.74 + .26 * f, 1)
      } else {
        ctx.translate(x, y - p.thread)
        ctx.rotate(sway + .25 * (1 - g))
        ctx.strokeStyle = '#f6d58a'
        ctx.lineWidth = 1.8
        ctx.beginPath()
        ctx.moveTo(0, -p.width * .46)
        ctx.lineTo(0, p.thread)
        ctx.stroke()
        ctx.translate(0, p.thread)
      }
      const w = p.width * (g + .23 * Math.sin(Math.PI * g))
      const h = w * p.swatch.height / p.swatch.width
      ctx.drawImage(p.swatch, -w / 2, -h * (p.bow ? .42 : .5), w, h)
      ctx.restore()
    }
    if(!layers)for (const p of lights) {
      const f = depth(p)
      if (f < 0) continue
      const g = progress(p)
      if (!g) continue
      const x = position(p) * p.r * g + breeze(p.y)
      const y = p.y + f * p.r * .07
      const glint = .5 + .5 * Math.sin(t * 2 + p.phase)
      const r = p.size * (.8 + .32 * glint)
      ctx.globalAlpha = alpha * g * ease(f * 5) * (.58 + .42 * glint)
      ctx.fillStyle = p.tint
      ctx.beginPath()
      ctx.arc(x, y, r, 0, TAU)
      ctx.fill()
      if (p.flare && glint > .65) {
        const extent = (glint - .65) * 33
        ctx.fillRect(x - extent, y - .9, extent * 2, 1.8)
        ctx.fillRect(x - .9, y - extent, 1.8, extent * 2)
      }
    }
    ctx.restore()
  }
  return { draw }
}
