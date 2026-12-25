import {localRect} from './frame.js'
// Hand landmarks stay on this device. A classic worker can load MediaPipe's
// WASM boot script with importScripts, without blocking the animation loop.
async function buildTracker(paths) {
  const {FilesetResolver, HandLandmarker} = await import(paths.module)
  const simd=await FilesetResolver.isSimdSupported()
  const files=simd ? paths.simd : paths.basic
  return HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:paths.model,delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,
    minHandDetectionConfidence:.5,minHandPresenceConfidence:.49,minTrackingConfidence:.42
  })
}

// Load the face model only for Snow. Only a small set of lip measurements
// ever leaves the worker. The camera stream has no audio track.
async function buildMouth(paths) {
  const {FilesetResolver, FaceLandmarker}=await import(paths.module)
  const files=await FilesetResolver.isSimdSupported()?paths.simd:paths.basic
  return FaceLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:paths.face,delegate:'CPU'},
    runningMode:'VIDEO',numFaces:1,outputFaceBlendshapes:true,
    minFaceDetectionConfidence:.48,minFacePresenceConfidence:.5
  })
}

function lipMeasurements(result){
  const points=result.faceLandmarks?.[0]
  if(!points)return null
  const shapes=result.faceBlendshapes?.[0]?.categories||[]
  const value=key=>shapes.find(s=>s.categoryName===key)?.score||0
  return {lips:[13,14,61,291,33,263].map(i=>points[i]),
    pucker:value('mouthPucker'),funnel:value('mouthFunnel')}
}

export function mouthPose(data,videoWidth,videoHeight,rect){
  const {width:w,height:h}=rect
  const scale=Math.max(w/videoWidth,h/videoHeight)
  const [top,bottom,left,right,eye1,eye2]=data.lips.map(p=>({
    x:(rect.left||0)+w*.5+(.5-p.x)*videoWidth*scale,y:h*.5+(p.y-.5)*videoHeight*scale
  }))
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const width=Math.max(1,dist(left,right))
  const eyes=Math.max(1,dist(eye1,eye2))
  const aperture=dist(top,bottom)/width
  const rounded=width/eyes
  const blowing=(data.pucker>.43||data.funnel>.4||
    (data.pucker+data.funnel>.44&&aperture>.055)||
    (rounded<.411 && aperture>.115 && aperture<.63))
  return {x:(top.x+bottom.x)/2,y:(top.y+bottom.y)/2,width,eyes,blowing}
}

function runWorker(){
  let tracker,face,paths,failed=false
  self.onmessage=async ({data})=>{
    try {
      if(data.paths){
        paths=data.paths
        if(data.blobs){
          // A file:// page and its worker can have distinct opaque origins.
          // Recreate URLs from the packaged files inside the worker.
          const map=Object.fromEntries(Object.entries(data.blobs).map(([key,blob])=>[key,URL.createObjectURL(blob)]))
          paths=JSON.parse(JSON.stringify(paths),(_,v)=>typeof v==='string' && map[v] || v)
        }
        tracker=await buildTracker(paths)
        postMessage({ready:true})
      } else {
        let mouth=null
        const result=tracker.detectForVideo(data.image,data.time)
        if(data.face&&!failed){
          try{
            face??=await buildMouth(paths)
            mouth=lipMeasurements(face.detectForVideo(data.image,data.time))
          }catch(e){
            failed=true
            postMessage({mouthError:String(e)})
          }
        }
        postMessage({landmarks:result.landmarks,mouth,time:data.time})
      }
    } catch (e){
      postMessage({error:e.message||String(e)})
    } finally {data.image?.close()}
  }
}
function localPaths(){
  const url=name=>window.getVendor?.(name) || new URL('./vendor/'+name,document.baseURI).href
  const files=stem=>({wasmLoaderPath:url(stem+'.js'),wasmBinaryPath:url(stem+'.wasm')})
  return {module:url('vision.mjs'),model:url('hand.task'),face:url('face.task'),simd:files('vision_wasm_internal'),basic:files('vision_wasm_nosimd_internal')}
}

export function readGesture(points,videoWidth,videoHeight,rect){
  const w=rect.width,h=rect.height
  const scale=Math.max(w/videoWidth,h/videoHeight)
  const xy=points.map(p=>({x:(rect.left||0)+w/2+(.5-p.x)*videoWidth*scale,y:h/2+(p.y-.5)*videoHeight*scale}))
  const dist=(a,b)=>Math.hypot(xy[a].x-xy[b].x,xy[a].y-xy[b].y)
  const span=Math.max(dist(5,17),dist(0,9)*.8,1)
  const curled=[8,12,16,20].filter(i=>dist(i,0)<dist(i-2,0)*1.12).length
  const pointing=curled>=2 && dist(12,0)<dist(10,0)+span*.17 &&
    dist(8,0)>dist(6,0)*1.24 && dist(8,5)>span*.7 && dist(8,4)>span*.4
  const center=curled>=3 && !pointing?[5,17]:[4,8]
  const x=(xy[center[0]].x+xy[center[1]].x)/2
  const y=(xy[center[0]].y+xy[center[1]].y)/2
  return {x,y,xy,span,pointing,palm:{x:(xy[5].x+xy[17].x)/2,y:(xy[5].y+xy[17].y)/2-span*.66},pinch:dist(4,8)/span,fist:curled>=3&&!pointing,open:!curled && dist(8,20)>span*.83}
}

export function cameraControl({onStatus,onHand,onStop,onMouth,needsMouth}){
  const video=document.querySelector('video')
  const videoFrames=typeof video.requestVideoFrameCallback==='function'
  const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
  const sample=appleMobile?document.createElement('canvas').getContext('2d',{alpha:false}):null
  let faceEngine,paths,faceFailed=false
  let stream,worker,engine,busy=false,active=false,token=0,raf=0,callback=0,lastSignal=0,last=0,url
  let workerDeadline=0
  function cameraImage(){
    if(!sample)return video
    // Copy the upright picture before transferring it to the worker. Keep the
    // full camera aspect ratio so the preview crop and mirror are applied once.
    const scale=Math.min(1,640/Math.max(video.videoWidth,video.videoHeight))
    const w=Math.round(video.videoWidth*scale),h=Math.round(video.videoHeight*scale)
    const canvas=sample.canvas
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    sample.drawImage(video,0,0,w,h)
    return canvas
  }
  function videoTick(){
    if(!active)return
    callback=video.requestVideoFrameCallback(videoTick)
    lastSignal=performance.now()
    frame(lastSignal)
  }
  function checkFeed(){
    if(!active)return
    raf=requestAnimationFrame(checkFeed)
    const now=performance.now()
    if(worker && busy && workerDeadline && now>workerDeadline && !document.hidden){
      useForeground(token,'Camera frame timed out')
    }
    // Some mobile video layers stop signalling frames after a rotation or
    // interruption. Sample at up to 30 fps until the callbacks resume.
    if((!videoFrames||now-lastSignal>220) && now-last>=32)frame(now)
  }
  function endWorker(){
    workerDeadline=0
    if(worker){
      worker.onmessage=worker.onerror=null
      worker.terminate()
      worker=null
    }
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  function stop(){
    token++
    active=false
    if(videoFrames)video.cancelVideoFrameCallback?.(callback)
    cancelAnimationFrame(raf)
    endWorker()
    engine?.close()
    faceEngine?.close()
    faceEngine=null;faceFailed=false
    engine=null
    stream?.getTracks().forEach(track=>track.stop())
    stream=video.srcObject=null
    if(sample)sample.canvas.width=sample.canvas.height=0
    busy=false
    onStop()
  }
  function apply(landmarks,mouth,time){
    if(!active)return
    busy=false
    workerDeadline=0
    const rect=localRect(video)
    const hands=landmarks.map(points=>readGesture(points,video.videoWidth,video.videoHeight,rect))
    onHand(hands,time)
    if(needsMouth())onMouth(mouth ? mouthPose(mouth,video.videoWidth,video.videoHeight,rect) : null)
  }
  function fail(){
    stop()
    onStatus('Hand tracking unavailable. You can still drag and toss.')
  }
  async function useForeground(id,reason){
    if(id!==token || (active&&!worker))return
    busy=true
    endWorker()
    console.info('Using foreground hand detection.',reason)
    try{
      const hand=await buildTracker(paths)
      if(id!==token){hand.close();return}
      engine=hand
      busy=false
    }catch(e){
      if(id!==token)return
      if(!active)throw e
      console.warn(e)
      fail()
    }
  }
  function mouthError(error){
    faceFailed=true
    console.warn('Mouth tracker unavailable',error)
    onStatus('Mouth tracking unavailable. Toss the snowball by hand or drag it.')
  }
  async function frame(time){
    // WebKit can deliver a changing camera picture with mediaTime fixed at
    // zero. Both clocks above use performance.now() for increasing timestamps
    // even across stream restarts and transitions between frame sources.
    if(busy||video.readyState<2||!video.videoWidth||!video.videoHeight||time-last<10)return
    busy=true;last=time
    const id=token
    if(worker){
      const target=worker, face=needsMouth()&&!faceFailed
      workerDeadline=time+(face?20000:4000)
      let image
      try{
        image=await createImageBitmap(cameraImage())
        if(id!==token||worker!==target){image.close();return}
        target.postMessage({image,time,face},[image])
      }catch(e){
        image?.close()
        if(target===worker)useForeground(id,e)
      }
    }else{
      try{
        let lips=null
        if(needsMouth()&&!faceFailed&&!faceEngine){
          try{
            const model=await buildMouth(paths)
            if(id!==token){model.close();return}
            faceEngine=model
          }catch(e){mouthError(e)}
        }
        const image=cameraImage()
        if(faceEngine&&needsMouth()&&!faceFailed){
          try{lips=lipMeasurements(faceEngine.detectForVideo(image,time))}
          catch(e){mouthError(e)}
        }
        apply(engine.detectForVideo(image,time).landmarks,lips,time)
      }
      catch(e){console.warn(e);fail()}
    }
  }
  async function attemptWorker(paths){
    if(!window.OffscreenCanvas||!window.createImageBitmap)throw Error('Use foreground tracking')
    const code=[buildTracker,buildMouth,lipMeasurements].map(fn=>fn.toString()).join('\n')+'\n('+runWorker.toString()+')()'
    url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
    worker=new Worker(url)
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Tracker did not start')),12000)
      const id=token
      const handleError=error=>{
        clearTimeout(timeout)
        if(active)useForeground(id,error)
        else reject(error)
      }
      worker.onerror=e=>handleError(e.message)
      worker.onmessage=({data})=>{
        clearTimeout(timeout)
        if(data.error)handleError(data.error)
        else if(data.ready)resolve()
        else if(data.mouthError)mouthError(data.mouthError)
        else apply(data.landmarks,data.mouth,data.time)
      }
      worker.postMessage({paths,blobs:window.vendorBlobs})
    })
  }
  async function start(){
    const id=++token
    if(!navigator.mediaDevices?.getUserMedia){
      onStatus('Please open Starfall in Chrome or Safari to use your camera.')
      return false
    }
    try {
      const feed=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720},frameRate:{ideal:30}},audio:false})
      if(id!==token){feed.getTracks().forEach(track=>track.stop());return false}
      stream=feed
      stream.getVideoTracks()[0].onended=()=>{if(id===token)stop()}
      video.srcObject=stream
      await video.play()
      if(id!==token)return false
      paths=localPaths()
      try {await attemptWorker(paths)}
      catch(e){await useForeground(id,e)}
      if(id!==token)return false
      active=true
      last=-Infinity
      lastSignal=performance.now()
      if(videoFrames)callback=video.requestVideoFrameCallback(videoTick)
      raf=requestAnimationFrame(checkFeed)
      return true
    }catch(e){
      if(id!==token)return false
      stop()
      const note=e.name==='NotAllowedError'?'Camera access is off. Allow it in browser settings or play by dragging.':
        ['NotFoundError','NotReadableError','OverconstrainedError'].includes(e.name)?'No camera available. You can drag to play.':'Couldn’t start hand tracking. You can drag to play.'
      onStatus(note)
      console.warn(e.message)
      return false
    }
  }
  window.addEventListener('pagehide',stop)
  return {start,stop}
}
