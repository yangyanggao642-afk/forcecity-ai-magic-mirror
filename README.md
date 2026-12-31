# 原力城市 · AI 万象衣橱

独立的单人半身试衣镜，适合在电脑大屏前正面体验。v1.1.0 含六个系列，每组四套造型。

## 1.1 更新

上传照片会单独识别。请使用正面、头发和双肩完整的单人照片。点「保存造型」预览后下载。没有检测到双肩时不再显示悬浮的衣服。镜头里看不到肘部或手腕时，袖子只能估算方向。建议先试用，交叉遮挡、宽大袖口、长发和侧身仍可能出现接缝或错位。

## 门店启动

离线包名为 ForceCity_Mirror_v1.1.zip。仓库根目录的 ForceCity_Mirror.zip 是 1.0 旧版。下载新版后，完整解压，使用新版桌面 Chrome 或 Edge 打开 Mirror_v1.1.html。模型、背景和服装都在文件里，无需安装或联网。首次打开需要等待模型初始化。开场点「开启魔镜」并允许摄像头，或点「上传照片」选一张正面半身照。点系列卡也会请求相机权限。

如双击打开时无法授权，请检查操作系统与地址栏的摄像头权限，关闭其他占用摄像头的软件。也可以在解压目录里运行 `python -m http.server 8080 --bind 127.0.0.1`，用同一台电脑访问 http://127.0.0.1:8080/Mirror_v1.1.html 。请勿在聊天应用内置预览器中运行。

## 体验方式

- 单人正面站立，双肩和腰部入镜，双臂自然下垂。建议选素色合身上衣和均匀的正面光。
- 默认抬手只带动袖子，点开「挥手换装」后才会左右挥动切换，保持剪刀手约半秒触发三秒拍照。也可点击造型或按键盘左右键。点击系列名两侧箭头换系列。
- 拖动衣服调整位置，微调可缩放或复位。场景开启时会分割原衣、脸、头发和皮肤。关闭后保留原始背景和原衣，柔光可开关。
- 照片保存为 JPG，视频录制最长 8 秒，格式由浏览器决定。录制只包含画面，不收录声音。下载后请自行管理下载目录，公共设备及时清理。离开请点返回，关闭相机并清除当前预览。
- 两种入口都在本机处理影像。无账户、支付、云端存储或生成式写真服务。根据脸宽、肩线、髋部、手肘与手腕分段绘制二维服装，侧身、交叉手臂、头发和宽大原衣可能穿帮。无法识别时可手动调整。正式展出前需要在实机检查灯光、站位、手势以及下载权限。

## 开发

index.html 为轻量联网版，识别依赖 jsDelivr 与 Google 模型资源。离线版优先。源文件在 source-v1.1.0.zip 中。编辑 page.html、app.js、style.css 后在源码目录执行以下命令，需 Python 3、npm 和 curl。

```sh
mkdir -p ../deps
npm install --prefix ../deps @mediapipe/tasks-vision@0.10.21
curl -fL https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task -o ../deps/pose_landmarker_lite.task
curl -fL https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task -o ../deps/hand_landmarker.task
curl -fL https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite -o ../deps/multi.tflite
python3 build.py ../deps
```

构建生成当前目录的 index.html、上级目录的 Mirror_v1.1.html 和 ForceCity_Mirror_v1.1.zip。识别组件使用 Google MediaPipe Tasks Vision、Pose Landmarker Lite、Selfie Multiclass 和 Hand Landmarker，见 LICENSE-mediapipe.txt。服装、模特与场景为项目生成的视觉素材。
