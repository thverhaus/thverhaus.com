/* Experimental metadata-only quiet-track compensation.
   YouTube's existing loud-track attenuation is retained. Reserve 12 dB of player
   headroom, compensate only negative loudnessDb, never amplify above 100%.
   The controlled A/B playlist uses the same 25% reference with the toggle off. */
(function () {
    'use strict';
    if (window.hafidAudioTick) return;
    var BASE = 25, TEST = '__hafid_audio_test', enabled = false, trial = false;
    var meta = window.HAFID_AUDIO_META || {}, tests = window.HAFID_AUDIO_TESTS || [];
    var saved = null, currentId = '', requestedId = '', rampTimer = null;
    var target = null, commanded = null, lastPlayer = null;
    function p() { return typeof player !== 'undefined' ? player : null; }
    function active() { return enabled || trial; }
    function idOf(v) { return typeof v === 'string' ? v : v && v.videoId; }
    function videoId() { try { return p().getVideoData().video_id || ''; } catch (e) { return ''; } }
    function actualVolume() { try { var v = p().getVolume(); return typeof v === 'number' && isFinite(v) ? v : 100; } catch (e) { return 100; } }
    function remember() { if (saved === null) saved = actualVolume(); }
    function volume(v) {
        if (!p() || !p().setVolume) return;
        v = Math.max(0, Math.min(100, v));
        if (commanded === null || Math.abs(commanded - v) >= 0.25) { p().setVolume(v); commanded = v; }
    }
    function cancelRamp() { if (rampTimer !== null) clearTimeout(rampTimer); rampTimer = null; }
    function ramp() {
        rampTimer = null;
        if (target === null || !p() || !p().setVolume) return;
        var from = commanded === null ? actualVolume() : commanded;
        if (Math.abs(from - target) < 0.3) { volume(target); return; }
        // Smaller upward steps; no AudioContext, system-volume or microphone use.
        var factor = target > from ? Math.pow(10, 0.5 / 20) : Math.pow(10, -1 / 20);
        var next = from > 0 ? from * factor : 0.5;
        volume(target > from ? Math.min(target, next) : Math.max(target, next));
        rampTimer = setTimeout(ramp, 100);
    }
    function aim(v, immediate) {
        target = Math.max(0, Math.min(100, v));
        cancelRamp();
        if (immediate) volume(target); else ramp();
    }
    function desired() {
        if (!active()) return saved === null ? actualVolume() : saved;
        var m = meta[currentId];
        if (!enabled || !m || m.supported !== true || typeof m.loudnessDb !== 'number' || !isFinite(m.loudnessDb)) return BASE;
        return Math.min(100, BASE * Math.pow(10, Math.min(12, Math.max(0, -m.loudnessDb)) / 20));
    }
    function apply(immediate) { if (active()) { remember(); aim(desired(), !!immediate); } }
    function begin(id) {
        if (!active()) return;
        remember(); requestedId = id || ''; currentId = id || '';
        commanded = null;
        // Reset before loading, so a quiet predecessor's higher gain cannot
        // carry into the opening of an unknown/loud next track.
        aim(BASE, true);
    }
    function install() {
        var playerNow = p();
        if (playerNow && typeof playerNow.loadVideoById === 'function' && !playerNow.loadVideoById.__hafidAudio) {
            var original = playerNow.loadVideoById;
            function load(v) { if (p() === playerNow) begin(idOf(v)); return original.apply(playerNow, arguments); }
            load.__hafidAudio = true;
            load.__hafidRecovery = !!original.__hafidRecovery;
            playerNow.loadVideoById = load;
        }
        if (typeof window.onPlayerReady === 'function' && !window.onPlayerReady.__hafidAudio) {
            var previousReady = window.onPlayerReady;
            function ready(e) { var result = previousReady.apply(this, arguments); if (active()) { commanded = null; begin(videoId()); apply(false); } return result; }
            ready.__hafidAudio = true; window.onPlayerReady = ready;
        }
        if (typeof window.loadChannel === 'function' && !window.loadChannel.__hafidAudio) {
            var previousChannel = window.loadChannel;
            function channel(key) {
                var was = trial; trial = key === TEST;
                if (trial) remember();
                var result = previousChannel.apply(this, arguments);
                if (was && !active() && saved !== null) { commanded = null; aim(saved, false); }
                return result;
            }
            channel.__hafidAudio = true; window.loadChannel = channel;
        }
    }
    window.hafidAudioSetEnabled = function (on) {
        on = !!on; install();
        if (on === enabled) return;
        if (on) remember();
        enabled = on; currentId = videoId(); requestedId = '';
        commanded = null;
        aim(active() ? desired() : saved === null ? actualVolume() : saved, false);
    };
    window.hafidAudioMetadata = function (m) {
        if (!m || !/^[A-Za-z0-9_-]{11}$/.test(m.id)) return;
        meta[m.id] = m;
        if (m.id === currentId && m.id === videoId() && active()) apply(false);
    };
    window.hafidAudioInfo = function () {
        var m = meta[currentId] || {};
        return {enabled: enabled, trial: trial, id: currentId, volume: actualVolume(),
            loudnessDb: typeof m.loudnessDb === 'number' ? m.loudnessDb : null,
            measured: m.supported === true, title: m.title || ''};
    };
    window.hafidAudioTick = function () {
        install();
        if (lastPlayer !== p()) { lastPlayer = p(); commanded = null; if (active()) begin(videoId()); }
        var id = videoId();
        if (requestedId && id !== requestedId) return; // old API response while next video loads
        requestedId = '';
        if (active() && id && id !== currentId) { begin(id); requestedId = ''; }
        if (active() && id && id === currentId && rampTimer === null) apply(false);
    };
    window.hafidStartAudioTest = function (id) {
        if (typeof databaseLoaded === 'undefined' || !databaseLoaded || !p() || !p().loadVideoById || !tests.length) return [];
        install(); remember();
        allPlaylists[TEST] = tests.map(function (v) { return v.id; });
        channelInfo[TEST] = {name: 'Hljóðpróf — Hafid mtv', icon: '♫'};
        var selected = id || tests[0].id;
        if (allPlaylists[TEST].indexOf(selected) < 0) return [];
        // This test channel must not insert foreign retro-commercial videos.
        if (!window.__hafidAudioAdGuard && typeof window.playRandomCommercial === 'function') {
            var previousAd = window.playRandomCommercial;
            window.playRandomCommercial = function () {
                if (currentChannel === TEST) { videosSinceLastCommercial = 0; return playNextVideo(); }
                return previousAd.apply(this, arguments);
            };
            window.__hafidAudioAdGuard = true;
        }
        isPlayingCommercial = false; videoBeforeCommercial = null;
        loadChannel(TEST, selected);
        var at = allPlaylists[TEST].indexOf(selected);
        currentPlaylist = allPlaylists[TEST].slice(at).concat(allPlaylists[TEST].slice(0, at));
        currentVideoIndex = 0;
        return [{label: 'Spila prófunarlög', cmd: 'window.hafidStartAudioTest();'}].concat(tests.map(function (v) {
            return {label: v.label, cmd: 'window.hafidStartAudioTest(' + JSON.stringify(v.id) + ');'};
        }));
    };
    install();
}());
