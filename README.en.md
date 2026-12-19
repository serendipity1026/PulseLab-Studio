# PulseLab Studio

[中文](README.md) · [Experiments](docs/experiments.md) · [Development](docs/development.md)

A Windows workbench for designing power converters, testing switch-level circuits and comparing models with recorded measurements. The desktop interface is in Chinese.

<!-- release -->
**Build 44.1.0 · e99e71bfb5** · 27 tools · [User guide](docs/manual.md)

SPICE 验证 · 示波器 · 控制设计 · 磁件选型 · 拓扑比选 · 孪生实验 · 代码生成 · 工程管理 · 双脉冲 · 原理图 · 自主实验 · 磁场分析 · PCB / EMI · 电热联合 · 数字控制 · 虚拟仪器 · 设备群 · 器件库 · 数值验证 · 工作空间 · 器件模型 · 三维电磁 · PCB 设计 · GPU 瞬态 · 材料装配 · 辐射方向图 · S 参数
<!-- /release -->

![Design workspace](docs/images/studio.png)

## Build for Windows x64

Use Node.js 22+, .NET Framework 4.8 and the WebView2 Runtime. The first build downloads npm dependencies and the pinned WebView2 SDK.

```powershell
npm ci --ignore-scripts --omit=optional
npm run build
npm test
npm run desktop
& .\dist\PulseLab-Studio-44.0.exe
```

Keep the contents of `dist` together. The Windows host provides serial access and the optional local inference bridge. The web build alone can be opened as `dist/PulseLab-44.html` for a limited preview.

## Start with a two-stage buck converter

Press Ctrl + K, search for **器件模型**, then expand **自动接线**. Select **双级降压缺线示例** and run **枚举并仿真**. Compare [45%](examples/canvas/routed.json) with [48%](examples/canvas/duty48.json). The higher duty ratio moves the mean closer to the 11 V target while increasing peak-to-peak variation. This experiment runs without a device library or language model.

## Read the transients

![Load transient comparison](docs/images/bridges.svg)

The three simulated bridges use a 48 V source and a 12 V reference. The load changes from 6 Ω to 3 Ω at 0.6 ms. Each run reached 1.2 ms at two maximum time steps, but adjacent windows still drifted. The fixture uses additional damping and adapted device models. The [plotted samples](examples/bridges.csv) are for comparison, not for measuring switching peaks.

[Energy certificates](examples/energy) apply only to the paired analytical models. They do not establish global stability of vendor BSIM models. Hardware validation, optional local weights, vendor libraries and private measurements are outside this source snapshot.

See [third-party dependencies](THIRD_PARTY.md) for build inputs.
