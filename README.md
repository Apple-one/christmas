# Merry Christmas · 圣诞快乐

[打开圣诞树](https://apple-one.github.io/christmas/)

[![极光与雪山下的圣诞树](assets/card.jpg)](https://apple-one.github.io/christmas/)

- 点「散开」让松枝和灯饰飞成旋转的星云。点「聚拢」或星云中心的星星，让它们回到树上。动画途中也能切换方向。
- 左右拖动旋转树身或星云，轻触松枝点亮一圈星光。
- 点一下天空，在指尖放烟花。试试树顶的星星和树下的礼物。
- 点「换装」切换四种配色。音乐默认关闭，点击音符播放音乐盒旋律。
- 点「写贺卡」生成带祝福和配色的专属链接。贺卡文字保存在网址的片段中，任何拿到链接的人都可以阅读，请勿填写敏感信息。

## 本地运行

在项目根目录执行 `python -m http.server 8080 --bind 127.0.0.1`，访问 [本地页面](http://127.0.0.1:8080/)。

这是一个静态站点，使用原生 JavaScript、WebGL 和 Web Audio。没有 WebGL 时会自动使用 Canvas 2D。所有运行素材都和网页一起托管。

雪景和礼物插画使用 OpenAI 图像生成工具创作。树枝、装饰和光效由代码绘制。音乐盒改编自传统曲目《We Wish You a Merry Christmas》。Great Vibes 字体依照 [SIL Open Font License 1.1](assets/great-vibes-LICENSE.txt) 分发。
