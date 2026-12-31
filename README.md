# 原力城市 · AI 万象衣橱 2.0 试用版

### 先看样片

完整解压 ForceCity_Mirror_v2.zip，用 Chrome 或 Edge 打开 Mirror_v2.html，点击「写真样片」。红衣与绿旗袍是预先制作的 AI 换装对照，未使用顾客照片，不能代表百炼的实测输出。仓库根目录无版本号的压缩包是早期版本。

### 不配置密钥时

- 上传正面半身照，选择系列和衣服，点击「AI 写真」查看原片和服装。点「导出换装素材」，把得到的双图交给支持图片编辑的工具，输入“让左图人物穿上右图的衣服，保留五官、姿势、头发和背景，只输出换装后的单张照片”。请先取得照片使用者同意。
- 点「查看试穿预览」可在本机预览。开启魔镜后可试衣、比耶拍照、录制最长八秒的无声短片。挥手换装默认关闭，可手动开启。拍摄时让双肩、手腕和肘部入镜。实时画面使用二维分段合成，转身、宽松衣袖和交叉手臂时可能错位。
- 双击 HTML 不会调用云端写真服务。浏览器拒绝摄像头时请检查设备权限，或用下方本地启动方式运行。

### 门店写真工作台

使用装有 Python 3.10 或更高版本的电脑。Windows 双击 Start.bat，macOS / Linux 在解压目录运行 `python3 portrait.py`，无需安装 Python 扩展。输入阿里云百炼北京业务空间 ID 和已开通 qwen-image-3.5 权限的 API Key。密钥输入隐藏，仅供本次进程使用。也支持环境变量 DASHSCOPE_WORKSPACE_ID 和 DASHSCOPE_API_KEY。不要把密钥写进网页、源码或聊天。直接回车跳过配置可在本机预览。

浏览器打开 http://127.0.0.1:8787 。点击「AI 写真」截取摄像头原始画面或读取上传原片，核对画面和衣服。取得本人同意并勾选后，点「生成写真」才会把这两张图发送至阿里云百炼。每次请求一张，按服务商规则计费。照片采用原背景，服装形态、人物细节和手部可能变化。生成失败不自动重试，关闭窗口不会撤销已提交的云端任务。资料处理和留存按服务商约定执行。

当前仅支持同机使用，关闭终端即停服。请安排店员值守，在服务商后台设置费用上限并核对权限。顾客离开后点「返回」关闭摄像头、退出预览，清理本机下载的照片与素材。使用非顾客照片验证实际效果、延迟和成本后再开放。

[百炼多图编辑接入说明](https://help.aliyun.com/zh/model-studio/qwen-image-edit-guide)

## 开发


index.html 为轻量联网版，识别依赖 jsDelivr 与 Google 模型资源。离线版优先。源文件在 source-v2.0.0.zip 中。编辑 page.html、app.js、style.css 后在源码目录执行以下命令，需 Python 3、npm 和 curl。

```sh
mkdir -p ../deps
npm install --prefix ../deps @mediapipe/tasks-vision@0.10.21
curl -fL https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task -o ../deps/pose_landmarker_lite.task
curl -fL https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task -o ../deps/hand_landmarker.task
curl -fL https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite -o ../deps/multi.tflite
python3 build.py ../deps
```

构建生成当前目录的 index.html、上级目录的 Mirror_v2.html 和 ForceCity_Mirror_v2.zip。识别组件使用 Google MediaPipe Tasks Vision、Pose Landmarker Lite、Selfie Multiclass 和 Hand Landmarker，见 LICENSE-mediapipe.txt。服装、模特与场景为项目生成的视觉素材。
