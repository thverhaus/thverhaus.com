/* Feature-checked embed-only trial. No processing/timer until explicit native enable.
   Intent survives buffering, pause, media/frame replacement and track changes. */
(function () {
    'use strict';
    if (window.__hafidDspTrial || !/^\/embed\//.test(location.pathname) || typeof HafidDspBridge === 'undefined') return;
    window.__hafidDspTrial = true;
    var frameId = Math.random().toString(36).slice(2) + Date.now().toString(36);
    var wanted = false, starting = false, generation = 0, timer = null;
    var context = null, source = null, node = null, video = null, attached = false;
    var lastMeasurement = 0;
    var sourceKey = '', attemptStarted = 0, blockedKey = null, trackId = '', started = 0, lastSignal = 0, latest = null;
    var previousState = '', previousDetail = '';
    function key(v) { return v ? (v.currentSrc || v.src || '') : ''; }
    function supported(v) { return key(v).indexOf('blob:' + location.origin + '/') === 0 && !v.mediaKeys; }
    function send(state, detail, reload, force) {
        if (!force && state === previousState && detail === previousDetail) return;
        previousState = state; previousDetail = detail;
        try { HafidDspBridge.postMessage(JSON.stringify({type: 'dsp', frameId: frameId, state: state,
            processing: !!(wanted && attached && context && context.state === 'running'), detail: detail || '', reload: !!reload, signal: !!lastSignal, metrics: latest, path: location.pathname,
            mediaTime: video ? video.currentTime : null, mediaVolume: video ? video.volume : null,
            paused: video ? video.paused : null})); } catch (ignored) {}
    }
    function finish(state, detail) {
        wanted = false; starting = false; generation++;
        if (timer !== null) clearInterval(timer); timer = null;
        if (source) try { source.disconnect(); if (node) node.disconnect(); source.connect(context.destination); } catch (ignored) {}
        send(state, detail, attached, true);
        if (context && !attached) try { context.close(); } catch (ignored) {}
    }
    function newTrack() {
        lastSignal = 0; latest = null; started = Date.now(); blockedKey = null;
        if (node) try { node.reset(); } catch (ignored) {}
        if (wanted) send('waiting', 'Nýtt lag — prófun heldur áfram…', false, true);
    }
    async function attach(candidate) {
        if (!wanted || starting || source || !candidate || candidate.paused || candidate.readyState < 3) return;
        var candidateKey = key(candidate);
        if (blockedKey === candidateKey) return;
        if (!supported(candidate)) {
            blockedKey = candidateKey;
            send('failed', 'Þetta lag styður ekki prófið. Bíð eftir næsta lagi.', false); return;
        }
        starting = true; attemptStarted = Date.now(); var token = ++generation;
        var ownContext = null;
        try {
            ownContext = new AudioContext({latencyHint: 'interactive'}); context = ownContext;
            await ownContext.resume();
            if (!wanted || token !== generation) { ownContext.close(); return; }
            if (ownContext.state !== 'running' || !window.hafidBuiltinDsp) throw new Error('Innbyggð hljóðvinnsla er ekki tiltæk.');
            var prepared = await window.hafidBuiltinDsp.create(ownContext);
            if (!wanted || token !== generation) { prepared.disconnect(); ownContext.close(); return; }
            if (candidate !== document.querySelector('video') || key(candidate) !== candidateKey) {
                prepared.disconnect(); ownContext.close(); starting = false; return;
            }
            node = prepared; node.connect(ownContext.destination);
            video = candidate; source = ownContext.createMediaElementSource(candidate); attached = true;
            source.connect(node.input); sourceKey = candidateKey; started = Date.now(); lastSignal = 0; starting = false;
        } catch (e) {
            if (!wanted || token !== generation) { if (ownContext) ownContext.close(); return; }
            blockedKey = candidateKey; starting = false;
            if (attached) finish('failed', String(e.message || e));
            else { if (ownContext) ownContext.close(); send('failed', String(e.message || e) + ' Bíð eftir næsta lagi.', false); }
        }
    }
    function tick() {
        if (!wanted) return;
        var candidate = document.querySelector('video');
        if (starting && Date.now() - attemptStarted > 15000) {
            generation++; starting = false; blockedKey = key(candidate);
            if (context && !attached) try { context.close(); } catch (ignored) {}
            send('failed', 'Hleðsla vinnslunnar tókst ekki fyrir þetta lag. Bíð eftir næsta lagi.', false);
        }
        if (source && candidate !== video) {
            if (!candidate || candidate.paused || candidate.readyState < 3) { started = Date.now(); send('waiting', 'Bíð eftir nýju lagi…', false); return; }
            finish('reattach', 'Tengi prófið við nýjan spilara…'); return;
        }
        if (!source) {
            if (!candidate || candidate.paused || candidate.readyState < 3) send('waiting', 'Bíð eftir spilun…', false);
            else attach(candidate);
            return;
        }
        if (video.paused || video.ended || video.readyState < 3 || video.muted || video.volume === 0) {
            started = Date.now();
            send('waiting', 'Prófið er í gangi — bíð eftir hljóði.', false); return;
        }
        if (key(video) !== sourceKey) {
            sourceKey = key(video); newTrack();
            if (!supported(video)) { finish('failed', 'Þetta lag styður ekki prófið. Bíð eftir næsta lagi.'); return; }
        }
        if (context.state !== 'running') {
            if (context.state === 'suspended') {
                context.resume().catch(function () {}); started = Date.now();
                send('waiting', 'Bíð eftir að hljóðspilarinn haldi áfram…', false); return;
            }
            finish('failed', 'Hljóðleið þessa lags stöðvaðist. Bíð eftir næsta lagi.'); return;
        }
        if (Date.now() - lastMeasurement >= 1000) {
            lastMeasurement = Date.now(); latest = node.read();
            if (latest.inputSamplePeak > 0.00001) lastSignal = Date.now();
            send(lastSignal ? 'running' : 'waiting', lastSignal ? 'Innbyggður compressor virkur.' : 'Bíð eftir hljóðmerki…', false, true);
        }
        // Silence alone does not establish a processing fault. Keep the native
        // graph connected through quiet intros, fades and silent video tails.
    }
    HafidDspBridge.onmessage = function (event) {
        try {
            var command = JSON.parse(event.data);
            if (command.enabled === true) {
                if (command.trackId !== undefined && command.trackId !== trackId) { trackId = command.trackId; newTrack(); }
                if (!wanted) { wanted = true; blockedKey = null; started = Date.now(); timer = setInterval(tick, 500); }
                tick();
            } else if (wanted || attached) finish('off', 'Prófið er slökkt. Niðurstöðurnar eru varðveittar.');
        } catch (ignored) {}
    };
    send('hello', 'Prófið er tilbúið en slökkt.', false, true);
}());
