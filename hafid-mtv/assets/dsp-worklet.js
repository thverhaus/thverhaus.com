/* Temporary stereo-linked trial: no makeup gain. Peak limiter, not true-peak. */
class HafidMildDsp extends AudioWorkletProcessor {
    constructor() {
        super();
        this.delay = Math.max(1, Math.round(sampleRate * 0.005));
        this.rings = [new Float32Array(this.delay), new Float32Array(this.delay)];
        this.index = 0; this.envelope = 0; this.limitGain = 1;
        this.attack = Math.exp(-1 / (sampleRate * 0.010));
        this.release = Math.exp(-1 / (sampleRate * 0.200));
        this.limitRelease = Math.exp(-1 / (sampleRate * 0.100));
        // Media-element volume and YouTube attenuation precede this node.
        // Match the normalizer's 25% reference, rather than full-scale input.
        this.referenceGain = 0.25;
        this.referenceDb = 20 * Math.log10(this.referenceGain);
        this.thresholdDb = -18 + this.referenceDb;
        this.ceilingDb = -1 + this.referenceDb;
        this.ceiling = Math.pow(10, this.ceilingDb / 20);
        this.qSize = this.delay + 2; this.qPeaks = new Float64Array(this.qSize); this.qIndices = new Float64Array(this.qSize); this.head = 0; this.tail = 0; this.frames = 0;
        this.inPeak = 0; this.outPeak = 0; this.compMax = 0; this.limitMax = 0; this.detectorPeak = 0;
        this.port.onmessage = (event) => {
            if (!event.data || !event.data.reset) return;
            this.rings[0].fill(0); this.rings[1].fill(0);
            this.index = 0; this.envelope = 0; this.limitGain = 1; this.head = 0; this.tail = 0; this.frames = 0;
            this.inPeak = 0; this.outPeak = 0; this.compMax = 0; this.limitMax = 0; this.detectorPeak = 0;
        };
    }
    process(inputs, outputs) {
        const input = inputs[0], output = outputs[0];
        if (!output || !output[0]) return true;
        for (let i = 0; i < output[0].length; i++) {
            const l = input && input[0] ? input[0][i] || 0 : 0;
            const r = input && input[1] ? input[1][i] || 0 : l;
            const peak = Math.max(Math.abs(l), Math.abs(r));
            const a = peak > this.envelope ? this.attack : this.release;
            this.envelope = a * this.envelope + (1 - a) * peak;
            this.detectorPeak = Math.max(this.detectorPeak, this.envelope);
            const db = 20 * Math.log10(Math.max(1e-12, this.envelope));
            // -18 dB relative to 25% reference, 1.5:1, 6 dB knee; max 3 dB reduction.
            const x = db - this.thresholdDb, slope = 1 - 1 / 1.5;
            const reduction = Math.min(3, x <= -3 ? 0 : x >= 3 ? slope * x : slope * (x + 3) * (x + 3) / 12);
            const gain = Math.pow(10, -reduction / 20);
            const postPeak = peak * gain, index = this.index;
            while (this.tail > this.head && this.qPeaks[(this.tail - 1) % this.qSize] <= postPeak) this.tail--;
            this.qPeaks[this.tail % this.qSize] = postPeak; this.qIndices[this.tail % this.qSize] = index; this.tail++;
            while (this.tail > this.head && this.qIndices[this.head % this.qSize] < index - this.delay) this.head++;
            const futurePeak = this.qPeaks[this.head % this.qSize];
            const wanted = Math.min(1, this.ceiling / Math.max(1e-12, futurePeak));
            this.limitGain = wanted < this.limitGain ? wanted : this.limitRelease * this.limitGain + (1 - this.limitRelease) * wanted;
            const at = index % this.delay;
            for (let ch = 0; ch < output.length; ch++) {
                if (ch > 1) { output[ch][i] = 0; continue; }
                const delayed = this.rings[ch][at];
                this.rings[ch][at] = (ch === 0 ? l : r) * gain;
                const y = Math.max(-this.ceiling, Math.min(this.ceiling, delayed * this.limitGain));
                output[ch][i] = y; this.outPeak = Math.max(this.outPeak, Math.abs(y));
            }
            this.inPeak = Math.max(this.inPeak, peak); this.compMax = Math.max(this.compMax, reduction);
            this.limitMax = Math.max(this.limitMax, -20 * Math.log10(Math.max(1e-12, this.limitGain)));
            this.index++; this.frames++;
        }
        if (this.frames >= sampleRate) {
            this.port.postMessage({inputPeak: this.inPeak, outputPeak: this.outPeak, compressorReductionDb: this.compMax,
                limiterReductionDb: this.limitMax, ceilingDbfs: this.ceilingDb, thresholdDbfs: this.thresholdDb, referenceVolume: 25,
                detectorPeakDbfs: 20 * Math.log10(Math.max(1e-12, this.detectorPeak)), lookaheadMs: 5, truePeak: false});
            this.frames = 0; this.inPeak = 0; this.outPeak = 0; this.compMax = 0; this.limitMax = 0; this.detectorPeak = 0;
        }
        return true;
    }
}
registerProcessor('hafid-mild-dsp', HafidMildDsp);
