<div align="center">

# PulseLab Studio · 脉冲实验室

**把电源设计、开关仿真和数字孪生放在同一张实验台上。**

Power electronics simulation and digital twin workbench for Windows

`V51.1.0`　 `Windows x64`　 `WebView2`　 `ngspice`　 `WebGPU`

[快速开始](#快速开始)　·　[复现实验](docs/experiments.md)　·　[源码导览](docs/development.md)　·　[English](README.en.md)

</div>

<!-- release -->
**当前构建 51.1.0 · 581291f099** · 28 个工作台入口 · [使用说明书](docs/manual.md)

SPICE 验证 · 示波器 · 控制设计 · 磁件选型 · 拓扑比选 · 孪生实验 · 代码生成 · 工程管理 · 双脉冲 · 原理图 · 自主实验 · 磁场分析 · PCB / EMI · 电热联合 · 数字控制 · 虚拟仪器 · 设备群 · 器件库 · 数值验证 · 工作空间 · 器件模型 · 三维电磁 · PCB 设计 · GPU 瞬态 · 材料装配 · 辐射方向图 · S 参数 · 一键实验室
<!-- /release -->

![PulseLab Studio 的设计助手，包含降压电源、双向全桥和全工况优化入口](docs/images/studio.png)

## 下载安装 · Windows x64

<!-- standard-download -->
[下载 V51.1.0 标准安装包](https://github.com/serendipity1026/PulseLab-Studio/releases/download/v51.1.0-standard/PulseLab-Studio-51.1.0-Windows-x64.zip) · [版本与校验信息](https://github.com/serendipity1026/PulseLab-Studio/releases/tag/v51.1.0-standard)

完整解压 ZIP，运行 `PulseLab-Studio-51.1.0-x64-Setup.exe`，按提示选择安装目录。安装后从桌面启动 PulseLab Studio，选择「一键实验室 → 交叉验证 → 运行标准测试」。
<!-- /standard-download -->

**安全更新**　网页脚本按构建哈希放行，桌面端限制导航，CSV 导出防止公式文本被直接执行。自配推理环境请按[补丁说明](docs/experiments.md)更新可选依赖。

适用于 Windows 10/11 x64，需要 .NET Framework 4.8 及 WebView2 Runtime。缺少 WebView2 时安装程序可提示联网安装。此标准包不含 Qwen3.5 权重、AI 推理依赖和厂商原始模型。基础设计、仿真及虚拟孪生可使用，AI 对话需单独配置。

**安装程序尚无 Windows 代码签名。** 首次安装请核对发布页 ZIP SHA-256。V51.0.3 及更早版本请先导出工程，关闭软件，手动安装一次到原根目录。随后点击主窗口顶部「更新」可手动检查或关闭自动更新。默认启动时下载正式版，验证更新签名和 SHA-256 后在正常退出时安装，下次从桌面启动新版。

**V51.0.2 修复**　分段验证遵守每帧的学习开关，显示实际参数更新次数。回放进度变化后清除旧结论。一键实验室保留明确指定的开关器件类型和原边峰值，并拦截无法执行的双向拓扑组合。标准包内附 29 页中文 PDF、网页手册和运行时安装引导。

**V51.0.1 修复**　该版 ZIP 附 29 页中文说明书。　未配置本地模型时默认打开快速检查。一键实验室会拦截功率与电流矛盾的要求，修改热参数后会清除旧结果。孪生回放会检查 CSV 列序、时间和拓扑标识。

## 硬件设备管理器

打开「数字孪生 → 连接设备 · 硬件管理」。没有开发板也能先点「运行 STM32 自检演练」。支持串口插拔提示、自动试速、原始数据、通道映射和两点标定。接入前请阅读[设备连接说明](docs/experiments.md#硬件设备管理器)。自检不参与模型辨识。Modbus RTU、SLCAN、SCPI 为被动接收，需要上游提供数据。

## V51 何时可以相信仿真结果？

从首页进入 **一键实验室 → 器件精度**。随附 9 个 LTspice 原文库低侧工作点、两种共模平移和三种八管闭环的多初态对照。局部参考的单管检查全部通过，但其八管计算中断。可从[验证摘要](examples/evidence51.json)查看哪些结论可以使用。

在 **稳定性证明** 页面，DAB、LLC、CLLC 的专用开关模型可以导出网表及[独立复算脚本](examples/verify51.py)所需的证书。证明采用固定移相和理想受控电流端口。实际 TI 控制电路仅做有限时间复核。[方法与适用范围](docs/experiments.md)

## V50 一键实验室

从首页进入「一键实验室」，选择「快速体验」或「3 kW 示例」。从拓扑比选、参数修正到画布、初步 BOM、实验报告和孪生回放，均可在无硬件条件下运行。[操作与边界](docs/experiments.md) · [LTspice 参考轨迹](examples/rc50.json)

## V44 历史对比实验

**48 V 转 12 V，负载从 6 Ω 切换到 3 Ω，三种拓扑的输出有什么不同？**

下图来自同一次对比中的三组仿真。沿虚线看负载变化，随后比较电压跌落和恢复过程。点击 [CSV 数据](examples/bridges.csv) 可以取到绘图使用的采样点。

![DAB、LLC 与 CLLC 在 0.6 ms 负载切换前后的输出电压](docs/images/bridges.svg)

| 拓扑 | 最后 10% 时间均值 | 两档步长均值差 | 相邻窗口漂移 |
| :--- | ---: | ---: | ---: |
| DAB | 11.444 V | 0.04184 mV | 0.345 V |
| LLC | 11.423 V | 0.09055 mV | 0.208 V |
| CLLC | 11.912 V | 0.00139 mV | 0.191 V |

三组都算到了 1.2 ms。CLLC 在这个时窗里最接近 12 V，但三者仍有漂移。要比较稳态误差，还要延长时窗并检查收敛。

> [!IMPORTANT]
> 本例采用适配后的 TI 模型和额外的高频阻尼网络。数据来自软件仿真，未经硬件标定。厂商模型需自行提供。详见[算例参数与适用范围](docs/experiments.md)。

## 快速开始

准备 Windows x64、Node.js 22 或更新版本、.NET Framework 4.8 和 WebView2 Runtime。首次构建需要联网下载 npm 包与固定版本的 WebView2 SDK。以下命令在仓库根目录执行。

```powershell
npm ci --ignore-scripts --omit=optional
npm run build
npm test
npm run desktop
& .\dist\PulseLab-Studio-51.0.exe
```

启动后按 **Ctrl + K**，搜索「器件模型」，展开「自动接线」，点击「双级降压缺线示例」和「枚举并仿真」。这个实验无需硬件、AI 权重或厂商模型。也可以直接打开 [45%](examples/canvas/routed.json) 和 [48%](examples/canvas/duty48.json) 两份画布工程，比较误差和纹波。

## 按任务找入口

| 想解决的问题 | 软件入口 | 可以观察的结果 |
| :--- | :--- | :--- |
| 初选电源拓扑和参数 | 设计助手、自动设计 | 方案排序、工况边界、损耗与温升估计 |
| 检查接线和开关波形 | 电路画布、器件模型 | 探头曲线、候选接法、瞬态与步长复核 |
| 对比隔离变换器 | DAB、LLC、CLLC | 移相、谐振特性、电流与软开关条件 |
| 让模型跟踪测量数据 | 数字孪生 | 参数辨识、预测误差与回放 |
| 探索布板和磁材 | PCB、材料装配 | 封装、布线、场分布和微磁断点 |
| 判断稳定性结论的范围 | 器件模型 → 非平均八管电路 | 储能界、增量收敛条件和[复算证书](examples/energy) |

## 深入使用

- [实验手册](docs/experiments.md)　接线与占空比、TI 模型、百万格微磁及稳定性判读。
- [开发指南](docs/development.md)　构建流程、桌面自测、本地 Qwen 接入与数据目录。
- [第三方依赖](THIRD_PARTY.md)　版本、来源和随构建保留的许可文件。

仓库保留源码、锁文件和小型算例。模型权重、厂商库、实测数据、检查点和用户工作区留在本机。
