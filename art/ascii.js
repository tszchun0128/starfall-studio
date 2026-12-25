// A lathed tree of terminal glyphs. All dimensions are in a 40-line type grid.
const TAU = Math.PI * 2
const LINE = 16, HEIGHT = 40 * LINE
const saturate = x => Math.max(0, Math.min(1, x))
function smooth(x) {
  x = saturate(x)
  return x * x * (3 - 2 * x)
}

const leaves = ['#057c68', '#06a975', '#06cc87', '#2fe39d', '#64f7b0', '#abffda', '#e5fff2']
const bark = ['#ad5c35', '#e89458', '#efae65', '#ffcc81']
const face = 'bold 17px Menlo, Consolas, "Liberation Mono", monospace'
const large = 'bold 25px Menlo, Consolas, "Liberation Mono", monospace'

// Soft pools of light behind individual print characters; no shadow blur per frame.
function lamp(color) {
  const sprite = document.createElement('canvas')
  sprite.width = sprite.height = 96
  const pen = sprite.getContext('2d')
  const gradient = pen.createRadialGradient(48, 48, 0, 48, 48, 48)
  gradient.addColorStop(0, color + 'd0')
  gradient.addColorStop(.25, color + '69')
  gradient.addColorStop(.58, color + '20')
  gradient.addColorStop(1, color + '00')
  pen.fillStyle = gradient
  pen.fillRect(0, 0, 96, 96)
  return sprite
}

// Project little rings of type onto a globe. Leave the glyphs upright
// like the tree, sliding the columns around the sphere as the hand moves.
const frost = ['#17ceac','#59f7d6','#9efbea','#c6fff9','#f3fffd']
const crystals = ['*','+','o','*','#','+','@','*']
let snowGlow
export function drawAsciiBall(c,r,{pitch,yaw,roll}){
  c.scale(r/75,r/75)
  c.rotate(-roll*.42)
  c.fillStyle='#031e2beb'
  c.beginPath()
  c.arc(0,0,68,0,TAU)
  c.fill()
  snowGlow ??= lamp('#2ce8bb')
  c.globalAlpha=.4
  c.drawImage(snowGlow,-94,-94,188,188)
  c.textAlign='center'
  c.textBaseline='middle'
  c.font=face
  const cp=Math.cos(pitch),sp=Math.sin(pitch)
  for(let row=-4;row<=4;row++){
    const y=row*.218
    const radius=Math.sqrt(1-y*y)
    const cols=Math.round(radius*34)
    for(let j=0;j<cols;j++){
      const angle=j*TAU/cols+yaw
      const x=Math.sin(angle)*radius, z=Math.cos(angle)*radius
      const depth=z*cp-y*sp
      if(depth<=.05)continue
      const py=y*cp+z*sp
      const light=saturate(.53*depth-.36*x-.52*py+.25)
      const glyph=crystals[(j+3*row+16)%crystals.length]
      c.globalAlpha=saturate((depth-.05)*2.5)
      c.fillStyle=frost[Math.round(4*light)]
      c.fillText(glyph,x*68,py*68+(glyph==='*'?5:1),Math.min(11,4+depth*9))
    }
  }
}

export function createTree() {
  const gold = lamp('#ffab17')
  const ruby = lamp('#ff204b')
  const ice = lamp('#3adfff')
  const greenery = [], ornaments = []
  let seed = 1225
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296

  function glyph(a, r, line, char, attrs) {
    return {
      x: r * Math.sin(a), z: r * Math.cos(a), r, y: (line + .5) * LINE,
      char, phase: random() * TAU, ...attrs
    }
  }

  // Four short rows of bark.
  for (let line = 36; line < 40; line++) {
    for (let i = 0; i < 16; i++) {
      greenery.push(glyph(i * TAU / 16, 28, line, i % 3 ? '|' : '#',
        { i, tone: 1 + random(), palette: bark }))
    }
  }

  // Five pleated skirts. A strand of lights and a ring of baubles follow
  // the surface of each skirt, so the rear decorations rotate out of sight.
  const tiers = [[0, 6, 5, 76], [6, 7, 40, 119], [13, 7, 77, 162],
    [20, 8, 105, 202], [28, 8, 135, 242]]

  tiers.forEach(([line, rows, neck, hem], tier) => {
    const radius = (v, a) => {
      const pleat = Math.cos(a * 8 + tier) * .025 + Math.sin(a * 13) * .012
      return (neck + (hem - neck) * Math.pow(v, 1.24)) * (1 + v * pleat)
    }
    const swag = a => .65 + .135 * Math.cos(a * 4 + tier * 2)
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1)
      const count = line + j === 0 ? 1 : Math.max(4, Math.round(TAU * radius(v, 0) / 44) * 4)
      for (let i = 0; i < count; i++) {
        const a = TAU * (i + (j % 2) * .5) / count
        const chars = v === 1 ? '/^+*^\\' : '/\\+xv^/:*\\+x#'
        const char = line + j === 0 ? '^' : chars[Math.floor(random() * chars.length)]
        const tone = (tier ? .1 : 1.1) + v * 2.75 + random() * 2.2 + (v === 1 ? 1.25 : 0)
        greenery.push(glyph(a, radius(v, a), line + j + .19 * v * Math.sin(a * 8 + tier), char, {
          i, tone, palette: leaves, dim: Math.abs(v - swag(a)) < .09, tip: line + j === 0
        }))
      }
    }

    const beads = Math.round(TAU * radius(.65, 0) / 34) * 2
    for (let i = 0; i < beads; i++) {
      const a = i * TAU / beads, v = swag(a)
      ornaments.push(glyph(a, radius(v, a) + 4, line + (rows - 1) * v,
        i % 2 ? '·' : (i % 6 ? 'o' : '*'),
        { light: gold, color: i % 2 ? '#ffc449' : '#fff3a1', small: i % 2 }))
    }

    const count = tier === 0 ? 4 : 6 + tier * 3
    for (let i = 0; i < count; i++) {
      const a = TAU * (i + .43 * tier) / count, v = swag(a) - .35
      const blue = (i + tier) % 4 === 1
      ornaments.push(glyph(a, radius(v, a) + 6, line + (rows - 1) * v, blue ? '*' : '@',
        { light: blue ? ice : ruby, color: blue ? '#e1fbff' : '#ff5167', bauble: true }))
    }
  })

  function draw(ctx, t, grow, yaw, size, layers) {
    if (grow <= 0 || size <= 0) return
    ctx.save()
    ctx.scale(1 / HEIGHT, 1 / HEIGHT)
    ctx.translate(0, -HEIGHT / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = face
    const co = Math.cos(yaw), si = Math.sin(yaw)
    function render(p) {
      const z = p.z * co - p.x * si
      const front = z / p.r
      // Thin out the compressed columns around each side of the cylinder.
      const cutoff = p.light ? .09 : (p.i % 2 ? .49 : p.i % 4 ? .22 : -.02)
      const visible = p.tip ? 1 : smooth((front - cutoff) * 5)
      if (!visible) return
      if(layers && p.light && !p.bauble)return
      const amount = p.light && layers ? layers.ornaments : grow
      const step = amount === 1 ? 1 : saturate((amount - .78 * p.y / HEIGHT - (p.light ? .04 : 0)) / .16)
      if (!step) return
      const rise = 1 - step
      const x = (p.x * co + p.z * si) * (1 - rise * rise * rise + .085 * Math.sin(TAU * rise) * rise)
      const y = p.y + .065 * z - rise * rise * 23
      const pulse = .5 + .5 * Math.sin(t * 2.7 + p.phase)
      const alpha = visible * smooth(step * 2)
      if (!p.light) {
        const shade = p.tone + front * 1.25 - .38 * x / p.r + pulse * .55 - 1
        const color = Math.max(0, Math.min(p.palette.length - 1, Math.floor(shade)))
        ctx.fillStyle = step < .65 ? '#d5ffda' : p.palette[color]
        ctx.globalAlpha = alpha * (p.dim ? .38 : .94)
        ctx.fillText(step < .42 ? (pulse > .5 ? '1' : '0') : p.char, x, y)
      } else {
        const r = (p.bauble ? 39 : p.small ? 11 : 26) * (.9 + pulse * .3)
        ctx.globalAlpha = alpha * (.68 + pulse * .32)
        ctx.drawImage(p.light, x - r, y - r, 2 * r, 2 * r)
        ctx.fillStyle = pulse > .97 && !p.small && p.light !== ruby ? '#fff' : p.color
        ctx.font = p.bauble ? large : face
        ctx.fillText(p.char, x, y)
      }
    }
    greenery.forEach(render)
    ornaments.forEach(render)
    ctx.restore()
  }
  return { draw }
}
