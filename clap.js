// Measure the closing distance in hand widths. Reversing the order of
// detections does not change the distance or the point of impact.
export function snowClap(){
  let history=[],lastApproach=0
  const knuckles=h=>({
    x:(h.xy[5].x+h.xy[9].x+h.xy[17].x)/3,
    y:(h.xy[5].y+h.xy[9].y+h.xy[17].y)/3
  })
  function clear(){history=[];lastApproach=0}
  function update(hands,s,now){
    if(s.mode!=='snow'||!s.planted||!['held','idle'].includes(s.phase)){
      clear()
      return false
    }
    history=history.filter(p=>now-p.time<440)
    if(hands.length!==2){
      // Palms sometimes occlude one another for the actual contact frame.
      return lastApproach>0 && now-lastApproach<125
    }
    const [a,b]=hands.map(knuckles)
    const unit=Math.max(s.r*.82,(hands[0].span+hands[1].span)*.5)
    const gap=Math.hypot(a.x-b.x,a.y-b.y)
    const near=Math.hypot((a.x+b.x)/2-s.x,(a.y+b.y)/2-s.y)<s.r*.83+unit*1.08
    const closing=history.some(p=>{
      const approach=(p.gap-gap)/Math.max(p.unit,unit)
      return p.gap>1.53*p.unit && approach>.48 && approach*1000>2.8*(now-p.time)
    })
    history.push({gap,unit,time:now})
    lastApproach=near && closing && gap<1.72*unit?now:0
    return near && closing && gap<1.3*unit
  }
  return {clear,update}
}
