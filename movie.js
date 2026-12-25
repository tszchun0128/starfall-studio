import {localRect,presets} from './frame.js'
const $=sel=>document.querySelector(sel)
const button=$('#record'),timer=$('#record span'),frame=$('#frame select')
const camera=$('#camera video'), take=$('#take'),video=$('#take video'),download=$('#download')
const last=document.createElement('button')
last.id='lastTake'
last.className='glass'
last.textContent='Last video'
last.hidden=true
$('#tools').appendChild(last)

function chooseFormat(audio){
  const formats=audio?[
    'video/mp4;codecs=avc1.420033,mp4a.40.2',
    'video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus'
  ]:['video/mp4;codecs=avc1.420033','video/mp4;codecs=avc1.4d0033',
    'video/webm;codecs=vp9','video/webm;codecs=vp8']
  return [...formats,'video/mp4','video/webm'].find(type=>MediaRecorder.isTypeSupported(type))
}
function drawCamera(c,box){
  const {videoWidth:w,videoHeight:h}=camera
  if(!w||!h||camera.readyState<2)return
  const scale=Math.max(box.width/w,box.height/h)
  const u=box.width/scale,v=box.height/scale
  const output=c
  if(box.feather){
    c=box.feather
    c.clearRect(0,0,box.width,box.height)
  }
  c.save()
  c.translate(box.width+(box.feather?0:box.left),box.feather?0:box.top)
  c.scale(-1,1)
  c.drawImage(camera,(w-u)*.5,(h-v)*.5,u,v,0,0,box.width,box.height)
  c.restore()
  if(box.feather){
    c.save()
    c.globalCompositeOperation='destination-in'
    c.fillStyle=box.mask
    c.fillRect(0,0,box.width,box.height)
    c.restore()
    output.drawImage(c.canvas,box.left,box.top,box.width,box.height)
  }
}

function duration(start){
  const seconds=Math.floor((performance.now()-start)/1000)
  return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')
}

export function movieStudio(s,background,message,resize,getAudio){
  let recorder,stream,canvas,pen,parts,started,includeCamera,mediaUrl,box,art,lastFrame
  const layers=[...document.querySelectorAll('main>canvas')]
  const supported=typeof MediaRecorder!=='undefined' && !!HTMLCanvasElement.prototype.captureStream
  if(!supported){
    button.title='Recording needs a browser with MediaRecorder and canvas capture'
    button.setAttribute('aria-label',button.title)
  }
  function setIndicator(active){
    s.recording=active
    s.captureScale=active?canvas.width/s.w:0
    button.setAttribute('aria-pressed',String(active))
    button.title=active?'Stop recording':'Record scene with camera if enabled'
    button.setAttribute('aria-label',button.title)
    timer.textContent=active?'0:00':'Record'
    $('#world').classList.toggle('recording',active)
    frame.disabled=active
    last.hidden=active || !mediaUrl
  }
  function end(){
    stream?.getTracks().forEach(t=>t.stop())
    stream=null
    recorder=null
    canvas=pen=art=null
    button.disabled=false
    setIndicator(false)
    resize()
  }
  function review(){
    if(!mediaUrl)return
    if(!take.open)take.showModal()
    video.currentTime=0
    video.play().catch(()=>{})
  }
  last.onclick=review
  $('#closeTake').onclick=()=>take.close()
  take.addEventListener('close',()=>video.pause())
  function finish(mime){
    try{
      if(!parts.length){message('This browser did not produce a video. Try recording in Chrome.');return}
      const blob=new Blob(parts,{type:mime||parts[0].type})
      const format=blob.type.includes('mp4')?'mp4':'webm'
      if(mediaUrl)URL.revokeObjectURL(mediaUrl)
      mediaUrl=URL.createObjectURL(blob)
      video.src=download.href=mediaUrl
      download.download='Starfall-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.'+format
      $('#takeInfo').textContent=canvas.width+' × '+canvas.height+' · '+format.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MB'
      review()
    } finally {parts=[];end()}
  }
  function composeBackground(){
    const {w,h,wide,portrait}=s
    art=document.createElement('canvas')
    art.width=canvas.width;art.height=canvas.height
    const bg=art.getContext('2d')
    bg.scale(art.width/w,art.height/h)
    const cropped=portrait&&!wide||document.documentElement.classList.contains('narrow')
    const width=cropped?h*background.naturalWidth/background.naturalHeight:w
    bg.drawImage(background,(w-width)*.64,0,width,h)
    bg.fillStyle='#02143740';bg.fillRect(0,0,w,h)
    box=localRect(camera)
    if(wide && includeCamera){
      const pane=document.createElement('canvas')
      pane.width=Math.round(box.width*art.width/w)
      pane.height=Math.round(box.height*art.height/h)
      box.feather=pane.getContext('2d')
      box.feather.scale(pane.width/box.width,pane.height/box.height)
      box.mask=box.feather.createLinearGradient(0,0,box.width,0)
      for(const u of [0,.07,.93,1])box.mask.addColorStop(u,u===0||u===1?'transparent':'black')
    }
  }
  function paint(time){
    if(!s.recording || !pen || time-lastFrame<31)return
    lastFrame=time
    timer.textContent=duration(started)
    if(!art)composeBackground()
    pen.drawImage(art,0,0,s.w,s.h)
    if(s.live && includeCamera)drawCamera(pen,box)
    for(const layer of layers)if(!layer.hidden)pen.drawImage(layer,0,0,s.w,s.h)
  }
  async function start(){
    if(!supported){message('Open the studio in Chrome or Safari to record.');return}
    button.disabled=true
    try{
      await background.decode()
      parts=[]
      const {w,h}=s
      const scale=Math.min(1920/Math.max(w,h),2)
      const even=n=>Math.max(2,Math.round(n*.5)*2)
      canvas=document.createElement('canvas')
      const [width,height]=presets[frame.value]||[even(w*scale),even(h*scale)]
      canvas.width=width
      canvas.height=height
      pen=canvas.getContext('2d',{alpha:false})
      pen.scale(canvas.width/w,canvas.height/h)
      stream=canvas.captureStream(30)
      const audio=getAudio()
      if(audio)stream.addTrack(audio)
      const mimeType=chooseFormat(!!audio)
      recorder=new MediaRecorder(stream,{...(mimeType?{mimeType}:{}),videoBitsPerSecond:8500000})
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
      recorder.onstop=e=>finish(e.target.mimeType)
      recorder.onerror=e=>{console.warn(e.error);message('Recording stopped. Your browser could not continue encoding.')}
      includeCamera=s.live
      lastFrame=-Infinity
      started=performance.now()
      setIndicator(true)
      resize()
      composeBackground()
      recorder.start(1000)
      button.disabled=false
    }catch(err){
      console.warn(err)
      end()
      message('Recording couldn’t start. Try using Chrome with sound off.')
    }
  }
  function stop(){
    if(recorder?.state==='recording'){
      button.disabled=true
      recorder.stop()
    }
  }
  button.onclick=()=>s.recording?stop():start()
  window.addEventListener('pagehide',stop)
  return {paint,invalidate(){art=null}}
}
