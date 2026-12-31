from pathlib import Path as P
import base64,json,zipfile,sys
def encode(p):return base64.b64encode(P(p).read_bytes()).decode()
m=P(sys.argv[1] if len(sys.argv)>1 else '/tmp')
v=m/'node_modules/@mediapipe/tasks-vision'
assets={p.stem:encode(p) for p in P('assets').glob('*.webp')}
models=dict(multi=m/'multi.tflite',js=v/'vision_bundle.mjs',loader=v/'wasm/vision_wasm_internal.js',wasm=v/'wasm/vision_wasm_internal.wasm',pose=m/'pose_landmarker_lite.task',hand=m/'hand_landmarker.task')
for offline in [False,True]:
 data={k:encode(p) for k,p in models.items()} if offline else {}
 html=P('page.html').read_text().replace('/*STYLE*/',P('style.css').read_text()).replace('/*APP*/',P('app.js').read_text()).replace('/*ASSETS*/',json.dumps(assets)).replace('/*MODELS*/',json.dumps(data))
 if offline:
  P('../Mirror_v2.html').write_text(html)
  with zipfile.ZipFile('../ForceCity_Mirror_v2.zip','w',8) as z:
   z.writestr('Mirror_v2.html',html)
   for f in ['README.md','LICENSE-mediapipe.txt','portrait.py','Start.bat']:
    if P(f).exists():z.write(f)
 else:P('index.html').write_text(html)
