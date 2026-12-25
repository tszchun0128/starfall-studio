// All distances for the grip filter are relative to the prop radius. The
// camera can occupy a very different number of pixels in each layout.
const {hypot, min, max, exp}=Math
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
const clamp=(v,low,high)=>max(low,min(v,high))

export function closedHand(h,mode,holding){
  if(h.pointing)return false
  return h.pinch<(holding?.58:.37) || h.fist && (holding || mode==='ornaments' || h.pinch<.88)
}

export function selectHand(hands,s,previous,held){
  if(hands.length===1)return hands[0]
  function cost(h){
    const target=s.mode==='snow'?h.palm:h
    const gap=distance(target,s)
    if(!held && s.phase==='idle' && gap<1.75*s.r &&
      (s.mode==='snow'||closedHand(h,s.mode,false)))return gap-4*s.r
    if(s.mode==='snow'||!previous)return gap
    return distance(h.xy[0],previous.xy[0])
  }
  return cost(hands[1])<cost(hands[0])?hands[1]:hands[0]
}

// A pinch follows the fingertip. For a cupped grip use the base of the
// fingers, which stays measurable even when fingertips cover one another.
function anchor(h,cupped){
  const k=h.xy[9],a=h.xy[5],b=h.xy[17]
  const center={x:(a.x+b.x+2*k.x)/4,y:(a.y+b.y+2*k.y)/4}
  if(cupped)return center
  return {x:.19*center.x+.405*(h.xy[4].x+h.xy[8].x),
          y:.19*center.y+.405*(h.xy[4].y+h.xy[8].y)}
}

export function startGrip(g,s,hand,hands,stamp){
  g.cupped=hand.fist
  // The ball of a closed hand is below its fingertips. Preserve the
  // pickup offset so closing the hand cannot move or throw the prop.
  if(g.cupped){
    g.x=g.lx=g.sx
    g.y=g.ly=g.sy
  }
  g.contacts=hands
  g.pairUntil=hands.length===2?stamp+340:0
  g.pos={x:g.x,y:g.y}
  g.target={x:s.x,y:s.y}
  g.stamp=stamp
  g.history=[{time:stamp,value:s.portrait?g.y:g.x,across:s.portrait?g.x:g.y}]
  g.flickUntil=0
}

export function gripSample(g,s,hand,hands,stamp){
  // Match wrist positions across frames. Measuring the *same* hand on
  // either side of an overlap avoids jumping to a different knuckle.
  const match=g.contacts.reduce((best,h)=>distance(hand.xy[0],best.xy[0])<distance(hand.xy[0],h.xy[0])?best:h)
  const dt=clamp(stamp-g.stamp,12,160)
  const palm=g.cupped||!closedHand(hand,s.mode,true)
  const from=anchor(match,palm),to=anchor(hand,palm)
  g.contacts=hands
  g.stamp=stamp
  let dx=to.x-from.x,dy=to.y-from.y
  if(hands.length===2)g.pairUntil=stamp+340
  // The visible knuckles can swap sides when two palms overlap.
  // Discard a one-frame lateral jump while preserving the downward flick.
  if(g.cupped && s.portrait && stamp<=g.pairUntil &&
    Math.abs(dx)>max(.51*s.r,1.7*Math.abs(dy)))dx=0
  if(distance(match.xy[0],hand.xy[0])>max(2.25*hand.span,3.4*s.r))return null
  g.pos.x+=dx;g.pos.y+=dy
  const value=s.portrait?g.pos.y:g.pos.x
  const across=s.portrait?g.pos.x:g.pos.y
  const now=performance.now()
  const cutoff=s.portrait?.15:.23
  g.history=g.history.filter(p=>stamp-p.time<=190)
  for(const p of g.history){
    const travel=value-p.value,elapsed=max(32,stamp-p.time)
    if(travel>cutoff*s.r && travel*1000/elapsed>s.r*2.55 &&
      travel>Math.abs(across-p.across)*.6)g.flickUntil=now+190
  }
  g.history.push({value,across,time:stamp})
  const movement=distance(g.pos,{x:g.lx,y:g.ly})/s.r
  const response=1-exp(-dt/(12+45*exp(-movement*7)))
  return {x:g.lx+(g.pos.x-g.lx)*response,y:g.ly+(g.pos.y-g.ly)*response,dt}
}

// Extrapolate at most a fraction of one video frame between detections,
// then let the prop settle if the camera briefly loses sight of the hand.
export function followGrip(g,s){
  if(!g?.target)return
  const age=performance.now()-g.last
  const lead=min(26,age+7)*clamp((85-age)/55,0,1)/1000
  const limit=s.r*.26
  const k=1-exp(-s.dt/.016)
  const x=g.target.x+clamp(g.vx*lead,-limit,limit)
  const y=g.target.y+clamp(g.vy*lead,-limit,limit)
  s.x=clamp(s.x+(x-s.x)*k,4,s.w-4)
  s.y=clamp(s.y+(y-s.y)*k,4,s.h-4)
}
