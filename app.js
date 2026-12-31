const $=id=>document.getElementById(id), assets=/*ASSETS*/, data=/*MODELS*/
const themes=['东方华裳','津门旧梦','璀璨红毯','未来纪元','幻境王国','职业梦想']
const names='桃花笺 凤鸣 玄甲 锦绣 碧玉 青衫 绅士 风衣 玫瑰 初雪 星宴 极光 战甲 霓虹 星航 光速 森灵 粉晶 星术师 骑士 科研 飞行员 医生 探险家'.split(' ')
const stage=$('stage'),ctx=stage.getContext('2d',{willReadFrequently:true}),cam=$('cam'),status=$('status')
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const load=async src=>{let im=new Image;im.src=src;await im.decode();return im}
const pics={}
document.body.style.setProperty('--hero','url(data:image/webp;base64,'+assets.hero+')')
await Promise.all(Object.keys(assets).map(async k=>pics[k]=await load('data:image/webp;base64,'+assets[k])))
let original=false
let selected=1,stream,source,session=0,active=false,pose,hands,modelPromise,handPromise,poseFailed=false,handFailed=false,box=null,mask=null,seg=true,soft=true,zoom=1,dx=0,dy=0,drag,dirty=false,flash=0,busy=false,rec,finish=0,lastTime=0,lastHand=0,vSince=0,vHeld=false,wave=null,cool=0,lastSeen=0,miss=false,outputURL,ac,timer
const group=()=>Math.floor(selected/4)
const atlas=names.map((_,i)=>{
 const c=canvas(362,362),g=c.getContext('2d',{willReadFrequently:true})
 g.drawImage(pics['look'+Math.floor(i/12)],i%4*362,Math.floor(i%12/4)*362,362,362,0,0,362,362)
 return c
})
function thumb(i){let c=canvas(240,240);c.getContext('2d',{willReadFrequently:true}).drawImage(atlas[i],0,0,240,240);return c}
$('total').textContent='06 系列　 /　24 套造型'
themes.forEach((t,i)=>{
 let b=document.createElement('button'),j=[1,4,8,12,16,21][i]
 b.innerHTML='<span><b>0'+(i+1)+'</b>'+t+'</span>';b.append(thumb(j));b.onclick=()=>{select(j);start()};$('tiles').append(b)
})
function select(i){
 selected=(i+24)%24;flash=performance.now();$('theme').textContent=themes[group()];$('series').textContent='COLLECTION　0'+(group()+1)+'　/　06'
 $('looks').replaceChildren()
 for(let j=group()*4;j<group()*4+4;j++){
 let b=document.createElement('button');b.textContent=names[j];b.append(thumb(j));b.classList.toggle('on',j===selected);b.onclick=()=>select(j);$('looks').append(b)
 }
 if(ac?.state==='running')tone(784,.08,1)
}
$('prev').onclick=()=>select(group()*4-4);$('next').onclick=()=>select(group()*4+4)
function tone(hz,amp,len){let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime;o.frequency.value=hz;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(amp,t+.07);g.gain.exponentialRampToValueAtTime(.0001,t+len);o.connect(g).connect(ac.destination);o.start();o.stop(t+len)}
$('sound').onclick=async()=>{
 if(!ac)ac=new AudioContext()
 if(timer){clearInterval(timer);timer=null;await ac.suspend()}else{
 await ac.resume();let n=0;const beat=()=>{tone([330,494,659,740,587,494,440,370,294,440,554,659,494,370,330,247][n],.034,2.9);if(n%4===0)tone([165,147,110,123][n/4],.048,4.2);n=(n+1)%16};beat();timer=setInterval(beat,760)}
 $('sound').classList.toggle('on',!!timer);$('sound').textContent=timer?'♫　静音':'♫　音乐'
}
$('full').onclick=async()=>{try{document.fullscreenElement?await document.exitFullscreen():await document.documentElement.requestFullscreen()}catch{info('浏览器暂不支持全屏','可以在电脑浏览器中按 F11 进入全屏。')}}
function info(title,desc){$('why').textContent=title;$('tips').textContent=desc;$('help').showModal()}
$('dismiss').onclick=()=>$('help').close()
const bytes=k=>{
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(data[k])
 let s=atob(data[k]),b=new Uint8Array(s.length)
 for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i)
 return b
}
const url=(k,type)=>URL.createObjectURL(new Blob([bytes(k)],{type}))
let vision,files,parts,joints,cut,chin,swap=false,lastParts=0
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
async function init(){
 vision=await import(data.js?url('js','text/javascript'):base+'/vision_bundle.mjs')
 files=data.js?{wasmLoaderPath:url('loader','text/javascript'),wasmBinaryPath:url('wasm','application/wasm')}:await vision.FilesetResolver.forVisionTasks(base+'/wasm')
 const tracker=await vision.PoseLandmarker.createFromOptions(files,{baseOptions:options('pose'),runningMode:'IMAGE',numPoses:1,outputSegmentationMasks:false,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4})
 try{
 parts=await vision.ImageSegmenter.createFromOptions(files,{baseOptions:data.js?{modelAssetBuffer:bytes('multi')}:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite'},runningMode:'VIDEO',outputCategoryMask:true,outputConfidenceMasks:false})
 }catch(e){console.warn('衣物分割未启动',e)}
 pose=tracker;dirty=paint=true
}
function options(k){return data.js?{modelAssetBuffer:bytes(k)}:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/'+(k==='pose'?'pose_landmarker/pose_landmarker_lite':'hand_landmarker/hand_landmarker')+'/float16/1/'+(k==='pose'?'pose_landmarker_lite':'hand_landmarker')+'.task'}}
function prepare(live){
 modelPromise??=init().catch(e=>{console.error(e);poseFailed=true})
 if(live)handPromise??=modelPromise.then(async()=>{if(pose)hands=await vision.HandLandmarker.createFromOptions(files,{baseOptions:options('hand'),runningMode:'VIDEO',numHands:1})}).catch(e=>{console.warn(e);handFailed=true})
}
function leave(){
 if($('lab').open)closePortrait()
 session++;active=false;busy=false;clearTimeout(autoStop);if(rec?.state==='recording')rec.stop()
 stream?.getTracks().forEach(t=>t.stop());cam.srcObject=null;stream=null;source=null;mask=cut=joints=chin=null;box=null;wave=null;vSince=0;vHeld=false;drag=null;miss=false;lastSeen=0
 $('welcome').hidden=false;$('studio').hidden=true;$('count').textContent='';$('tune').hidden=true;$('fit').classList.remove('on');$('start').textContent='开启魔镜　 ⟶';$('record').textContent='录短片';$('snap').disabled=false
 ctx.clearRect(0,0,stage.width,stage.height);clearReview()
}
$('back').onclick=$('home').onclick=leave
addEventListener('pagehide',leave)
async function start(){
 leave();let id=session;$('start').textContent='等待授权…'
 try{
 if(!navigator.mediaDevices?.getUserMedia)throw Error('insecure')
 const s=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:960},facingMode:'user'},audio:false})
 if(id!==session){s.getTracks().forEach(t=>t.stop());return}
 stream=s;cam.srcObject=s;await cam.play();if(id===session)open(cam)
 }catch(e){if(id!==session)return;leave();info('暂时无法开启摄像头',e.name==='NotAllowedError'?'请在地址栏的网站权限里允许摄像头，再重新打开魔镜。也可以上传正面半身照。':e.message==='insecure'?'请解压后用桌面版 Chrome 或 Edge 直接打开 Mirror_v1.1.html，或通过 localhost / HTTPS 访问。':'请检查摄像头是否连接或被占用，也可在这里用正面半身照片试衣。')}
}
$('start').onclick=start
document.querySelectorAll('.file').forEach(b=>b.onclick=()=>{$('help').close();$('pick').click()})
$('pick').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;let u=URL.createObjectURL(f);e.target.value=''
 try{let im=await load(u);leave();open(im)}catch{info('照片无法读取','请换一张 JPG 或 PNG 正面半身照。')}finally{URL.revokeObjectURL(u)}
}
let frame,g,mini,mgx,paint=true
function open(im){
 original=im!==cam;$('original').hidden=!original;$('original').textContent='查看试穿预览'
 $('record').hidden=original;$('snap').hidden=original
 $('wave').hidden=im!==cam;$('snap').textContent=im===cam?'拍照 · 3s':'保存预览'
 detail=null;source=im;active=true;dirty=true;if(!original)prepare(true);select(selected);reset()
 let w=im.videoWidth||im.naturalWidth,h=im.videoHeight||im.naturalHeight,r=Math.min(1440/w,1440/h,1)
 frame=canvas(Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r)));g=frame.getContext('2d',{willReadFrequently:true})
 let k=(im===cam?384:640)/Math.max(frame.width,frame.height)
 mini=canvas(Math.max(1,Math.round(frame.width*k)),Math.max(1,Math.round(frame.height*k)));mgx=mini.getContext('2d',{willReadFrequently:true});paint=true
 $('welcome').hidden=true;$('studio').hidden=false;seg=soft=true;sync();cool=performance.now()+1300
 resize();loop(session)
}
function resize(){
 if(!active||rec?.state==='recording')return
 let r=1440/Math.max(innerWidth,innerHeight)
 stage.width=Math.round(innerWidth*r/2)*2;stage.height=Math.round(innerHeight*r/2)*2
}
addEventListener('resize',resize)
function sync(){paint=true;for(let [k,val] of [['bg',seg],['beauty',soft],['fit',!$('tune').hidden]])$(k).classList.toggle('on',val)}
$('bg').onclick=()=>{seg=!seg;sync()};$('beauty').onclick=()=>{soft=!soft;sync()}
$('fit').onclick=()=>{$('tune').hidden=!$('tune').hidden;sync()}
function reset(){zoom=1;dx=dy=0;$('size').value=100}
$('reset').onclick=reset;$('size').oninput=e=>zoom=e.target.value/100
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,dx,dy]}
stage.onpointermove=e=>{if(drag){dx=drag[2]+(e.clientX-drag[0])/innerWidth;dy=drag[3]+(e.clientY-drag[1])/innerHeight}}
stage.onpointerup=stage.onpointercancel=()=>drag=null
function track(t){
 let w=frame.width,h=frame.height
 pose.detect(mini,r=>{
 const p=r.landmarks[0]
 if(!p||Math.min(p[11].visibility,p[12].visibility)<.32){if(dirty||t-lastSeen>650){miss=true;mask=cut=joints=chin=null;box=null}return}
 let [l,b]=[p[11],p[12]].sort((a,b)=>a.x-b.x),mid=(l.x+b.x)/2,y=(l.y+b.y)/2
 let width=Math.hypot((b.x-l.x)*w,(b.y-l.y)*h)
 if(width<w*.06||width>w*1.2||y>1.15||y<.02){miss=true;mask=cut=joints=chin=null;box=null;return}
 lastSeen=t;miss=false
 const ear=Math.hypot((p[7].x-p[8].x)*w,(p[7].y-p[8].y)*h)
 if(ear>.20*width&&ear<.85*width)width=Math.max(width,ear*1.96)
 if(Math.min(p[23].visibility,p[24].visibility)>.6){
  let torso=((p[23].y+p[24].y)/2-y)*h
  width=Math.max(width,Math.min(torso*.66,width*1.35))
 }
 let values=[source===cam?1-mid:mid,y,width,Math.max(-.45,Math.min(.45,Math.atan2((b.y-l.y)*h,(b.x-l.x)*w)))*(source===cam?-1:1),p[0].y]
 box=box?box.map((v,i)=>v+(values[i]-v)*.56):values
 joints=p.map((v,i)=>{
  const old=joints?.[i],a=old&&old.visibility>.45?.66:1
  return {...v,x:v.x*a+(old?.x||0)*(1-a),y:v.y*a+(old?.y||0)*(1-a)}
 })
 })
 if(parts&&box&&(dirty||t-lastParts>105)){
  try{parts.segmentForVideo(mini,t,r=>separate(r.categoryMask));lastParts=t}
  catch(e){console.warn(e);parts=cut=mask=null}
 }
}
// MediaPipe multiclass labels: background, hair, skin, face, clothing, accessories.
function separate(m){
 const w=m.width,h=m.height,ids=m.getAsUint8Array()
 if(!mask||mask.width!==w||mask.height!==h){mask=canvas(w,h);cut=canvas(w,h)}
 const a=mask.getContext('2d',{willReadFrequently:true}),b=cut.getContext('2d',{willReadFrequently:true}),all=a.createImageData(w,h),front=b.createImageData(w,h)
 const nose=joints[0],span=box[2]/frame.width*w,neckY=box[1]*h
 let bottom=0
 for(let y=0;y<h;y++){
  let count=0
  for(let x=0;x<w;x++){
   const i=y*w+x,id=ids[i],offset=4*i+3
   if(!id)continue
   all.data[offset]=255
   const head=Math.abs(x-nose.x*w)<span*.45&&y<neckY+span*.1
   if(id===3&&head&&Math.abs(x-nose.x*w)<span*.15)count++
   if(id===1||id===3||(id===5&&head&&y<neckY-span*.15))front.data[offset]=255
  }
  if(count>span*.045)bottom=y
 }
 let est=bottom>nose.y*h&&bottom<neckY+span*.12?bottom/h:nose.y+.22*span/h
 chin=chin?chin*.42+est*.58:est
 a.putImageData(all,0,0);b.putImageData(front,0,0)
 // A separate layer keeps fingers visible even when they cross the garment.
 b.save();b.strokeStyle='#fff';b.lineCap='round'
 for(const k of [15,16]){
  const wrist=joints[k]
  if(wrist.visibility<.42)continue
  for(let i=k+2;i<=k+6;i+=2){
   b.lineWidth=span*.165;b.beginPath();b.moveTo(wrist.x*w,wrist.y*h);b.lineTo(joints[i].x*w,joints[i].y*h);b.stroke()
  }
 }
 b.restore()
 const pix=b.getImageData(0,0,w,h)
 for(let i=0;i<ids.length;i++)if(ids[i]!==2)pix.data[i*4+3]=front.data[i*4+3]
 b.putImageData(pix,0,0)
}
const clamp=(x,l,r)=>Math.max(l,Math.min(r,x))
const length2=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
let detail
function dress({W,H,w,h,s,ax,ay,left,top,sw,angle,use}){
 const unit=sw*s,wide=unit*zoom,tex=atlas[selected]
 const point=i=>{let p=joints[i];return {x:left+(source===cam?1-p.x:p.x)*w*s,y:top+p.y*h*s,v:p.visibility}}
 const down={x:-Math.sin(angle),y:Math.cos(angle)}
 const jaw=use&&chin?top+chin*h*s:ay-.22*unit
 if(use){
  const base=ay-dy*H
  ay=clamp(base,jaw+.17*unit,jaw+.285*unit)+dy*H
 }
 const neck=use?clamp((jaw-(ay-dy*H))/unit+.026,-.25,-.09):-.15
 let end={x:ax+down.x*unit*1.42,y:ay+down.y*unit*1.42}
 if(joints){
  let hips=mix(point(23),point(24),.5)
  if(hips.y>ay+unit*.65){
   end.x=ax+clamp(hips.x-(ax-dx*W),-unit*.5,unit*.5)
   end.y=ay+clamp(hips.y-(ay-dy*H),unit*1.12,unit*1.85)
  }
 }
 const hem=Math.max(end.y+.16*wide,H-1.85*wide<ay?H+.19*wide:0)
 if(use){
  if(hem<H){
   ctx.save();ctx.beginPath();ctx.rect(0,hem-.14*wide,W,H);ctx.clip();ctx.drawImage(frame,left,top,w*s,h*s);ctx.restore()
  }
  // Keep a continuous neckline where a scarf or a tall collar used to be.
  const nx=clamp((point(7).x+point(8).x)*.5,ax-.26*unit,ax+.26*unit)
  const pixel=g.getImageData(clamp(Math.round((nx-left)/s),0,w-1),clamp(Math.round((jaw-top)/s-sw*.065),0,h-1),1,1).data
  const color=pixel[3]>90?Array.from(pixel.slice(0,3)):[180,131,105]
  const shade=ctx.createLinearGradient(nx,jaw-.04*unit,nx,jaw+.13*unit)
  for(const [at,f] of [[0,.71],[.6,.94],[1,.68]])shade.addColorStop(at,'rgb('+color.map(c=>Math.round(c*f)).join(',')+')')
  ctx.beginPath();ctx.moveTo(nx-.116*unit,jaw-.12*unit);ctx.lineTo(nx+.116*unit,jaw-.12*unit)
  ctx.lineTo(ax+.127*wide,ay+.08*wide);ctx.lineTo(ax-.127*wide,ay+.08*wide);ctx.closePath()
  ctx.fillStyle=shade;ctx.fill()
  ctx.save();ctx.clip();ctx.globalAlpha=.38
  ctx.drawImage(frame,left,top,w*s,h*s);ctx.restore()
 }else{ctx.drawImage(frame,left,top,w*s,h*s)}
 // Crop the sleeves from the outer strips, matching the flare toward each cuff.
 const arms=[]
 for(const side of [-1,1]){
  const k=joints?(point(11).x<point(12).x?11:12):11,i=side<0?k:23-k
  const shoulder={x:ax+side*.5*wide*Math.cos(angle),y:ay+side*.5*wide*Math.sin(angle)+.087*wide}
  const follow=(n,a,ratio)=>{
   let straight={x:a.x+side*.105*wide,y:a.y+ratio*unit}
   if(!joints)return straight
   let p=point(n),d=length2(a,p)
   if(d<.07*unit||d>2.3*unit)return straight
   return mix(straight,p,clamp((p.v-.23)/.37,0,1))
  }
  const elbow=follow(i+2,shoulder,.695),wrist=follow(i+4,elbow,.69)
  arms.push({side,shoulder,elbow,wrist})
 }
 function sleeve(a,b,side,lower){
  const len=length2(a,b)
  if(len<1)return
  ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(a.x-b.x,b.y-a.y));ctx.scale(side,1)
  const r=wide*(lower?.148:.174),cap=lower?.128*wide:.103*wide
  ctx.beginPath();ctx.moveTo(-r,0);ctx.bezierCurveTo(-r,-cap*1.35,r,-cap*1.35,r,0)
  ctx.lineTo(r,len);ctx.quadraticCurveTo(0,len+(lower?.026:.18)*wide,-r,len);ctx.closePath();ctx.clip()
  // Warp consecutive texture bands to follow the taper of the original sleeve.
  const total=len+cap+(lower?.03:.10)*wide
  for(let n=0;n<18;n++){
   const v=(lower?.48:.155)+(lower?.47:.405)*n/18
   const u=.70+v*.07,strip=.146
   const x=side>0?u:1-u-strip
   if(side<0)ctx.scale(-1,1)
   ctx.drawImage(tex,x*362,v*362,strip*362,(lower?.47:.405)*362/18+1,-r,-cap+total*n/18,2*r,total/18+1)
   if(side<0)ctx.scale(-1,1)
  }
  ctx.restore()
 }
 for(const a of arms)sleeve(a.shoulder,a.elbow,a.side,false)
 // Piecewise horizontal warp between shoulder and hip instead of rotating a single card.
 const y0=ay+neck*unit-.012*wide,bodyW=wide*1.88
 ctx.save();ctx.translate(ax,ay);ctx.rotate(angle)
 const localEnd=(end.x-ax)*Math.cos(angle)+(end.y-ay)*Math.sin(angle)
 const height=hem-y0
 for(let j=0;j<54;j++){
  let t=j/54,curve=clamp((t-.12)/.88,0,1)
  let half=t<.15?.324:t<.32?.324-(t-.15)*.555:.23+.055*Math.max(0,t-.59)
  let stretch=t<.17?1:1+.075*curve
  ctx.drawImage(tex,(.5-half)*362,t*362,half*724,362/54+.6,curve*localEnd-half*bodyW*stretch,y0-ay+t*height,2*half*bodyW*stretch,height/54+1)
 }
 ctx.restore()
 for(const a of arms)sleeve(a.elbow,a.wrist,a.side,true)
 if(use){
  if(!detail||detail.width!==w||detail.height!==h)detail=canvas(w,h)
  let d=detail.getContext('2d',{willReadFrequently:true});d.clearRect(0,0,w,h);d.drawImage(frame,0,0)
  d.save();d.globalCompositeOperation='destination-in'
  if(source===cam){d.translate(w,0);d.scale(-1,1)}
  d.drawImage(cut,0,0,w,h);d.restore();ctx.drawImage(detail,left,top,w*s,h*s)
 }
}
$('wave').onclick=()=>{swap=!swap;$('wave').classList.toggle('on',swap);$('wave').textContent=swap?'挥手换装 · 开':'挥手换装 · 关';wave=null}
function gesture(t){
 let p=hands.detectForVideo(mini,t).landmarks[0]
 if(!p){vSince=0;vHeld=false;wave=null;return}
 let d=i=>Math.hypot(p[i].x-p[0].x,p[i].y-p[0].y)
 let v=d(8)>d(6)*1.18&&d(12)>d(10)*1.18&&d(16)<d(14)*1.12&&d(20)<d(18)*1.12
 if(v){wave=null;if(!vSince)vSince=t;if(t-vSince>540&&!vHeld&&!busy){vHeld=true;snap()}return}
 vHeld=false;vSince=0
 if(!swap||t<cool||busy||d(16)<d(14)||d(8)<d(6)){wave=null;return}
 let x=1-p[9].x
 if(!wave||t-wave.t>750)wave={x,t}
 if(Math.abs(x-wave.x)>.155){select(selected+Math.sign(x-wave.x));wave=null;cool=t+1150}
}
function cover(im,x,y,w,h){let s=Math.max(stage.width/w,stage.height/h);ctx.drawImage(im,x,y,w,h,(stage.width-w*s)/2,(stage.height-h*s)/2,w*s,h*s)}
function render(t){
 let W=stage.width,H=stage.height,w=frame.width,h=frame.height,vertical=W/H<1.2
 let use=seg&&mask&&box
 if(paint||source===cam){mgx.drawImage(source,0,0,mini.width,mini.height);paint=false;g.save();g.clearRect(0,0,w,h)
 if(source===cam){g.translate(w,0);g.scale(-1,1)}
 
 g.drawImage(source,0,0,w,h)
 if(soft){g.globalAlpha=.35;g.drawImage(mini,0,0,w,h);g.globalCompositeOperation='screen';g.globalAlpha=.06;g.fillStyle='#ffe1d3';g.fillRect(0,0,w,h);g.globalAlpha=1}
 if(use){g.filter='none';g.globalCompositeOperation='destination-in';g.drawImage(mask,0,0,w,h)}
 g.restore()}
 ctx.fillStyle='#120d15';ctx.fillRect(0,0,W,H)
 if(use){cover(pics.sets,group()%3*418+3,Math.floor(group()/3)*627+3,412,621);ctx.fillStyle='#180e1c44';ctx.fillRect(0,0,W,H)}
 else {ctx.save();ctx.globalAlpha=.3;cover(frame,0,0,w,h);ctx.restore()}
 const [cx,cy,sw,angle,nose]=box||[.5,.43,w*.38,0,.22]
 let s=H/h
 if(use){
  const openArms=joints[13].visibility>.55&&joints[14].visibility>.55&&Math.abs(joints[13].x-joints[14].x)*w>1.52*sw
  const fit=openArms?Math.min(.27,W/H*.172):(vertical?.32:.39)
  s=Math.max(s,Math.min(H*fit/sw,s*4.6))
 }
 const x=Math.max(W*.04,Math.min(W*.96,vertical?W*.5:W*.44)),top=Math.min(0,Math.max(H-h*s,H*(vertical?.20:.24)-nose*h*s))
 let left=x-cx*w*s
 if(!use&&w*s>=W)left=Math.min(0,Math.max(W-w*s,left))
 let ax=left+cx*w*s+dx*W,ay=top+cy*h*s+dy*H
 if(box)dress({W,H,w,h,s,ax,ay,left,top,sw,angle,use})
 else ctx.drawImage(frame,left,top,w*s,h*s)
 let glow=Math.max(0,1-(t-flash)/680)
 ctx.save();ctx.globalCompositeOperation='screen'
 for(let i=0;i<45;i++){let xx=W*(.5+.49*Math.sin(i*42+t*.00007)),yy=H*(1-((i*.317+t*.000045)%1));ctx.globalAlpha=.15+.22*(1+Math.sin(i+t*.002));ctx.fillStyle='#ffda8c';ctx.beginPath();ctx.arc(xx,yy,1+i%3,0,7);ctx.fill()}
 if(glow){let grad=ctx.createLinearGradient(0,0,0,H);for(let [p,a] of [[0,0],[.5,.42],[1,0]])grad.addColorStop(p,'rgba(255,216,137,'+a*glow+')');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H)}
 ctx.restore()
}
let lastDraw=''
function loop(id){
 if(!active||id!==session)return
 requestAnimationFrame(()=>loop(id))
 if($('review').open||$('lab').open)return
 if(!busy){$('snap').disabled=$('record').disabled=!box}
 const t=performance.now()
 if(!original&&pose&&!poseFailed&&(dirty||(source===cam&&t-lastTime>85))){
 try{mgx.drawImage(source,0,0,mini.width,mini.height);track(t);paint=true;dirty=false;lastTime=t}catch(e){poseFailed=true;console.warn(e)}}
 if(hands&&!handFailed&&source===cam&&t-lastHand>135){try{gesture(t);lastHand=t}catch(e){handFailed=true;console.warn(e)}}
 if(original){
  const W=stage.width,H=stage.height,w=source.naturalWidth,h=source.naturalHeight,tall=W/H<1.2
  const f=Math.min((tall?.94:.65)*W/w,(tall?.50:.91)*H/h)
  const stamp='photo'+W+'x'+H
  if(lastDraw!==stamp||paint){
   ctx.fillStyle='#100b10';ctx.fillRect(0,0,W,H)
   ctx.save();ctx.globalAlpha=.15;cover(source,0,0,w,h);ctx.restore()
   ctx.drawImage(source,(tall?.50:.41)*W-w*f/2,(tall?.37:.48)*H-h*f/2,w*f,h*f)
   lastDraw=stamp;paint=false
  }
  status.textContent='原片 · 选好衣服后点「AI 写真」'
  return
 }
 const key=[selected,dx,dy,zoom,stage.width,stage.height,soft,seg,!!box].join()
 if(source===cam||busy||paint||lastDraw!==key||t-flash<810){render(t);lastDraw=key}
 let txt=poseFailed?'识别未启动 · 请使用离线包重试':!pose?'正在准备本机识别…':miss?'请正面露出双肩，或换一张半身照':!parts?'衣物分割不可用 · 仅跟随动作':source!==cam?'拖动调整位置 · 微调大小':!box?'请让双肩入镜':box[2]>frame.height*.56?'稍退一步，让双肘和手腕入镜':handFailed?'手势暂不可用 · 请点选造型':!hands?'正在启动手势…':vSince?'保持剪刀手，即将拍照':swap?'挥手换装　·　比耶拍照':'抬手试试衣袖　·　比耶拍照'
 if(rec?.state==='recording')txt='正在录制　'+Math.max(0,Math.ceil((finish-t)/1000))+' s'
 if(status.textContent!==txt)status.textContent=txt
}
function clearReview(){
 $('clip').pause();$('clip').removeAttribute('src');$('photo').removeAttribute('src');$('review').close();if(outputURL)URL.revokeObjectURL(outputURL);outputURL=null
}
function show(blob,video){
 busy=false;$('snap').disabled=false
 if(!blob?.size){info('保存失败','请重试拍照');return}
 outputURL=URL.createObjectURL(blob);$('photo').hidden=video;$('clip').hidden=!video;$(video?'clip':'photo').src=outputURL
 $('result').textContent=themes[group()]+' · '+names[selected];$('save').href=outputURL;$('save').download='ForceCity-'+Date.now()+'.'+(video?(blob.type.includes('mp4')?'mp4':'webm'):'jpg')
 $('review').showModal();cool=performance.now()+1800
}
$('again').onclick=clearReview;$('review').oncancel=clearReview
async function snap(){
 if(original||!active||!box||busy||$('review').open)return
 busy=true;let id=session
 for(let i=source===cam?3:0;i;i--){$('count').textContent=i;if(ac?.state==='running')tone(523,.08,.25);await new Promise(r=>setTimeout(r,1000));if(session!==id)return}
 $('count').textContent=''
 render(performance.now()+900);stage.toBlob(b=>{if(id===session)show(b,false)},'image/jpeg',.96)
}
$('snap').onclick=snap
let autoStop
$('record').onclick=()=>{
 if(rec?.state==='recording'){clearTimeout(autoStop);rec.stop();return}
 if(busy)return
 let id=session,parts=[]
 try{
 let movie=stage.captureStream(24),r=rec=new MediaRecorder(movie,{videoBitsPerSecond:5500000})
 r.ondataavailable=e=>parts.push(e.data)
 r.onstop=()=>{movie.getTracks().forEach(t=>t.stop());if(id!==session)return;$('record').textContent='录短片';resize();show(new Blob(parts,{type:r.mimeType}),true)}
 r.start();busy=true;$('record').textContent='停止';$('snap').disabled=true;finish=performance.now()+8000;autoStop=setTimeout(()=>{if(r.state==='recording')r.stop()},8000)
 }catch{info('无法录制短片','建议使用新版 Chrome 或 Edge，也可以直接拍照。')}
}
addEventListener('keydown',e=>{if(!active||document.querySelector('dialog[open]')||e.target.type==='range')return
 if(e.key==='ArrowLeft')select(selected-1);if(e.key==='ArrowRight')select(selected+1);if(e.key==='Escape')leave()})

const lab=$('lab')
let job,portraitURL,jobId=0
$('original').onclick=()=>{
 original=!original;paint=dirty=true
 if(!original)prepare(false)
 $('original').textContent=original?'查看试穿预览':'回到原片'
 $('snap').hidden=original
}
function closePortrait(){
 jobId++;job?.abort();job=null
 if(portraitURL)URL.revokeObjectURL(portraitURL)
 portraitURL=null
 for(let k of ['before','after'])$(k).removeAttribute('src')
 $('download').removeAttribute('href');$('permit').checked=false
 lab.close();cool=performance.now()+1500
}
$('quit').onclick=$('closeLab').onclick=closePortrait
lab.oncancel=e=>{e.preventDefault();closePortrait()}
function sheet(title,first,second,label,message,demo=false){
 $('heading').textContent=title;$('before').src=first;$('after').src=second
 $('notice').textContent=message;$('caption').textContent=label
 $('agree').hidden=$('make').hidden=$('download').hidden=true
 $('make').disabled=true;$('kit').hidden=demo;$('kit').disabled=false
 $('permit').checked=false;$('closeLab').textContent='返回'
 lab.showModal()
}
$('sample').onclick=()=>sheet('凤鸣  /  碧玉',pics.hero.src,pics.sample.src,'AI 换装样片','预先生成的示例，供对比衣领、肩线与面料。实际生成结果会有差异。',true)
$('ai').onclick=async()=>{
 if(!active||busy||lab.open)return
 const id=++jobId
 const w=source.videoWidth||source.naturalWidth,h=source.videoHeight||source.naturalHeight
 if(!w||!h)return
 const ratio=Math.min(1,1800/Math.max(w,h))
 const photo=canvas(Math.max(1,Math.round(w*ratio)),Math.max(1,Math.round(h*ratio))),g=photo.getContext('2d')
 if(source===cam){g.translate(photo.width,0);g.scale(-1,1)}
 g.drawImage(source,0,0,photo.width,photo.height)
 const cloth=canvas(800,800),c=cloth.getContext('2d')
 c.fillStyle='#f6f3ef';c.fillRect(0,0,800,800);c.drawImage(atlas[selected],24,24,752,752)
 sheet('写真试衣 · '+names[selected],photo.toDataURL('image/jpeg',.95),cloth.toDataURL('image/jpeg',.96),'服装参考','正在检查本机写真服务…')
 let enabled=false
 if(location.origin==='http://127.0.0.1:8787'){
  try{enabled=(await (await fetch('/status',{cache:'no-store'})).json()).enabled===true}catch{}
 }
 if(id!==jobId)return
 $('agree').hidden=$('make').hidden=!enabled
 $('notice').textContent=enabled?'仅发送上方两张图，用于一次云端换装。生成按服务商规则计费，面部和衣物细节可能变化。':'未连接云端。可导出双图素材交给图像编辑工具，或由店员启动写真服务。'
}
$('permit').onchange=()=>$('make').disabled=!$('permit').checked
$('kit').onclick=()=>{
 const a=$('before'),b=$('after')
 if(!a.naturalWidth||!b.naturalWidth)return
 const out=canvas(2400,1600),g=out.getContext('2d');g.fillStyle='#faf8f5';g.fillRect(0,0,2400,1600)
 const k=Math.min(1460/a.naturalWidth,1520/a.naturalHeight)
 g.drawImage(a,750-a.naturalWidth*k/2,800-a.naturalHeight*k/2,a.naturalWidth*k,a.naturalHeight*k)
 g.drawImage(b,1510,360,880,880)
 const link=document.createElement('a');link.href=out.toDataURL('image/jpeg',.96);link.download='ForceCity-reference-'+Date.now()+'.jpg';link.click()
 $('notice').textContent='素材含本人原照，请妥善保存。可将素材发给图像编辑工具并输入“给左图人物穿上右图服装，保留脸、姿势和背景，只输出换装后的单张照片。”'
}
$('make').onclick=async()=>{
 if(job||!$('permit').checked||$('agree').hidden)return
 const id=jobId;job=new AbortController()
 $('make').disabled=$('kit').disabled=true;$('agree').hidden=true
 $('notice').textContent='正在生成，可能需要几分钟。关闭后停止等待，云端仍可能完成并计费。'
 $('closeLab').textContent='停止等待'
 try{
  const res=await fetch('/portrait',{method:'POST',headers:{'Content-Type':'application/json'},signal:job.signal,body:JSON.stringify({person:$('before').src,garment:$('after').src,consent:true})})
  if(!res.ok)throw Error((await res.text()).slice(0,110))
  const blob=await res.blob()
  if(id!==jobId)return
  portraitURL=URL.createObjectURL(blob);await load(portraitURL)
  if(id!==jobId)return
  $('after').src=portraitURL;$('caption').textContent='AI 写真'
  $('kit').hidden=$('make').hidden=true;$('download').hidden=false;$('download').href=portraitURL
  $('download').download='ForceCity-AI-'+Date.now()+'.'+blob.type.split('/')[1]
  $('notice').textContent='请检查五官、领口和手部，满意后保存。关闭此窗口会清除本次预览。'
 }catch(e){
  if(id!==jobId)return
  if(portraitURL)URL.revokeObjectURL(portraitURL);portraitURL=null
  $('notice').textContent='生成未完成。'+e.message
  $('kit').disabled=false;$('agree').hidden=false;$('permit').checked=false
 }finally{if(id===jobId){job=null;$('closeLab').textContent='返回'}}
}
