# 构建与维护

[返回首页](../README.md) · [实验手册](experiments.md)

## 源码结构

| 路径 | 用途 |
| --- | --- |
| [src/desktop](../src/desktop) | C# WinForms 宿主、WebView2、串口、实验回路与进程桥 |
| [src/web/order.json](../src/web/order.json) | 共享作用域脚本的装配顺序 |
| [src/web/network.js](../src/web/network.js) · [canvas.js](../src/web/canvas.js) | 电路网络、元件、探头和交互 |
| [src/web/wiring.js](../src/web/wiring.js) · [energy.js](../src/web/energy.js) | 缺失节点搜索、开关模型和证书计算 |
| [src/web/spin.wgsl](../src/web/spin.wgsl) | 微磁 WebGPU 内核 |
| [src/controller](../src/controller) | C 控制器与成对的 WebAssembly 样例 |
| [src/inference](../src/inference) | 选配的本地推理进程 |
| [tests](../tests) | Node 内置测试，覆盖模型、接线、控制器和证书 |

## V51 验证资料

在根目录执行 python examples/verify51.py 可按有理数复核三份随附证书。examples/ti-reference.json 只含夹具参数、指纹和抽样数值，examples/evidence51.json 保留失败与回退统计。程序不会自动上传本地模型。重新标定其他文件时应保留其独立来源、负载和温度记录。

## 构建顺序

在 Windows x64 安装 Node.js 22+ 和 WebView2 Runtime，确认系统能使用 .NET Framework 4.8 的 64 位 C# 编译器、curl.exe 和 tar.exe。在可写目录中运行以下命令。

```powershell
npm ci --ignore-scripts --omit=optional
npm run build
npm test
npm run desktop
```

网页装配脚本按顺序连接源码，嵌入 WGSL、Buck 示例和控制器资产，生成网页及两个依赖脚本。WebView2 SDK 从 NuGet 下载到 `.cache`，验证 SHA-256 后提取三个 DLL。桌面编译无需 Office。运行时保留整个 `dist` 目录。仅预览界面时可用 Edge 打开 `dist/PulseLab-51.html`，串口与本机推理需要桌面端。

各 JS 文件按原有共享作用域分段，部分文件是同一闭包的不同段落。语法检查针对装配后的完整脚本。修改 ctrl.c 后应重新编译与之匹配的 ctrl.wasm，保留 reset、tripped 和 step 导出。默认构建使用随库提供的 WASM。

## 桌面自测

```powershell
$p = Start-Process .\dist\PulseLab-Studio-51.0.exe -ArgumentList '--test','v44' -Wait -PassThru
$p.ExitCode
```

返回 0 表示该组检查通过。v44 检查能量面板、缺线搜索和百万格 GPU 短测，需要支持 WebGPU 的显卡和驱动。自测使用 TestData44，日常使用 StudioData44。两者均保存在程序目录，构建不会自动搬入旧版本的本地数据。

## 可选本地对话

构建后运行 `npm ci --prefix dist/Inference`，再将兼容的自备 Qwen3.5 文本权重放在 `dist/Inference/qwen35.gguf`。保持 node.exe 可从 PATH 找到。推理进程优先 Vulkan，失败时尝试 CPU。未安装权重时仍可进行手动建模和电路仿真。

## 数据边界

工程只纳入精选算例。实测数据、断点和厂商模型分别存放在根目录的 measurements、checkpoints 和 models 中，这些路径已忽略。不要提交本机 WebView2 数据目录、模型权重或含厂商库正文的导出网表。仓库里的 LM741 按钮从本机读取模型，需核对管脚顺序。

## 本机升级同步

本机已启用项目级 Git 自动同步。更新源码后运行 `npm run desktop`，它会先重建网页。桌面构建成功后执行测试，自动提交约定目录内的源码变更，核对仓库编号、可见性和推送地址后更新 main。手工提交也会触发本地 post-commit 钩子。新克隆默认不启用。

构建标准包还需 PowerShell 7、Microsoft Edge 和 npm ci 安装的 playwright-core。脚本校验微软签名的 WebView2 引导程序，自动截取界面、排版 PDF，验证安装文件及四组桌面测试。编译器和浏览器自动化依赖只在构建端使用。发布重试按提交号复用首次生成的 ZIP 及摘要，避免重复打包导致校验不一致。安装到同一根目录时只更新属于该目录的同名快捷方式。

本机 git 配置 pulselab.publicSync 和 pulselab.standardRelease 均为 true。公开同步仅限 serendipity1026/PulseLab-Studio，仓库编号 1503307889。每次发新版先递增 package.json 和锁文件版本，再运行 npm run desktop。通过测试和安装校验后，脚本推送源码，发布无模型的 Windows x64 标准 ZIP，核对附件摘要和标签后更新中英文下载链接。同版本不会替换已发布的附件，手工提交只同步源码。若上传中断，保持当前版本和提交不变，用 node scripts/sync.cjs release 继续上传已校验的 ZIP。关闭自动发布安装包可运行 git config --local pulselab.standardRelease false。

有暂存变更、需人工检查的文件或远端冲突时先查看 `git status`。已提交但推送失败可运行 `npm run sync`。关闭自动同步用 `git config --local pulselab.autoSync false`。原始开发目录和运行时数据不在同步范围内。

## 桌面发布与文档

在已配置 pulselab.installDir 的主工作区运行 npm run desktop。系统按 package.json 版本与源码摘要生成构建编号，刷新中英文 README、docs/manual.md、离线使用说明书和首页截图，并在自测通过后切换桌面快捷方式，再同步指定仓库。按 F1 打开当前版本说明书。新功能的操作步骤和验证结果请维护在 docs/experiments.md，自动索引只覆盖固定按钮。历史实验数据保留原测试版本。安装目录按构建编号分开，运行时沿用原有用户目录和本机权重。已打开的旧窗口请保存后重新启动。

## Windows 代码签名

标准版由桌面构建流程打包。未配置证书时保持未签名并检查包内程序和安装器。正式签名需要 Windows SDK 的 SignTool 和 Windows 信任的代码签名证书。签名身份应属于发布者。

在构建用户的“个人”证书库中接入证书，私钥由 Windows 或硬件提供程序管理。设置环境变量 `PULSELAB_SIGN_THUMBPRINT` 为证书指纹，使用 40 个十六进制字符。SignTool 未加入 PATH 时，将 `PULSELAB_SIGNTOOL` 设为微软签名的 signtool.exe 完整路径。另设 `PULSELAB_REQUIRE_SIGNATURE=1` 可在缺少证书时阻止发布。不要把密钥、令牌、密码或证书文件提交到仓库。

运行 `npm run desktop`。打包时先对主程序副本签名，再生成安装清单，最后签安装程序。正式签名使用 SHA-256 和 DigiCert RFC 3161 时间戳。安装验证时检查解包后的主程序，上传前从实际 ZIP 再次提取安装器核验。已配置签名时，证书、信任链、时间戳或签名验证失败均会中止。测试证书仅限本地实验，正式构建不会调用 LocalTest。更换签名身份后应递增版本，不要重发相同标签。历史版本的签名状态不随配置改变。

## 桌面自动更新

V51.0.4 起，每次主窗口启动时默认读取本仓库 `docs/releases/latest.json`，网络失败时尝试 GitHub Releases 的 latest 接口。只处理比本机新的 Windows x64 正式标准包。应用只接受内置仓库与文件名，使用内置公钥验证版本和 ZIP 摘要签名，再验证实际 ZIP。安装只在正常退出或用户确认重启时进行。旧程序保留在 releases 中。安装根目录中的 `updates.off` 记录关闭自动更新的选择。

发布机使用当前用户 CNG 密钥 `PulseLab.Studio.Standard.Updates.v1`。公钥在 `scripts/update-public.json`。私钥不可导出，必须保留原 Windows 用户密钥。重装系统或更换密钥前应先向旧客户端发布带新信任配置的过渡版本。丢失密钥后旧客户端需要手动安装新版本。更新校验与 Windows Authenticode 签名分开管理。

修改 package.json 与锁文件中的版本号，更新 docs/experiments.md 的补丁说明，使用已配置的 `npm run desktop` 发布。发布器会用实际客户端校验代码检查新包和异常样本，发布后同步中英文 README 及签名清单。发布完成后运行 `node scripts/check-update.cjs` 从公开渠道复验，不需要 GitHub 账号。
