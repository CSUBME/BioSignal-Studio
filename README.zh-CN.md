![BioSignal Studio](docs/banner.svg)

# BioSignal Studio · 生理信号处理实验室

**[在线体验](https://csubme.github.io/BioSignal-Studio/)** · [English](README.md) · [算法说明](docs/algorithms.md) · [参与贡献](CONTRIBUTING.md) · [MIT](LICENSE)

在浏览器里生成教学模拟波形，加入指定信噪比的噪声，再从时域、频谱和重建误差判断滤波效果。数据只在浏览器内处理，无需注册。

![中文浅色工作台实测截图](docs/workspace-zh.png)

## 快速开始

在安装 Node.js 24 的电脑上，从项目根目录运行 `npm ci` 和 `npm run dev`，打开终端输出的地址，保留路径 `/BioSignal-Studio/`。切换到中文后可尝试三个实验。

1. 默认心电实验采用 500 Hz、5 秒、种子 42、输入 8 dB 和 61 点 35 Hz 低通。输出约 17.58 dB。拖动放大心电峰，降低截止频率，观察误差是否反而上升。
2. 用“恢复配置”载入 [集合平均参数](examples/repeat-trials.json)。将观测次数从 2 增至 16，再开启 50 Hz 干扰，观察相干干扰为何仍然存在。
3. 导入[单频样例](examples/sine.csv)，在 FFT 中找到 16 Hz 峰。导入数据没有可信参考，信噪比、增益、均方误差和均方根误差会显示为横线。

## 功能与边界

- 信号包括教学模拟 ECG、EEG、EMG、正弦、余弦和复合波，可调采样率、时长、振幅和频率。噪声包括高斯白噪声、基线漂移及 50 或 60 Hz 工频干扰。
- 支持多次对齐观测的集合平均、移动平均、三角加权平均和四类 FIR 滤波。可查看时域、单边幅度谱和幅频响应，双击复位并导出 PNG。
- CSV 须小于 8 MB，包含 signal 数值列，16 至 65,536 点。可选 time_s 等间隔秒列，缺省时需核对采样率。导入会将起点归零，并忽略其他列。JSON 仅存参数，恢复导入实验前需重新载入相符 CSV。
- React、TypeScript 和 Plotly.js 负责交互与绘图，[计算模块](src/core.ts)独立于界面。用 `npm run typecheck`、`npm run lint`、`npm test`、`npm run build` 检查。另附 [MATLAB 验证脚本](validation/matlab/verify_studio.m)与[数学定义和边界策略](docs/algorithms.md)。
- 后续计划增加键盘缩放、频谱窗函数和多次观测导入。欢迎按[贡献指南](CONTRIBUTING.md)提交合成样例与测试。

仅用于教育与研究，不用于临床诊断、监护或治疗。模拟信号是简化数学模型，居中滤波需要未来样本。请勿载入可识别个人身份的记录。
