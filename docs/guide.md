# ChartPad 2.1.2

Use a DualSense controller to explore TradingView charts in desktop Chrome or practice with Bar Replay. ChartPad starts with the controller off on every new page. It runs only on top-level chart pages matching `https://*.tradingview.com/chart/*`.

**To stop controller input, press Esc, click both sticks together (L3 + R3), or click Stop in the lower-right panel.** If Bar Replay is playing, pause it separately on TradingView's replay toolbar.

## Install or update

1. Download and unzip [ChartPad-Chrome.zip](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Chrome.zip).
2. Open `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and choose the `ChartPad` folder that contains `manifest.json`. If you cloned the repository, choose the `extension` folder instead.
4. Save your TradingView layout before refreshing the chart. If you have unsaved changes, leave that tab open and open a chart in a new tab.

To update an existing installation, replace the files in the folder Chrome already uses. Click the reload icon on the ChartPad card in `chrome://extensions`, check that it shows version 2.1.2, then open a fresh chart or refresh a saved one.

## Try your first chart

1. Connect one controller over Bluetooth or a USB data cable. For your first session, use a chart with no trading account connected.
2. Close any menus or dialogs, exit drawing mode and deselect any drawings. With the chart tab in front, press and release **×** so Chrome can detect the controller.
3. Click **Enable controller** in the lower-right panel. ChartPad automatically selects a single main chart. If prompted, click an empty area of the main candlestick pane, away from order lines, drawings, indicators and axes.
4. Release all buttons and triggers and let both sticks return to center. Look for a green **Stop** button and the **Chart** or **Replay** status. Tap left or right on the D-pad to check that the chart moves.

Click **Controls** for a quick reference. Check the mode before using the four face buttons. For example, **×** selects the hourly chart in Chart mode and advances one step in Replay mode.

## Chart and Replay modes

**Auto** follows TradingView's Bar Replay toolbar. Click **Auto** to switch to **Chart only** if you want the face buttons to keep selecting intervals while the replay toolbar is open. Click again to restore automatic detection.

| Button | Chart | Replay |
| --- | --- | --- |
| × | 1 hour | Advance one step, or hold to keep advancing |
| ○ | 1 week | Play or pause |
| □ | 15 minutes | Take a snapshot |
| △ | 1 day | Open snapshots |
| L1 / R1 | Previous / next watchlist symbol | Decrease / increase the repeat rate for × |

After switching modes or opening or closing snapshots, release the buttons and triggers and center both sticks before the next action. This prevents a held button from triggering a second command.

### Change intervals or symbols

Add **15 minutes, 1 hour, 1 day and 1 week** to your TradingView favorites. Keep all four interval buttons visible in the top toolbar.

After an interval change, release the controls and wait for **Switching** to clear. ChartPad ignores input during loading and resumes after it confirms the same symbol at the new interval. If confirmation takes more than six seconds, enable the controller again.

ChartPad uses **Shift + Space** and **Space** to move through your watchlist. These shortcuts depend on the current focus and watchlist. While Bar Replay is open, ChartPad keeps the current symbol even in Chart only mode.

### Replay a chart

1. Select **Auto** and press **Options**. ChartPad stops controller input and asks TradingView to open Bar Replay. If the toolbar is already open, **Options** simply stops input so you can choose a new starting point.
2. Pick a starting point with the mouse if prompted. TradingView may resume an earlier session. If the toolbar did not open, open **Bar Replay** manually in TradingView.
3. Click **Enable controller** again and wait for **Replay**. If playback is running, press **○** to pause before stepping through the chart.
4. Tap **×** to advance immediately. Hold it for at least 450 ms to repeat and release it to stop. **L1** and **R1** select 1, 2, 4 or 8 steps per second. The default is 2.

TradingView's toolbar controls automatic playback speed and exits Bar Replay. The repeat rate above affects only held **×** presses. Panning left moves your view without undoing a replay step. Available history and the size of each step depend on the chart and [TradingView's Bar Replay settings](https://www.tradingview.com/support/solutions/43000712747-bar-replay-how-and-why-to-test-a-strategy-in-the-past/).

### Review snapshots

Press **Create** in either mode, or **□** in Replay, to capture the main chart. Click **Snapshots** or press **△** in Replay to open the latest capture. Use D-pad **←** for older entries and **→** for newer ones. Press **△** or **○** to close. The controller stops navigating the chart while you browse.

ChartPad keeps the last 20 entries in this tab's memory. Refreshing or closing the page clears them. Overlays, indicators and axes outside the captured canvas may be missing. If Chrome blocks the capture, you can still see the chart label and local time.

## Controls in both modes

| Control | Action |
| --- | --- |
| Left stick | Pan horizontally. Push farther to move faster. |
| L3 | Toggle fine control for slower panning and crosshair movement. |
| D-pad ← / → | Pan one bar per press. Holding does not repeat. |
| D-pad ↑ / ↓ | Move to a longer or shorter favorite interval. Pause playback first. |
| L2 / R2 | Zoom out / in on the time axis. Squeeze harder to zoom faster. |
| Right stick / R3 | Move the crosshair / return it to the center. |
| Touchpad click | Reset the view. The panel's **Reset** button does the same. |
| Mute | Toggle short pulses. You can also use **Rumble on** or **Rumble off** in the panel. |
| PS | Stop controller input. Use **Esc** or **L3 + R3** if your system intercepts this button. |

Each trigger zooms once when it passes 13% travel. Hold it for 280 ms to repeat. The rate increases linearly with pressure from about 1 to 12 zoom steps per second. Squeezing both triggers past the threshold stops zooming.

TradingView's price and time labels follow the crosshair only if the page accepts simulated mouse movement. Dragging or scrolling with the mouse over the selected chart pauses controller input. Release the mouse and center the controls to resume. ChartPad also rechecks the selected pane after a resize or redraw.

## Optional touchpad gestures

Slide one finger to move the crosshair, swipe horizontally with two fingers to pan, or pinch and spread to zoom. Keep the touchpad button released. Clicking the pad resets the view.

Try a gesture first. Some browsers already provide touch coordinates. If only clicks work, connect the touchpad separately.

1. Click **Touchpad** in the panel or click the ChartPad icon in Chrome.
2. On the new page, click **Connect touchpad** and select your DualSense in Chrome's device picker.
3. Slide a finger across the pad. Once you see a trail, **leave that tab open**, return to the chart and enable the controller again.
4. To stop forwarding touch data, disconnect on the touchpad page or close it.

The optional WebHID permission belongs to the extension. Buttons, sticks and triggers work without it. ChartPad reads touch IDs and coordinates from the selected device and forwards only those values to its connected chart script. It sends no WebHID commands to the controller. Chrome may remember your permission after the session ends. The offline tester requests its own permission.

## Offline practice and diagnostics

Unzip [ChartPad-Offline.zip](https://github.com/geese1028/ChartPad/releases/latest/download/ChartPad-Offline.zip) and open either file in desktop Chrome.

- **`ChartPad-Demo.html`** lets you practice on simulated candles.
- **`ChartPad-Test.html`** shows button presses, stick movement, trigger pressure and touch trails. Press and release **×** with the tab in front, then slowly squeeze each trigger. Check that the gauges respond across the full range. Switching modes here only changes the button descriptions.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| No controller detected | Connect one controller with a standard gamepad mapping. Focus the chart tab and tap **×**. System shortcuts may intercept PS, Create, Mute or the touchpad click. |
| The panel reacts but the chart stays still | Stop controller input. Click **Keys** to switch to **Wheel**, enable the controller again and test the left stick and triggers. Check the same action with the mouse. TradingView may ignore simulated input or restrict replay on this chart. |
| Control stops unexpectedly | Close overlays and keep at least 320 × 160 pixels of the main pane visible. Enable the controller again. Typing, clicking outside the pane, switching tabs or windows, navigation, a disconnected controller or a replaced chart can stop control. Press **Esc** if an unrecognized popup gets in the way. |
| Touchpad connects but shows no trails | Some Bluetooth connections omit coordinates. Try a USB data cable, reconnect the touchpad and check the trail again. |
| No rumble | Hold the controller and click **Test rumble**. A result of **2/2** means Chrome acknowledged both pulses. Check whether you felt them. If necessary, try a USB data cable and run the offline tester. |

Rumble uses the browser's [dual-rumble interface](https://developer.mozilla.org/en-US/docs/Web/API/GamepadHapticActuator/playEffect). Zoom pulses get stronger with trigger pressure. Physical trigger resistance stays unchanged. Support varies by browser, operating system and connection.

## Privacy

ChartPad makes no network requests, saves no snapshots to disk and has no order-entry shortcuts. TradingView handles the navigation commands, so check the chart itself to confirm each action.
