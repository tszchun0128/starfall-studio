// Positions are in mirrored camera coordinates. Use each palm as a ruler
// so the same poses work up close, at a distance and in portrait video.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

function heart(a,b){
  const u=(a.span+b.span)/2
  const [l,r]=a.xy[5].x<b.xy[5].x?[a.xy,b.xy]:[b.xy,a.xy]
  const top=mid(l[8],r[8]),bottom=mid(l[4],r[4])
  // Both thumb tips make the bottom point. The index fingers curl inward
  // from opposite sides to make the notch between the two lobes.
  if(distance(l[4],r[4])>.62*u || distance(l[8],r[8])>.66*u)return
  if(bottom.y-top.y<.38*u || Math.abs(bottom.x-top.x)>.74*u)return
  if(top.x-l[6].x<.22*u || r[6].x-top.x<.22*u || r[6].x-l[6].x<.91*u)return
  if(Math.max(l[6].y,r[6].y)>top.y+.23*u || distance(l[0],r[0])<u)return
  return {kind:'heart',...mid(top,bottom)}
}

function oneHand(h,s){
  const {xy:p,span:u}=h
  const d=(a,b)=>distance(p[a],p[b])
  const tucked=i=>d(0,i)<d(0,i-2)+.14*u
  // A finger's base is three landmarks before its tip (8 → 5, 12 → 9).
  // Check the V's spread separately from each finger's extension.
  const extended=i=>d(0,i)>d(0,i-2)+.18*u && d(i,i-3)>.64*u
  if(!tucked(16)||!tucked(20))return
  if(extended(8)&&extended(12)&&d(8,12)>.42*u&&d(8,12)>d(6,10)*1.12){
    return {kind:'v',...mid(p[8],p[12])}
  }
  // A small finger heart has two raised, crossing tips above three
  // folded fingers. Leave ordinary pinches on a prop to the grab handler.
  if(!tucked(12)||d(4,8)>.5*u || d(4,8)<.045*u)return
  const tips=mid(p[4],p[8])
  if(Math.max(p[4].y,p[8].y)>Math.min(p[12].y,p[5].y)-.13*u)return
  const crossed=(p[4].x-p[8].x)*(p[3].x-p[7].x)<0
  const nearProp=distance(tips,s)<s.r*(s.mode==='snow'?1.8:2.6)
  if(!crossed && (nearProp || d(3,7)<.21*u || d(4,8)>.31*u))return
  return {kind:'small',...tips}
}

export function greetingSigns(){
  let current=null,since=0,last=0,locked=false
  function clear(){current=null;since=last=0;locked=false}
  function update(hands,s,now){
    const pose=(hands.length===2 && heart(...hands)) || hands.map(h=>oneHand(h,s)).find(Boolean)
    if(!pose){
      if(now-last>260)clear()
      return null
    }
    if(now-last>260)clear()
    if(!current || current.kind!==pose.kind || now-last>145){
      current=pose
      since=now
    }else{
      current.x+=(pose.x-current.x)*.58
      current.y+=(pose.y-current.y)*.58
    }
    last=now
    const progress=Math.min(1,(now-since)/(pose.kind==='small'?720:460))
    const fire=!locked && progress>=1
    if(fire)locked=true
    return {...current,progress,fire,locked}
  }
  return {update,clear}
}
