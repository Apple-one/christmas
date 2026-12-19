# 圣诞结 · 星落成树

[打开圣诞树](https://apple-one.github.io/christmas/)

[![极光下的银蓝圣诞树与冰湖倒影](assets/ice-card.jpg)](https://apple-one.github.io/christmas/)

- 金色流星落入冰湖，粒子从涟漪中升起，沿着光轨聚成一棵雪松。右上角可以跳过开场，或点回转箭头从头重播音乐与动画。开启系统的「减少动态效果」后默认直接显示树。
- 页面打开时就请求有声循环播放《圣诞结》，音乐和场景同时加载。若浏览器要求先与页面互动，第一次点击、轻触或按键时会自动尝试播放。手动暂停后，操作圣诞树不会重新启动音乐。拖动进度条预览时间和歌词，松手后从选定位置播放。
- 前奏显示歌名和歌手，约 38.5 秒后歌词跟随人声滚动。右上角的「词」可以开关歌词。竖屏时歌词和播放器移到树下。
- 点「散开」让星光飞成旋转的星云。点「聚拢」或星云中心的星星，粒子就会重新组成圣诞树。动画途中也可以切换方向。
- 左右拖动旋转树身或星云，轻触树身点亮一圈光。键盘聚焦画布后，可以用左右方向键旋转、空格键散开或聚拢、回车键点亮树身。
- 点「换色」切换四种配色。树成形后，香槟垂柳和冰晶雪花交替绽放，副歌起句时加入极光星环。点「烟花」暂停或恢复循环。系统开启「减少动态效果」时需手动开启循环。
- 轻点夜空可依次放出垂柳、雪花和星环。点树顶的星星看三款烟花合演，点水面倒影看爱心烟花。
- 点「贺卡」生成带祝福和配色的链接。贺卡文字保存在网址的片段中，拿到链接的人都能阅读，请勿填写敏感信息。

## 本地预览

使用支持 HTTP Range 的静态服务器，方便跳转音乐进度。安装了 Starlette 和 Uvicorn 的 Python 环境可以在仓库根目录运行以下命令。

```sh
python -c "from starlette.staticfiles import StaticFiles; import uvicorn; uvicorn.run(StaticFiles(directory='.',html=True),host='127.0.0.1',port=8080)"
```

打开 [本地页面](http://127.0.0.1:8080/)。发布到 GitHub Pages 时无需构建或运行 Python。

## 画面与音乐

星云、树身、倒影和烟花均由代码实时绘制。浏览器支持 WebGL 时使用点精灵绘制粒子，缺少 WebGL 或图形上下文中断时切换到 Canvas 2D。音频和 LRC 歌词随网页托管。开场的粒子和树上的光点共用一套枝条坐标，流星落水和树顶亮星按音轨时间触发。

支持 MediaSource 或 ManagedMediaSource 的浏览器可以用网页内的两段 AAC 前奏起播，每段约 2 秒。播放时最多并行加载两个后续片段，目标是提前缓存约 48 秒。浏览器可以根据设备状态调整缓冲量。跳转时取消无关请求，优先加载目标位置。支持 ManagedMediaSource 的设备还可以使用 HLS 投放到 AirPlay。

音频分段默认从 GitHub Pages 加载。遇到慢请求时也向同一仓库的 `raw.githubusercontent.com` 地址请求，优先使用先返回的片段。备用地址固定到当前音频所在的提交。以后更换录音或切分方式时，先发布音频文件，再更新 `stream.js` 中的 `raw` 地址并重新生成首页。

不支持分段接口的浏览器直接播放 MP3。分段播放连续卡住约 3 秒时，也会从原进度切换到 MP3。MP3 加载缓慢时先检查备用文件能否按范围读取，确认可用才切换。若仍未恢复，播放按钮可以手动重试。手动暂停后不会因超时恢复播放。

在 MP3 跳转或播放持续卡顿时，支持 AAC 的浏览器还会尝试载入约 2.56 MB 的整曲轻量版。若原音频已恢复，就继续播放原音频。若依然卡顿，就从原进度切换到内存中的音频，之后拖动和循环不再依赖网络。无法播放内存音频的浏览器会尝试直接访问轻量文件，仍需网络连接。

轻量版可用 `ffmpeg -i assets/knot.mp3 -map 0:a:0 -map_metadata -1 -ar 32000 -ac 2 -c:a aac -b:a 72k -movflags +faststart assets/knot-lite.m4a` 生成。

网页已经包含启动脚本、分段时间表和前两段音频。修改 `stream.js` 或 `assets/song/fast.m3u8` 后，运行 `python tools/embed_intro.py` 更新 `index.html`。运行 `python tools/embed_intro.py --check` 可以检查内嵌内容是否同步。若要用 FFmpeg 从原来的 `part00.m4s` 重新切分前奏，运行 `python tools/embed_intro.py --split`，音频会直接复制，保留原有编码。

《圣诞结》由陈奕迅演唱，何启弘作词，李峻一作曲，Terry Chang 编曲。歌曲和歌词版权归各自权利人所有。Manrope 字体依照 [SIL Open Font License 1.1](assets/manrope-LICENSE.txt) 分发。
