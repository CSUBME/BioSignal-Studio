# Numerical contract

This is an offline, single-channel teaching model. No clinical interpretation is defined. All synthetic amplitudes are nominal mV with a common scale A, not physiological calibration. Imported values use arbitrary units. Calculations use JavaScript double precision.

## Sampling and sources

Use an integer sampling rate Fs of 128–4096 Hz. For D = 1–16 seconds, N = round(D Fs), n = 0,…,N−1, t = n/Fs, w = 2πft. A is 0.01–1000. f is at least 0.1 Hz and the highest explicit sinusoid must lie strictly below Nyquist. Finite records are evaluated directly, without extrapolating the source.

Divide the following outputs by A to obtain these expressions.

| Source | Dimensionless waveform |
| --- | --- |
| Sine, cosine | sin(w), cos(w) |
| Composite | (sin(w) + 0.5 cos(3w))/1.5 |
| ECG | 0.12G(0.16,0.032) − 0.15G(0.27,0.01) + G(0.30,0.012) − 0.25G(0.33,0.014) + 0.28G(0.58,0.065) |
| EEG | 0.65 sin(w) + 0.25 sin(1.8w) + 0.1z |
| EMG | (0.1 + 0.9 sin⁶(0.8πt)) (0.6z + 0.4 cos(w)) |

G(μ,σ) = exp(−0.5 ((frac(ft)−μ)/σ)²). For ECG f is a beat rate of 0.5–3 Hz. The ECG template and burst envelope are not band-limited. At low rates, narrow peaks may be undersampled. EEG and EMG include intrinsic seeded variation z, held fixed across trials. These simplified signals do not simulate disease or electrode acquisition.

## Noise and observations

For seed s in [0, 2³¹−1], update s = (1664525s + 1013904223) mod 2³². Each uniform u = (s+0.5)/2³². Take z = sqrt(−2 ln u₁) cos(2πu₂). The source stream starts with the seed XOR 0x7483. Trial j starts with seed + j × 0x9e3779b9 modulo 2³². This is reproducible pseudorandom noise.

Let P(v) = Σ v[n]²/N. Sum enabled components z, 0.8 sin(2π·0.3t) and 0.7 sin(2πLt), L = 50 or 60 Hz, to get e. At target S in [−20,60] dB, observe y = x + e sqrt(P(x) 10^(−S/10) / P(e)). Scaling applies to the whole record. Zero power rejects scaling. With everything off, y = x.

**Ensemble** uses 2–64 aligned observations of the same x. Output at n is the arithmetic mean of yⱼ[n] over j, including trial zero as displayed input. White noise is required. Fixed-phase drift and mains are coherent across trials and may persist. A single imported record cannot provide this experiment.

## Centered filters

All time filters use odd length W = 2M+1 in [3,201]. For k = −M,…,M, output is Σ h[k] y[R(n−k)]. Reflection excludes duplicated endpoints. Let r = |n−k| mod (2N−2), then R = min(r,2N−2−r). This also handles windows longer than the record. Centering uses future samples and is unsuitable for live causal processing.

- Moving average uses h[k] = 1/W.
- Weighted average uses h[k] = (M+1−|k|)/(M+1)².
- Low-pass L(f) uses sin(2πfk/Fs)/(πk), with center 2f/Fs. Multiply by 0.54+0.46 cos(πk/M) and divide by the sum.
- High-pass uses δ−L(f₁), where δ is one only at k=0.
- Band-pass B = L(f₂)−L(f₁). Notch uses δ−B. Edges satisfy 0 < f₁ < f₂ < Fs/2. Cutoffs are nominal. Short windows can severely limit rejection and even suppress the desired band. Inspect the measured response.

## FFT and metrics

Rectangular window. Zero-pad to K, the next power of two ≥ N. The radix-2 FFT evaluates Σ x[n] exp(−2πikn/K). At k Fs/K show magnitude divided by N and doubled except at DC and Nyquist. Bin-centered tones on a full power-of-two record recover peak amplitude. Leakage spreads off-bin energy. Padding refines the frequency grid without increasing physical resolution.

The response view computes 20 log₁₀(max(10⁻⁶, |FFT(h)|)) on at least 4096 points without one-sided doubling. This is the kernel magnitude, independent of the finite record's reflected edges. There is no temporal response for trial averaging.

MSE = P(y−x), RMSE = √MSE, SNR = 10 log₁₀(P(x)/MSE). Replace y by the processed signal for output quantities. Gain = output SNR − input SNR. No mean subtraction or delay fitting. Exact nonzero reconstruction gives +∞. Undefined gain or absent reference is shown as a dash. Imported signals always lack a trusted reference.

## Reproduction

From the project root in MATLAB, run `addpath('validation/matlab'); verify_studio`. To compare the browser and MATLAB directly, reset the experiment, export CSV, then call `verify_studio('biosignal.csv')` with its actual path. The script uses its own random stream for the independent noise test. The CSV check uses the exact browser input and checks the default 61-tap filter including both edges. No toolbox is needed.
