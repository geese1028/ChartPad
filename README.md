# ChartPad

**Charting with a mouse gets old, doesn’t it?**

Grab your PS5 controller. ChartPad is a Chrome extension that lets you pan, zoom and replay TradingView charts with a DualSense. Think you know what happens next? Press **□** to save the chart, then **×** to reveal the next bar.

[Download for Chrome](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Chrome.zip) · [Try the offline demo](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Offline.zip) · [User guide](docs/guide.md) · [Release notes](https://github.com/geese1028/ChartPad/releases/latest)

<p align="center">
  <img src="docs/chartpad-office.png" width="480" alt="A husband tries to expense a PS5 labeled Office Supplies. His wife holds a stamp over the expense report as he pleads, “It’s for chart replay! It’s not a game console! The store threw in GTA for free!”">
</p>

## Get started

1. Unzip [ChartPad-Chrome.zip](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Chrome.zip). In desktop Chrome, open `chrome://extensions`, turn on **Developer mode** and click **Load unpacked**. Select the `ChartPad` folder containing `manifest.json`. If you cloned the repository, select [extension](extension/) instead.
2. Connect a DualSense over Bluetooth or USB. Save your TradingView layout, then refresh the chart or open a new one. For your first session, try a chart with no trading account connected.
3. With the chart in front, press and release **×** to wake the controller. Click **Enable controller** in the lower-right corner. If prompted, click an empty spot on the main chart.
4. Release the controls. Look for **Chart** or **Replay** beside the green **Stop** button. Tap left or right on the D-pad to pan one bar.

Press **Esc** or **L3 + R3** to stop controller input. Pause TradingView’s automatic playback separately.

**Want to try it offline?** Unzip [ChartPad-Offline.zip](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Offline.zip). Open `ChartPad-Demo.html` in Chrome to practice with simulated candles, or `ChartPad-Test.html` to check buttons, stick movement, trigger pressure, touch trails and rumble.

## One controller, two modes

![A DualSense and a candlestick chart. Pan, zoom and replay one bar at a time.](docs/chartpad.svg)

**Auto** follows TradingView’s Bar Replay toolbar. Switch to **Chart only** to keep the interval shortcuts while the toolbar is open. Add **15m, 1h, 1D and 1W** to your TradingView favorites and keep them visible in the top toolbar.

| Button | Chart | Replay |
| --- | --- | --- |
| × | 1 hour | Step forward once, or hold to repeat |
| ○ | 1 week | Play or pause |
| □ | 15 minutes | Save a snapshot |
| △ | 1 day | Open or close snapshots |
| L1 / R1 | Previous / next watchlist symbol | Decrease / increase the repeat rate for × |

Press **Options** to open Bar Replay. Pick a starting bar, then click **Enable controller** again. Pause playback with **○** before stepping through the chart. Hold **×** to advance at 1, 2, 4 or 8 steps per second. TradingView’s playback speed is independent of this setting.

### In both modes

| Control | Action |
| --- | --- |
| Left stick / L3 | Pan horizontally / toggle precision mode |
| Right stick / R3 | Move the crosshair / center it |
| L2 / R2 | Zoom out / in. Squeeze harder to zoom faster. |
| D-pad ← / → | Pan one bar without changing replay progress. Browse captures while snapshots are open. |
| D-pad ↑ / ↓ | Switch to a longer / shorter interval |
| Create | Save a snapshot of the main chart |
| Touchpad click | Reset the view |
| Mute | Toggle rumble |

## Compatibility and privacy

- ChartPad runs on TradingView chart pages in desktop Chrome. It starts off, pauses during interval changes and stops when you switch tabs or windows.
- Optional touchpad gestures let you move the crosshair with one finger, pan with two or pinch to zoom. If Chrome only detects clicks, see [touchpad setup](docs/guide.md#optional-touchpad-gestures). Touch and rumble support vary by device and connection.
- The last 20 snapshots stay in memory in the current tab. Refreshing or closing the page clears them. ChartPad makes no network requests, collects no credentials and has no order-entry shortcuts.
- ChartPad is an independent project with no affiliation with TradingView, Sony or PlayStation.

See the [user guide](docs/guide.md) for the full controls, installation updates and [troubleshooting](docs/guide.md#troubleshooting).

## Development

Load [extension](extension/) directly in Chrome. To run the tests, build the two standalone HTML files and package both downloads, use Node.js 20 or later and Python 3. No third-party dependencies are required.

```sh
npm test
npm run build
python3 tools/release.py
```

The standalone pages, ZIP files and SHA-256 checksums go into `dist/`.
