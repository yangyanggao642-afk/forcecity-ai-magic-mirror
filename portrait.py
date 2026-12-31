"""ForceCity portrait workstation. Standard library only, loopback only."""
import base64, getpass, json, os, re, threading, urllib.request, urllib.error, urllib.parse, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT=Path(__file__).resolve().parent
PORT=8787
HOST=f'127.0.0.1:{PORT}'
WORKSPACE=os.getenv('DASHSCOPE_WORKSPACE_ID','').strip()
KEY=os.getenv('DASHSCOPE_API_KEY','').strip()
LOCK=threading.Lock()
PROMPT=('以图1为唯一人物底图。仅将上衣完整替换成图2的衣服。去掉旧衣、旧领和重叠的袖口。'
        '严格保持原来的五官、年龄、肤色、表情、发丝、体型、姿势、手部、取景和环境。'
        '还原图2的领型、面料、图案、剪裁和配色。衣服顺应肩颈、胸腰和手臂，肘部有真实褶皱，'
        '手与头发正确遮挡衣服，明暗和原片一致。输出单张自然摄影作品，无文字、拼图或边框。')

def ready():
    return bool(KEY and re.fullmatch('[a-zA-Z0-9-]{1,100}',WORKSPACE))

def edit(person, garment):
    body=dict(model='qwen-image-3.5',input={'messages':[dict(role='user',content=[
        {'image':person},{'image':garment},{'text':PROMPT}])]},parameters={'n':1,'prompt_extend':False})
    endpoint=f'https://{WORKSPACE}.cn-beijing.maas.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'
    req=urllib.request.Request(endpoint,data=json.dumps(body).encode(),headers={'Authorization':'Bearer '+KEY,'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=300) as r:
        result=json.load(r)
    url=next(item['image'] for c in result['output']['choices'] for item in c['message']['content'] if item.get('image'))
    if urllib.parse.urlsplit(url).scheme!='https':raise ValueError()
    with urllib.request.urlopen(url,timeout=60) as r:
        out=r.read(24*1024*1024+1)
    if len(out)>24*1024*1024:raise ValueError()
    if out.startswith(b'\x89PNG'):return 'image/png',out
    if out.startswith(b'\xff\xd8'):return 'image/jpeg',out
    if out[8:12]==b'WEBP':return 'image/webp',out
    raise ValueError()

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):pass
    def reply(self,code,body,mime='text/plain; charset=utf-8'):
        if isinstance(body,str):body=body.encode()
        self.send_response(code)
        for name,value in [('Content-Type',mime),('Content-Length',str(len(body))),('Cache-Control','no-store'),('X-Frame-Options','DENY'),('Referrer-Policy','no-referrer')]:
            self.send_header(name,value)
        self.end_headers()
        try:self.wfile.write(body)
        except OSError:pass
    def do_GET(self):
        if self.headers.get('Host')!=HOST:return self.reply(403,'')
        if self.path=='/status':return self.reply(200,json.dumps({'enabled':ready()}),'application/json')
        if self.path!='/':return self.reply(404,'')
        file=ROOT/'Mirror_v2.html'
        if not file.exists():file=ROOT/'index.html'
        self.reply(200,file.read_bytes(),'text/html; charset=utf-8')
    def do_POST(self):
        if self.path!='/portrait' or self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST or self.headers.get('Content-Type')!='application/json':
            return self.reply(403,'请求来源不匹配')
        if not ready():return self.reply(503,'请先配置百炼服务')
        if not LOCK.acquire(False):return self.reply(429,'已有写真在生成，请稍后再试')
        try:
            self.connection.settimeout(15)
            try:
                n=int(self.headers['Content-Length'])
                if not 0<n<=7*1024*1024:raise ValueError()
                payload=json.loads(self.rfile.read(n))
                if payload['consent'] is not True:raise ValueError()
                for k in ('person','garment'):
                    value=payload[k]
                    if not value.startswith('data:image/jpeg;base64,') or not base64.b64decode(value.split(',',1)[1],validate=True).startswith(b'\xff\xd8'):raise ValueError()
            except Exception:return self.reply(400,'请重新选择一张有效照片并授权')
            try:
                mime,image=edit(payload['person'],payload['garment'])
            except urllib.error.HTTPError as e:
                return self.reply(502,'服务拒绝请求，请核对空间、模型权限和额度。HTTP '+str(e.code))
            except Exception:return self.reply(502,'未收到有效成片，请检查服务状态。已提交的请求可能计费。')
            self.reply(200,image,mime)
        finally:LOCK.release()

if __name__=='__main__':
    if not WORKSPACE:WORKSPACE=input('百炼北京业务空间 ID（直接回车仅预览） > ').strip()
    if WORKSPACE and not KEY:KEY=getpass.getpass('百炼 API Key（输入隐藏，不写入文件） > ').strip()
    with ThreadingHTTPServer(('127.0.0.1',PORT),Handler) as server:
        print('已配置服务，生成会产生费用。' if ready() else '仅本机预览，未配置云端。')
        print('http://'+HOST+'  关闭窗口即可停止服务')
        webbrowser.open('http://'+HOST)
        server.serve_forever()
