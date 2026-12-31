const $=id=>document.getElementById(id), assets=/*ASSETS*/, data=/*MODELS*/
const themes=['东方华裳','津门旧梦','璀璨红毯','未来纪元','幻境王国','职业梦想']
const names='桃花笺 凤鸣 玄甲 锦绣 碧玉 青衫 绅士 风衣 玫瑰 初雪 星宴 极光 战甲 霓虹 星航 光速 森灵 粉晶 星术师 骑士 科研 飞行员 医生 探险家'.split(' ')
const stage=$('stage'),ctx=stage.getContext('2d',{willReadFrequently:true}),cam=$('cam'),status=$('status')
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const load=async src=>{let im=new Image;im.src=src;await im.decode();return im}
const pics={}
document.body.style.setProperty('--hero','url(data:image/webp;base64,'+assets.hero+')')
await Promise.all(Object.keys(assets).map(async k=>pics[k]=await load('data:image/webp;base64,'+assets[k])))
let selected=1,stream,source,session=0,active=false,pose,hands,modelPromise,handPromise,poseFailed=false,handFailed=false,box=null,mask=null,seg=true,soft=true,zoom=1,dx=0,dy=0,drag,dirty=false,flash=0,busy=false,rec,finish=0,lastTime=0,lastHand=0,vSince=0,vHeld=false,wave=null,cool=0,lastSeen=0,miss=false,outputURL,ac,timer
const group=()=>Math.floor(selected/4)
const atlas=names.map((_,i)=>{
 const c=canvas(362,362),g=c.getContext('2d')
 g.drawImage(pics['look'+Math.floor(i/12)],i%4*362,Math.floor(i%12/4)*362,362,362,0,0,362,362)
 return c
})
function thumb(i){let c=canvas(240,240);c.getContext('2d').drawImage(atlas[i],0,0,240,240);return c}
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
const bytes=k=>Uint8Array.from(atob(data[k]),s=>s.charCodeAt(0))
const url=(k,type)=>URL.createObjectURL(new Blob([bytes(k)],{type}))
let vision,files
const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.21'
async function init(){
 vision=await import(data.js?url('js','text/javascript'):base+'/vision_bundle.mjs')
 files=data.js?{wasmLoaderPath:url('loader','text/javascript'),wasmBinaryPath:url('wasm','application/wasm')}:await vision.FilesetResolver.forVisionTasks(base+'/wasm')
 pose=await vision.PoseLandmarker.createFromOptions(files,{baseOptions:options('pose'),runningMode:'VIDEO',numPoses:1,outputSegmentationMasks:true,minPoseDetectionConfidence:.4,minPosePresenceConfidence:.4})
}
function options(k){return data.js?{modelAssetBuffer:bytes(k)}:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/'+(k==='pose'?'pose_landmarker/pose_landmarker_lite':'hand_landmarker/hand_landmarker')+'/float16/1/'+(k==='pose'?'pose_landmarker_lite':'hand_landmarker')+'.task'}}
function prepare(live){
 modelPromise??=init().catch(e=>{console.error(e);poseFailed=true})
 if(live)handPromise??=modelPromise.then(async()=>{if(pose)hands=await vision.HandLandmarker.createFromOptions(files,{baseOptions:options('hand'),runningMode:'VIDEO',numHands:1})}).catch(e=>{console.warn(e);handFailed=true})
}
function leave(){
 session++;active=false;busy=false;clearTimeout(autoStop);if(rec?.state==='recording')rec.stop()
 stream?.getTracks().forEach(t=>t.stop());cam.srcObject=null;stream=null;source=null;mask=null;box=null;wave=null;vSince=0;vHeld=false;drag=null;miss=false;lastSeen=0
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
 }catch(e){if(id!==session)return;leave();info('暂时无法开启摄像头',e.name==='NotAllowedError'?'请在地址栏的网站权限里允许摄像头，再重新打开魔镜。也可以上传正面半身照。':e.message==='insecure'?'请解压后用桌面版 Chrome 或 Edge 直接打开 Mirror.html，或通过 localhost / HTTPS 访问。':'请检查摄像头是否连接或被占用，也可在这里用正面半身照片试衣。')}
}
$('start').onclick=start
document.querySelectorAll('.file').forEach(b=>b.onclick=()=>{$('help').close();$('pick').click()})
$('pick').onchange=async e=>{
 let f=e.target.files[0];if(!f)return;let u=URL.createObjectURL(f);e.target.value=''
 try{let im=await load(u);leave();open(im)}catch{info('照片无法读取','请换一张 JPG 或 PNG 正面半身照。')}finally{URL.revokeObjectURL(u)}
}
let frame,g,mini,mgx,paint=true
function open(im){
 source=im;active=true;dirty=true;prepare(im===cam);select(selected);reset()
 let w=im.videoWidth||im.naturalWidth,h=im.videoHeight||im.naturalHeight,r=Math.min(1440/w,1440/h,1)
 frame=canvas(Math.max(1,Math.round(w*r)),Math.max(1,Math.round(h*r)));g=frame.getContext('2d',{willReadFrequently:true})
 let k=384/Math.max(frame.width,frame.height)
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
 pose.detectForVideo(mini,t,r=>{
 const p=r.landmarks[0]
 if(!p||Math.min(p[11].visibility,p[12].visibility)<.32){if(t-lastSeen>650){miss=true;mask=null;box=null}return}
 let [l,b]=[p[11],p[12]].sort((a,b)=>a.x-b.x),mid=(l.x+b.x)/2,y=(l.y+b.y)/2
 let width=Math.hypot((b.x-l.x)*w,(b.y-l.y)*h)
 if(width<w*.06||width>w*1.2||y>1.15||y<.02){miss=true;mask=null;box=null;return}
 lastSeen=t;miss=false
 let values=[source===cam?1-mid:mid,y,width,Math.max(-.45,Math.min(.45,Math.atan2((b.y-l.y)*h,(b.x-l.x)*w)))*(source===cam?-1:1),p[0].y]
 box=box?box.map((v,i)=>v+(values[i]-v)*.48):values
 let m=r.segmentationMasks?.[0]
 if(m){const array=m.getAsFloat32Array();if(!mask||mask.width!==m.width||mask.height!==m.height)mask=canvas(m.width,m.height)
 let mg=mask.getContext('2d'),pixels=mg.createImageData(m.width,m.height)
 for(let i=0;i<array.length;i++)pixels.data[i*4+3]=(array[i]-.25)*510
 mg.putImageData(pixels,0,0)}
 })
}
function gesture(t){
 let p=hands.detectForVideo(mini,t).landmarks[0]
 if(!p){vSince=0;vHeld=false;wave=null;return}
 let d=i=>Math.hypot(p[i].x-p[0].x,p[i].y-p[0].y)
 let v=d(8)>d(6)*1.18&&d(12)>d(10)*1.18&&d(16)<d(14)*1.12&&d(20)<d(18)*1.12
 if(v){wave=null;if(!vSince)vSince=t;if(t-vSince>540&&!vHeld&&!busy){vHeld=true;snap()}return}
 vHeld=false;vSince=0
 if(t<cool||busy||d(16)<d(14)||d(8)<d(6)){wave=null;return}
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
 if(use)s=Math.max(s,Math.min(H*(vertical?.27:.37)/sw,s*2))
 const x=Math.max(W*.04,Math.min(W*.96,vertical?W*.5:W*.44)),top=Math.min(0,Math.max(H-h*s,H*(vertical?.22:.28)-nose*h*s))
 let left=x-cx*w*s
 if(!use&&w*s>=W)left=Math.min(0,Math.max(W-w*s,left))
 let width=sw*s*1.78*zoom
 let ax=left+cx*w*s+dx*W,ay=top+cy*h*s+dy*H
 ctx.save()
 if(use&&ay+width*.81>=H&&(cy-nose)*h>sw*.62&&Math.abs(dx)<.03&&Math.abs(dy)<.03&&zoom===1){
  // Keep the head and taper the neck into the new collar on close portraits.
  ctx.translate(ax,ay);ctx.rotate(angle);ctx.beginPath()
  let reach=3*(W+H)
  ctx.moveTo(-reach,-reach);ctx.lineTo(reach,-reach)
  ctx.lineTo(reach,-width*.195);ctx.lineTo(width*.165,-width*.195)
  ctx.lineTo(width*.095,-width*.125);ctx.lineTo(width*.21,width*.12)
  ctx.lineTo(-width*.21,width*.12);ctx.lineTo(-width*.095,-width*.125)
  ctx.lineTo(-width*.165,-width*.195);ctx.lineTo(-reach,-width*.195);ctx.closePath();ctx.clip()
  ctx.setTransform(1,0,0,1,0,0)
 }
 ctx.drawImage(frame,left,top,w*s,h*s);ctx.restore()
 ctx.save();ctx.translate(left+cx*w*s+dx*W,top+cy*h*s+dy*H);ctx.rotate(angle)
 ctx.drawImage(atlas[selected],-width*.5,-width*.15-Math.max(0,Math.min(width*.10,(cy-nose)*h*s*.65-width*.15)),width,width*1.10);ctx.restore()
 let glow=Math.max(0,1-(t-flash)/680)
 ctx.save();ctx.globalCompositeOperation='screen'
 for(let i=0;i<45;i++){let xx=W*(.5+.49*Math.sin(i*42+t*.00007)),yy=H*(1-((i*.317+t*.000045)%1));ctx.globalAlpha=.15+.22*(1+Math.sin(i+t*.002));ctx.fillStyle='#ffda8c';ctx.beginPath();ctx.arc(xx,yy,1+i%3,0,7);ctx.fill()}
 if(glow){let grad=ctx.createLinearGradient(0,0,0,H);for(let [p,a] of [[0,0],[.5,.42],[1,0]])grad.addColorStop(p,'rgba(255,216,137,'+a*glow+')');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H)}
 ctx.restore()
}
function loop(id){
 if(!active||id!==session)return
 requestAnimationFrame(()=>loop(id))
 if($('review').open)return
 const t=performance.now()
 if(pose&&!poseFailed&&(dirty||(source===cam&&t-lastTime>85))){
 try{mgx.drawImage(source,0,0,mini.width,mini.height);track(t);paint=true;dirty=false;lastTime=t}catch(e){poseFailed=true;console.warn(e)}}
 if(hands&&!handFailed&&source===cam&&t-lastHand>135){try{gesture(t);lastHand=t}catch(e){handFailed=true;console.warn(e)}}
 render(t)
 let txt=poseFailed?'手动试衣 · 拖动定位，点微调改大小':!pose?'正在准备本机识别…':miss?'请露出双肩，或拖动衣服手动对齐':source!==cam?'拖动调整位置 · 微调大小':handFailed?'手势暂不可用 · 请点选造型':!hands?'正在启动手势…':vSince?'保持剪刀手，即将拍照':'挥手换装　·　比耶拍照'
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
 if(!active||busy||$('review').open)return
 busy=true;let id=session
 for(let i=3;i;i--){$('count').textContent=i;if(ac?.state==='running')tone(523,.08,.25);await new Promise(r=>setTimeout(r,1000));if(session!==id)return}
 $('count').textContent=''
 stage.toBlob(b=>{if(id===session)show(b,false)},'image/jpeg',.96)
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
