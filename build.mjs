// No package manager or build-time network access required.
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {dirname,posix} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(dirname(fileURLToPath(import.meta.url)))
const read=p=>readFileSync(p,'utf8')
const b64=p=>readFileSync(p).toString('base64')
const packed=Object.fromEntries(readdirSync('assets').filter(k=>/\.(webp|png)$/.test(k))
  .map(filename=>[filename.split('.')[0],'data:image/'+filename.split('.')[1]+';base64,'+b64('assets/'+filename)]))
const sources={}
function include(path){
  if(sources[path])return
  const src=read(path)
  for(const [,relative] of src.matchAll(/from\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)){
    include(posix.join(posix.dirname(path),relative))
  }
  sources[path]=src
}
include('main.js')
const deps=Object.fromEntries(readdirSync('vendor').filter(f=>/\.(mjs|wasm|task|js)$/.test(f)&&f!=='three.js')
  .map(f=>[f,b64('vendor/'+f)]))
const license=readdirSync('vendor').filter(f=>f.endsWith('LICENSE')).map(f=>f+'\n'+read('vendor/'+f)).join('\n\n')
const css=read('style.css').replace(/url\(\.\/assets\/([^)]*)\)/g,(_,file)=>{
  if(file==='night.png')return 'var(--scenery)'
  return 'url(data:font/woff2;base64,'+b64('assets/'+file)+')'
})
async function start(bundle){
  function bytes(b){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(b)
    const input=atob(b),out=new Uint8Array(input.length)
    for(let i=0;i<input.length;i++)out[i]=input.charCodeAt(i)
    return out
  }
  const stream=new Blob([bytes(bundle)]).stream().pipeThrough(new DecompressionStream('gzip'))
  const {packed,sources,deps}=await new Response(stream).json()
  window.packed=packed
  packed.night=URL.createObjectURL(new Blob([bytes(packed.night.split(',')[1])],{type:'image/png'}))
  document.documentElement.style.setProperty('--scenery','url('+packed.night+')')
  const urls={}
  const url=(v,type='text/javascript')=>URL.createObjectURL(new Blob([v],{type}))
  window.vendorBlobs={}
  window.getVendor=file=>{
    if(!urls[file]){
      const mime=file.endsWith('.wasm')?'application/wasm':file.endsWith('.task')?'application/octet-stream':'text/javascript'
      const blob=new Blob([bytes(deps[file])],{type:mime})
      urls[file]=URL.createObjectURL(blob)
      window.vendorBlobs[urls[file]]=blob
    }
    return urls[file]
  }
  for(const [path,src] of Object.entries(sources)){
    const root='https://local.invalid/'+path
    const code=src.replace(/from\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g,
      (_,relative)=>'from "'+urls[new URL(relative,root).pathname.slice(1)]+'"')
    urls[path]=url(code)
  }
  await import(urls['main.js'])
}
const data=gzipSync(Buffer.from(JSON.stringify({packed,sources,deps})),{level:7}).toString('base64')
// Version the entire import graph together, including imports inside art/.
// Changing only the entry URL would still let Chrome reuse obsolete exports.
const revision=createHash('sha256').update(JSON.stringify(sources)).update(css).digest('hex').slice(0,12)
const imports=Object.fromEntries(Object.keys(sources).map(p=>['./'+p,'./'+p+'?v='+revision]))
const mapTag=/<script type="importmap" id="studio-versions">[\s\S]*?<\/script>/
const startTag=/<script type="module" id="studio-start">[\s\S]*?<\/script>/
const cssTag=/<link rel="stylesheet" href="\.\/style\.css(?:\?v=[a-f0-9]+)?">/
const template=read('index.html')
if(![mapTag,startTag,cssTag].every(tag=>tag.test(template)))throw Error('Missing studio entry tags')
const site=template
  .replace(mapTag,()=>'<script type="importmap" id="studio-versions">'+JSON.stringify({imports},null,2)+'</script>')
  .replace(cssTag,'<link rel="stylesheet" href="./style.css?v='+revision+'">')
const html=template
  .replace(/<script id="local-entry">.*?<\/script>/,'')
  .replace(mapTag,'')
  .replace(cssTag,()=>'<style>'+css+'</style>')
  .replace(startTag,()=>
    '<script type="text/plain" id="third-party-licenses">'+license+'</script>\n<script type="module">('+start.toString()+')("'+data+'")</script>')
writeFileSync('Starfall Studio.html',html)
if(template!==site)writeFileSync('index.html',site)
console.log('Starfall Studio.html',Math.round(html.length/1048576*10)/10,'MiB')
