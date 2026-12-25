# PulseLab Studio

[中文](README.md) · [Experiments](docs/experiments.md) · [Development](docs/development.md)

A Windows workbench for designing power converters, testing switch-level circuits and comparing models with recorded measurements. The desktop interface is in Chinese.

<!-- standard-download -->
[Download V51.0.6 for Windows x64](https://github.com/serendipity1026/PulseLab-Studio/releases/download/v51.0.6-standard/PulseLab-Studio-51.0.6-Windows-x64.zip) · [Release notes](https://github.com/serendipity1026/PulseLab-Studio/releases/tag/v51.0.6-standard)

Extract the ZIP, then run `PulseLab-Studio-51.0.6-x64-Setup.exe`. The standard edition excludes Qwen weights and inference dependencies.
<!-- /standard-download -->

**Security update** — Script hashes, desktop navigation restrictions and spreadsheet-safe CSV text. For custom local inference, run `npm.cmd ci --omit=optional --ignore-scripts` in the new Inference directory using Node.js 22 or later.

**The installer has no Windows code signature.** Check the release ZIP SHA-256 before installing. Users on V51.0.3 or earlier should export their projects, close Studio and install once into the same root. Use 更新 in the main window to check manually or opt out. By default Studio checks at launch, verifies the update signature and ZIP hash, then installs on normal exit. Reopen using the desktop shortcut.

V51.0.2 respects frozen samples during validation and clears old results after seeking. The experiment planner honors explicit transistor types and primary current limits and flags unsupported reverse operation. The standard ZIP includes the illustrated guide in PDF and HTML.

The V51.0.1 standard package opens Quick Check when local AI is unavailable. This patch validates design requests and replay CSVs and clears stale results after thermal edits.

<!-- release -->
**Build 51.1.0 · 581291f099** · 28 tools · [User guide](docs/manual.md)

SPICE 验证 · 示波器 · 控制设计 · 磁件选型 · 拓扑比选 · 孪生实验 · 代码生成 · 工程管理 · 双脉冲 · 原理图 · 自主实验 · 磁场分析 · PCB / EMI · 电热联合 · 数字控制 · 虚拟仪器 · 设备群 · 器件库 · 数值验证 · 工作空间 · 器件模型 · 三维电磁 · PCB 设计 · GPU 瞬态 · 材料装配 · 辐射方向图 · S 参数 · 一键实验室
<!-- /release -->

![Design workspace](docs/images/studio.png)

## Hardware manager

Open 数字孪生 → 连接设备 · 硬件管理 to rehearse STM32 communication or inspect a selected COM port. Review raw frames, try baud detection and calibrate channels against two reference points. The receiver can also monitor Modbus RTU responses, classic SLCAN data frames and numeric SCPI replies from an existing source. Test messages stay out of the twin. [Setup guide in Chinese](docs/experiments.md#硬件设备管理器).

## V51 | Verification

Open **一键实验室 → 器件精度** to compare transient responses with nine saved LTspice traces or import an ASCII RAW file. The local source-reference adapter passed isolated switch checks but failed to finish the eight-switch bridge runs. See the [recorded outcomes](examples/evidence51.json).

**稳定性证明** generates three paired netlists and certificates. The global convergence result is restricted to the fixed-phase, ideal-gate square-law benchmark with an active current port. It does not certify manufacturer BSIM models or phase feedback. Run the [independent checker](examples/verify51.py) with Python 3.

## V50 experiment lab

Choose **一键实验室** on the home page, then **快速体验** and **开始实验**. Review the candidate designs, step responses, estimated device temperatures and switching limits. Export the canvas, initial BOM and report. Replay a synthetic or imported trace against a frozen holdout. The RC benchmark compares two ngspice runs with saved LTspice samples. The isolated converter models have not been calibrated to physical hardware.

## Build for Windows x64

Use Node.js 22+, .NET Framework 4.8 and the WebView2 Runtime. The first build downloads npm dependencies and the pinned WebView2 SDK.

```powershell
npm ci --ignore-scripts --omit=optional
npm run build
npm test
npm run desktop
& .\dist\PulseLab-Studio-51.0.exe
```

Keep the contents of `dist` together. The Windows host provides serial access and the optional local inference bridge. The web build alone can be opened as `dist/PulseLab-51.html` for a limited preview.

## Start with a two-stage buck converter

Press Ctrl + K, search for **器件模型**, then expand **自动接线**. Select **双级降压缺线示例** and run **枚举并仿真**. Compare [45%](examples/canvas/routed.json) with [48%](examples/canvas/duty48.json). The higher duty ratio moves the mean closer to the 11 V target while increasing peak-to-peak variation. This experiment runs without a device library or language model.

## Read the transients

![Load transient comparison](docs/images/bridges.svg)

The three simulated bridges use a 48 V source and a 12 V reference. The load changes from 6 Ω to 3 Ω at 0.6 ms. Each run reached 1.2 ms at two maximum time steps, but adjacent windows still drifted. The fixture uses additional damping and adapted device models. The [plotted samples](examples/bridges.csv) are for comparison, not for measuring switching peaks.

[Energy certificates](examples/energy) apply only to the paired analytical models. They do not establish global stability of vendor BSIM models. Hardware validation, optional local weights, vendor libraries and private measurements are outside this source snapshot.

See [third-party dependencies](THIRD_PARTY.md) for build inputs.
