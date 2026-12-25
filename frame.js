// The camera, HTML controls and drawing layers all share these coordinates,
// even when a landscape video frame is scaled to fit a portrait display.
const root=document.querySelector('#world')
const picker=document.querySelector('#frame select')
export const presets={'16:9':[1920,1080],'16:10':[1920,1200],'9:16':[1080,1920]}
const requestedFrame=new URLSearchParams(location.search).get('frame')
if(Object.hasOwn(presets,requestedFrame))picker.value=requestedFrame
export function localRect(node){
  const parent=root.getBoundingClientRect(),rect=node.getBoundingClientRect()
  const scale=root.clientWidth/parent.width
  return {left:(rect.left-parent.left)*scale,top:(rect.top-parent.top)*scale,
    right:(rect.right-parent.left)*scale,bottom:(rect.bottom-parent.top)*scale,
    width:rect.width*scale,height:rect.height*scale}
}
export function localPoint(event){
  const parent=root.getBoundingClientRect(),scale=root.clientWidth/parent.width
  return {x:(event.clientX-parent.left)*scale,y:(event.clientY-parent.top)*scale}
}
export function fitStudio(s){
  const frame=picker.value
  const fit=frame==='fit'
  const {innerWidth:width,innerHeight:height}=window
  if(!s.recording){
    // Integer multiples of the selected ratio produce exact canvas bounds.
    const [x,y]=fit?[width,height]:frame.split(':').map(Number)
    const units=fit?1:Math.max(x<y?48:59,Math.floor(Math.min(width/x,height/y)))
    root.style.width=x*units+'px'
    root.style.height=y*units+'px'
    document.querySelector('#frame span').textContent=fit?'Fit':frame
  }
  root.style.setProperty('--fit',Math.min(1,width/root.clientWidth,height/root.clientHeight))
  return fit
}
