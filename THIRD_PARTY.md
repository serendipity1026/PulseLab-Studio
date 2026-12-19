# Third-party components

| Component | Build input | Where it is used |
| --- | --- | --- |
| [EEcircuit Engine](https://github.com/eelab-dev/EEcircuit-engine) | 1.9.0 | Browser simulation worker. The build adapts its Simulation export and copies the package license into dist. |
| [PDF.js](https://github.com/mozilla/pdf.js) | 5.4.624 | Local PDF import. The build packages the viewer library and worker, and copies the package license into dist. |
| [Microsoft WebView2](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.2365.46) | 1.0.2365.46 | Windows host and native loader. The SDK is fetched and checked during the desktop build. |
| [node-llama-cpp](https://github.com/withcatai/node-llama-cpp) | [Optional lockfile](src/inference/package-lock.json) | Local inference with CPU or Vulkan backends. |

Package versions and integrity records are in the lockfiles. The optional language model weights and manufacturer SPICE libraries are supplied locally by the operator. They are excluded from this repository. Review applicable notices before redistributing a compiled build.
