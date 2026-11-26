# AstralSplit Preview

在浏览器里体验 AstralSplit 2.1.0 的星图、黑洞和液态玻璃界面。应用、网卡和流量使用模拟数据。一个 HTML 文件就能运行全部交互，下载后可以离线打开。

[在线体验](https://gryphus-triune.github.io/AstralSplit-Preview/) · [下载单文件 HTML](https://github.com/Gryphus-Triune/AstralSplit-Preview/releases/latest/download/AstralSplit-2.1.0-Preview.html) · [Windows 桌面版](https://github.com/Gryphus-Triune/AstralSplit)

## 可以试试

| 操作 | 看到的效果 |
| --- | --- |
| 点亮总开关，再选中一个应用 | 待命恒星变为黑洞，应用星的物质流弯入吸积盘 |
| 长按排序按钮，然后松手 | 菜单从松手时的玻璃轮廓展开，两个排序选项随后一起淡入 |
| 按住「运行中」或「已选」 | 按住时切页，松手时玻璃回落到选中指示块 |
| 长按列表滚动滑块并上下拖动 | 滑块拓宽、变得透亮，列表平滑跟随 |
| 点击「星海观测」，再点击星空 | 展开星图并点亮星星。右上角的「退出观测」返回应用列表 |
| 点击窗口左上角的黄灯或红灯，再点页面底部对应图标 | 黄灯将窗口缩成流星送到任务栏，红灯将它送到托盘。恢复时流星沿弧线返回，星尘凝聚，窗口在原处展开 |
| 焦点在搜索框外时按 `Home` | 打开特效菜单，直接预览双尾彗星、脉冲星、电离星云、超新星遗迹和钻石环日冕。触屏也可长按窗口标题 |

在待命状态预览「双尾彗星」，可以看到彗发和双尾掠过恒星时被引力透镜拉弯。「电离星云」的微光沿云脊移动，一次往返约 19 秒。预览「钻石环日冕」时，恒星的日冕跟随呼吸伸缩，开启模拟分流后可以看到贴着事件视界的钻石切面和掠过切面的高光。

预览「超新星遗迹」时，留意从左向右扩散的冲击波。波前掠过待命恒星时会略微弯曲，经过黑洞时扭曲更强。约 9.4 秒后留下的云丝也会受到同一透镜影响。

渲染优先使用 WebGL 2，无法创建该上下文时使用 Canvas 2D。页面内嵌脚本、着色器和图像。下载版直接双击即可使用，无需安装客户端、开通 VPN 或授予管理员权限。

## 从源码构建

本次发布使用 Python 3.13.5 构建。在仓库根目录运行以下命令。安装依赖后，构建所需的素材均在仓库中。

```sh
python -m pip install -r tools/requirements.txt
python tools/build.py
python tools/build.py --check
```

构建写入根目录的 `index.html`。`--check` 将源码重建的结果与现有 HTML 逐字节比对，并打印 SHA-256。修改交互可从 `src/held-controls.js` 和 `src/ui.js` 入手，星图渲染位于 `src/gpu.js`、`src/compat.js` 和着色器文件中。

窗口与流星的运动写在 `src/window-flight.js`。运行 `node --test tests/window-flight.cjs` 可用桌面版的采样值检查四种收放动作和中途折返。

## 许可与来源

本项目沿用 AstralSplit 个人非商业与源码共享许可 1.0。允许个人非商业使用、修改和免费分享，分享修改版时须附完整对应源码及构建脚本，或提供免费获取地址。商业使用须事先获得书面许可。[许可全文](LICENSE) · [素材与第三方声明](THIRD_PARTY_NOTICES.md)
