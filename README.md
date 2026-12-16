![BioSignal Studio · Interactive signal processing laboratory](docs/banner.svg)

# <img src="public/logo.svg" width="36" alt="CSUBME"> BioSignal Studio

**[Open the live studio](https://csubme.github.io/BioSignal-Studio/)** · [简体中文](README.zh-CN.md) · [Numerical methods](docs/algorithms.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

An interactive, open-source biomedical signal processing studio for education, research, and scientific visualization.

**Does a smoother ECG preserve the original peak?** Add noise to a known waveform, compare the reconstruction with its reference, then inspect what disappeared in the frequency domain. Everything runs locally in the browser. No account, cloud processing or external API is required.

![Default simulated ECG with noisy input, known reference, FIR output and one-sided FFT](docs/workspace.png)

## Run locally

Use Node.js 24 and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open the local address printed by Vite, including `/BioSignal-Studio/`. To preview the production output, run `npm run build` followed by `npm run preview`.

## Three experiments

1. **ECG denoising.** Reset to 500 Hz, 5 seconds, seed 42, 8 dB input SNR and a 61-tap 35 Hz low-pass. The default output is about 17.58 dB. Drag over a peak, lower the cutoff and watch RMSE. A smooth trace can still distort the peak.
2. **Coherent interference.** Open [repeat-trials.json](examples/repeat-trials.json) with **Open preset**. Compare 2 and 16 observations. Turn on 50 Hz interference and check the FFT. Averaging preserves a phase-locked component.
3. **Unreferenced data.** Import [sine.csv](examples/sine.csv). Find 16 Hz in the spectrum. SNR and error fields are blank because an imported record has no trusted clean reference.

## What the lab supports

| Stage | Controls and results |
| --- | --- |
| Generate | Teaching ECG, EEG and EMG, sine, cosine and composite tones. Change duration, rate, scale and frequency. |
| Contaminate | White Gaussian noise, drift, 50 or 60 Hz interference, combined target SNR and a repeatable seed. |
| Process | Centered moving and triangular averages, Hamming-windowed FIR low-pass, high-pass, band-pass and notch, or averaging over aligned trials. |
| Inspect | Time traces, one-sided amplitude FFT, filter magnitude, drag zoom, double-click reset and PNG export. |
| Measure | Input and output SNR, gain, output MSE and RMSE when ground truth exists. |

CSV accepts a numeric **signal** column with 16–65,536 samples and optional uniformly spaced **time_s** in seconds. Files must be under 8 MB. Without a time column, set the sample rate explicitly. Time starts at zero after import. Export includes input, filtered values and a reference only for simulations. Extra columns are ignored on import. JSON presets save parameters only. Load a compatible CSV first when restoring an imported experiment.

## Implementation and verification

React and TypeScript render the controls. Plotly.js draws the charts. [Core functions](src/core.ts) have no UI dependencies. [File handling](src/io.ts) validates data and presets. Vite bundles the client for GitHub Pages. GitHub Actions runs the same four checks below and deploys main after success when Pages is configured.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

See the [equations and boundary rules](docs/algorithms.md), [Vitest fixtures](tests/core.test.ts) and [MATLAB reference](validation/matlab/verify_studio.m). Tests cover known tones, amplitude scaling, measured noise power, coherent and random components, filter gain, reflection, invalid inputs and missing references.

## Scope and roadmap

For education and research only. **Do not use for diagnosis, monitoring or treatment.** Synthetic signals are simplified teaching models. The app handles one uniformly sampled channel, uses noncausal centered filters and does not certify input provenance. Avoid identifiable recordings. Larger records and trial counts may take longer on slower devices.

Next priorities are accessible chart summaries and keyboard zoom, then window choices with spectral leakage tests, followed by aligned multi-trial CSV support. These are planned features. Contributions are welcome through the [guide](CONTRIBUTING.md). See [security](SECURITY.md), [conduct](CODE_OF_CONDUCT.md) and the [MIT license](LICENSE).
