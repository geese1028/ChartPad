# ChartPad

**老老实实用鼠标看盘，很枯燥吧？**

那就拿起 PS5 手柄，打开 TradingView。用左摇杆扫过历史行情，用扳机控制缩放速度。复盘看到关键位置时，按 □ 留一张快照，再用 × 揭开下一根 K 线。

[下载 Chrome 扩展](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Chrome.zip) · [离线练习与手柄测试](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Offline.zip) · [完整中文指南](docs/guide.zh-CN.md) · [English](#english)

<p align="center">
  <img src="docs/chartpad-office.png" width="480" alt="丈夫举着手柄向妻子解释贴着「办公用品」的 PS5：「这是用来做行情复盘的，根本不是游戏机，那个GTA是店家送的！」妻子手里的章悬在报销单上。">
</p>

## 开始使用

1. 下载并解压 `ChartPad-Chrome.zip`。打开 Chrome 的 `chrome://extensions`，开启「开发者模式」，选择「加载已解压的扩展程序」，选中含 `manifest.json` 的 **ChartPad** 文件夹。克隆源码的用户直接选择 [extension](extension/)。
2. 用 USB 数据线或蓝牙连接一只 DualSense。先保留未保存的布局，再新开或刷新 TradingView 网页图表。建议先在未连接交易账户的图表上试用。
3. 让图表保持在前台，按一下 × 唤醒手柄并松开。点右下角「开启手柄」。单张主图会自动绑定，多张图按提示选主图。
4. 看右下角显示的是「看图」还是「复盘」。开始前先试方向键。按 **Esc** 或 **L3 + R3** 可随时停止手柄控制。TV 自己的自动播放仍需单独暂停。

不想先装扩展？解压离线包，用 Chrome 打开 `ChartPad-Demo.html` 试模拟 K 线，或打开 `ChartPad-Test.html` 检查按键、摇杆轨迹、扳机压力和触摸坐标。两个页面都可离线使用。

## 一只手柄，两种用法

![ChartPad 手柄与模拟 K 线示意图](docs/chartpad.svg)

默认跟随 TradingView 的回放工具栏。点「自动」可以切到「只看图」。请提前在图表顶部收藏 15 分钟、1 小时、日线和周线。

| 操作 | 日常看图 | K 线回放 |
| --- | --- | --- |
| × | 1 小时 | 单步前进，按住连续前进 |
| ○ | 周线 | 播放或暂停 |
| □ | 15 分钟 | 留下主图快照 |
| △ | 日线 | 打开或关闭快照相册 |
| L1 / R1 | 上一或下一自选品种 | 调整按住 × 的速度，每秒 1、2、4 或 8 步 |
| 左摇杆 / L3 | 平移 / 切换精调 | 同左 |
| 右摇杆 / R3 | 移动十字线 / 回中 | 同左 |
| L2 / R2 | 缩小 / 放大，扣得越深越快 | 同左 |
| 十字键 | 左右逐根平移，上下切周期 | 相册内左右翻页，关闭后恢复平移 |

按 **Options** 打开原生回放。选好起点后重新开启手柄。按住 × 的连进速度与 TradingView 自带播放倍速分开设置。左右键只平移视图，不会撤回已经揭开的 K 线。

## 兼容性与隐私

- 适用于桌面 Chrome 上的 TradingView 网页图表。界面以简体中文为主，支持中英文图表控件。站点改版、权限、焦点和设备映射都可能影响响应。
- 切换周期时，ChartPad 暂停输入，确认同品种的新画布后恢复。切走标签或窗口时停用。快照只保存在当前页面内存中，最多 20 张，刷新清空。
- 可选触摸板支持单指移动十字线、双指平移和捏合缩放。只有主动选择设备后才通过 WebHID 读取触点。部分蓝牙连接只提供按键数据，可换 USB 数据线。震动回执不能证明手柄产生了震感。
- 扩展不发起网络请求，不收集账户凭据，也没有买卖下单按键。此项目独立开发，与 TradingView、Sony 和 PlayStation 无隶属关系。

## English

ChartPad is a Chrome extension for navigating TradingView charts with a DualSense controller. Pan with the left stick, move the crosshair with the right stick and squeeze the triggers to zoom. In Bar Replay, press × to advance, ○ to play or pause, □ to capture a chart and △ to review captures.

Unzip the [extension](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Chrome.zip), enable Developer mode at `chrome://extensions` and choose **Load unpacked**. Select the folder containing `manifest.json`. Open a TradingView chart, wake the controller, then click **开启手柄**. To stop controller input, press **Esc**. The interface is in Chinese. Charts with English or Chinese controls are supported. Touch and vibration depend on your browser, connection and device.

## 本地开发

需要 Node.js 20 或更高版本。无需安装第三方依赖。运行测试，构建两个离线页面，再用 Python 3 标准库打包。

```sh
npm test
npm run build
python3 tools/release.py
```

产物保存在 `dist/`。安装扩展只需 [extension](extension/) 目录，无需构建。更多操作和故障排查见[使用指南](docs/guide.zh-CN.md)。
