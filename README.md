# 圣诞结 · 粒子圣诞树

[打开圣诞树](https://apple-one.github.io/christmas/)

[![星空下的粒子圣诞树和水面倒影](assets/card.jpg)](https://apple-one.github.io/christmas/)

- 页面会尝试播放陈奕迅的《圣诞结》。如果浏览器拦截了自动播放，点播放键或轻触圣诞树即可。拖动波形预览时间和歌词，松手后跳转。右上角的「词」可以开关树后滚动的全屏歌词。
- 点「散开」让星光飞成旋转的星云。点「聚拢」或星云中心的星星，粒子就会重新组成圣诞树。动画途中也可以切换方向。
- 左右拖动旋转树身或星云，轻触树身点亮一圈光。键盘聚焦画布后，可以用左右方向键旋转、空格键散开或聚拢、回车键点亮树身。
- 点「换色」切换四种配色。点夜空放烟花，点树顶的星星看烟花秀，点水面倒影看爱心烟花。
- 点「写贺卡」生成带祝福和配色的链接。贺卡文字保存在网址的片段中，拿到链接的人都能阅读，请勿填写敏感信息。

## 本地预览

使用支持 HTTP Range 的静态服务器，方便跳转音乐进度。安装了 Starlette 和 Uvicorn 的 Python 环境可以在仓库根目录运行以下命令。

```sh
python -c "from starlette.staticfiles import StaticFiles; import uvicorn; uvicorn.run(StaticFiles(directory='.',html=True),host='127.0.0.1',port=8080)"
```

打开 [本地页面](http://127.0.0.1:8080/)。发布到 GitHub Pages 时无需构建或运行 Python。

## 画面与音乐

星云、树身、倒影和烟花均由代码实时绘制。浏览器支持 WebGL 时使用点精灵绘制粒子，缺少 WebGL 或图形上下文中断时切换到 Canvas 2D。音频和 LRC 歌词随网页托管。前奏时歌词在星空中缓慢滚动，开唱后按人声的时间轴切换。

播放器按需加载约 8 秒一段的 AAC 音频。跳转时先取目标片段，再缓冲后面的部分。支持原生 HLS 的设备也可以直接读取同一份播放列表。浏览器无法分段播放时会尝试使用完整 MP3。

《圣诞结》由陈奕迅演唱，何启弘作词，李峻一作曲，Terry Chang 编曲。歌曲和歌词版权归各自权利人所有。Manrope 字体依照 [SIL Open Font License 1.1](assets/manrope-LICENSE.txt) 分发。
