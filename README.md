# 红点终结者 RedDot Hunter

> 专治强迫症的全平台小红点动画清除插件！召唤 **哈基米（圆头耄耋）**、**乌萨奇（兔哥）**、**Doro**、**卡皮巴拉**、**奶龙** 或你上传的任意 **自定义 PNG / 动图 GIF 角色** 从屏幕外破屏跃入，自动侦测当前屏 + 上方隐藏 + 下方隐藏的全部未读小红点，智能双向滚动追击并用招牌连招与鬼畜配音全部击碎！

## 核心特性

- **5 位内置热梗角色 + 完整连招动作**：每位角色拥有 3 套专属攻击模组（哈气音波 / 无影猫爪 / 战神飞扑 / 讨伐棒重击 / 物理超度激光 / 顶橘子天降正义 / 捧腹大笑波等）与 42ms 顿帧、震屏、碎裂粒子、五声音阶递增清点音效。
- **内置 35 条全网热梗真原声语音盒 + 随机鬼畜大乱斗**：收录哈基米原声（东海帝王）、待兼诗歌剧曼波、圆头耄耋真猫哈气、乌萨奇「呀哈!!」、卡皮巴拉神曲、奶龙洗脑原声、OIIA 旋转猫、Huh 猫、高能砸铁管、柴犬 Bonk、只因、你干嘛哈哈哟、Ciallo、可莉哒哒哒、Man What can I say、JOJO 时停、Emotional Damage、马里奥吃金币等 35 条全网热梗真原声；支持一键试听、一键绑定到任意角色攻击/胜利语音、开启「🎲 全网鬼畜大乱斗」35 条随机连爆，并支持四端导入任意 `.mp3 / .wav / .m4a` 自定义音频！
- **自定义图片 / 动态 GIF 角色上传**：四端均支持上传透明 PNG、JPG、WebP 与**原生逐帧播放的动态 GIF**，自动绑定攻击特效与台词气泡并本地持久化保存。
- **智能双向滚动追击直到清零**：
  - 网页端：DOM 雷达一次识别当前屏 + 上方隐藏 + 下方隐藏全部未读，自动上下平滑滚动扫荡至 0。
  - 桌面端（macOS 原生 + Electron）：内置视觉红点识别（自动过滤 macOS 红黄绿窗口关闭键）+ 列表指纹停滚检测，实现**多轮向上追击 + 向下扫荡直到彻底清零**，随时按 **`ESC`** 紧急急停。

## 项目结构

```text
reddot-hunter/
├── core/                  # 共享核心引擎（Canvas 2D 角色动画 + GIF 同步精灵层 + 鬼畜配音包 + 全向侦测引擎）
├── assets/
│   ├── voices/            # 5 位内置角色的真实原声 / 鬼畜配音槽位 MP3
│   └── meme-library/      # 35 条全网热梗真原声独立 MP3 素材库 + manifest.json
├── demo/                  # 全平台实时交互体验页（含 35 条鬼畜语音盒、自定义 GIF 上传与语音绑定）
├── extension/             # Chrome / Edge / Arc / Brave 浏览器通用扩展 (Manifest V3)
├── desktop/
│   ├── macos/             # macOS 原生 Swift + ScreenCaptureKit 透明全屏浮层 + 多轮自动滚轮追击
│   └── electron/          # Windows / macOS / Linux 跨平台 Electron 桌面端浮层
└── scripts/               # 零依赖打包器、语音包生成器、本地预览服务
```

## 快速上手

### 1. 本地互动体验
```bash
npm run build
npm run demo
# 浏览器访问 http://127.0.0.1:4177/demo/index.html
```

### 2. 安装浏览器扩展（Chrome / Edge / Arc / Brave）
1. 运行 `npm run build`。
2. 打开 `chrome://extensions/`（或 `edge://extensions/`），开启右上角 **开发者模式**。
3. 点击 **加载已解压的扩展程序**，选择 `extension/` 目录。
4. 在 B 站网页版、微博、小红书、GitHub、飞书等任意页面按 **`Alt+Shift+R`** 或点击插件图标出击！

### 3. 运行 macOS 原生透明桌面端（支持 B站 Mac 客户端 / 微信 / QQ / 钉钉）
```bash
npm run build:macos
open desktop/macos/RedDotHunter.app
```
- 顶部菜单栏会出现 **`🐱 清红点`**，支持：
  - **一键多轮上下滚轮追击直到清零**（真实屏幕视觉识别 + 自动点击 + 多轮上下滚动）
  - **无接触演练模式**（只播破屏动画与配音，不碰鼠标）
  - **上传自定义角色图片 / GIF**、**导入自定义鬼畜音频**、切换配音模式
- 真实清屏需在 macOS「系统设置 → 隐私与安全性」授予 **屏幕录制** 和 **辅助功能** 权限；按 **`ESC`** 随时急停。

### 4. 运行 Windows / macOS / Linux 跨平台 Electron 桌面端
```bash
npm run build
cd desktop/electron
npm install
npm start
```
按 **`Ctrl+Shift+K`**（macOS 为 **`⌘+Shift+K`**）一键开启多轮双向滚轮清屏。

## License
MIT
