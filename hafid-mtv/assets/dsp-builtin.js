/* Built-in audio nodes only. No JavaScript sample-processing callback.
   Before touching media, measure the engine's fixed makeup gain offline and
   verify that compensation preserves quiet audio and reduces louder audio. */
(function () {
    'use strict';
    if (window.hafidBuiltinDsp) return;
    var calibration = null;
    function compressor(context) {
        var c = context.createDynamicsCompressor();
        c.threshold.value = -30.04119982655925;
        c.knee.value = 6; c.ratio.value = 1.3;
        c.attack.value = 0.01; c.release.value = 0.2;
        c.channelCount = 2; c.channelCountMode = 'explicit';
        return c;
    }
    async function probe(amplitude, correction) {
        var Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        if (!Offline) throw new Error('Spilarinn styður ekki sjálfsprófun compressors.');
        var rate = 48000, context = new Offline(2, rate, rate);
        var buffer = context.createBuffer(2, rate, rate);
        for (var channel = 0; channel < 2; channel++) {
            var data = buffer.getChannelData(channel);
            for (var i = 0; i < rate; i++) data[i] = amplitude * Math.sin(2 * Math.PI * 440 * i / rate);
        }
        var source = context.createBufferSource(); source.buffer = buffer;
        var c = compressor(context), gain = context.createGain(); gain.gain.value = correction;
        source.connect(c); c.connect(gain); gain.connect(context.destination); source.start();
        var output = await context.startRendering(), samples = output.getChannelData(0);
        var sum = 0;
        for (var j = rate / 2; j < rate; j++) sum += samples[j] * samples[j];
        return Math.sqrt(sum / (rate / 2)) / (amplitude / Math.sqrt(2));
    }
    async function calibrate() {
        var quietGain = await probe(0.002, 1);
        if (!isFinite(quietGain) || quietGain < 0.8 || quietGain > 4) throw new Error('Sjálfsprófun compressors mistókst.');
        var correction = 1 / quietGain;
        var quiet = await probe(0.002, correction), loud = await probe(0.16, correction);
        if (!isFinite(quiet) || Math.abs(20 * Math.log10(quiet)) > 0.1 || !isFinite(loud) || loud <= 0 || loud >= 0.98 || loud < 0.3)
            throw new Error('Sjálfsprófun staðfesti ekki rétta hljóðvinnslu.');
        return {correction: correction, quietGainDb: 20 * Math.log10(quiet), loudGainDb: 20 * Math.log10(loud)};
    }
    window.hafidBuiltinDsp = {
        create: async function (context) {
            if (!calibration) calibration = calibrate();
            var checked = await calibration;
            var analyser = context.createAnalyser(), c = compressor(context), gain = context.createGain();
            analyser.fftSize = 256;
            var samples = new Float32Array(analyser.fftSize);
            gain.gain.value = checked.correction;
            analyser.connect(c); c.connect(gain);
            return {
                input: analyser,
                connect: function (destination) { gain.connect(destination); },
                disconnect: function () { analyser.disconnect(); c.disconnect(); gain.disconnect(); },
                reset: function () {
                    // Replace the native dynamics state between songs, retaining
                    // the same MediaElementSource and input/output connection.
                    analyser.disconnect(); c.disconnect(); c = compressor(context);
                    analyser.connect(c); c.connect(gain);
                },
                read: function () {
                    analyser.getFloatTimeDomainData(samples);
                    var peak = 0;
                    for (var i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
                    return {engine: 'builtin-compressor', inputSamplePeak: peak,
                        compressorReductionDb: Math.max(0, -c.reduction), nativeReductionDb: c.reduction,
                        makeupCorrectionDb: 20 * Math.log10(checked.correction),
                        selfTestQuietGainDb: checked.quietGainDb, selfTestLoudGainDb: checked.loudGainDb,
                        ratio: 1.3, thresholdDbfs: c.threshold.value, limiter: false};
                }
            };
        }
    };
}());
