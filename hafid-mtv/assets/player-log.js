/* Spilara-dagbók (0.28): skráir stöðu YouTube-spilarans, villur, skipp og hver kallaði á næsta lag.
   Breytir engu í spilun. Appið sækir færslurnar reglulega og geymir síðustu klukkutímana á boxinu. */
(function () {
    'use strict';
    if (window.hafidPlayerLogInstall) { window.hafidPlayerLogInstall(); return; }
    var buf = [], seq = 0, MAX = 4000, busy = Object.create(null);
    var wrappers = typeof WeakSet === 'function' ? new WeakSet() : null, players = typeof WeakSet === 'function' ? new WeakSet() : null;
    var NAMES = ['playNextVideo', 'nextVideo', 'skipDeadVideo', 'armPlayWatchdog', 'rebuildPlayerForThrottle', 'showPlaybackPaused',
        'loadChannel', 'playRandomCommercial', 'onPlayerError', 'onPlayerStateChange', 'hafidResetAfterDsp',
        'hafidStartIceland', 'hafidStartAfterDark', 'hafidStartChristmas', 'hafidStartList'];
    var INTERESTING = /watchdog|skip|dead|commercial|error|fail|stall|throttle|rebuild|paused|unavailable|blocked|⏱|🎬|💀|⚠|❌/i;

    function p() { return typeof player !== 'undefined' ? player : null; }
    function state() {
        var o = {};
        try {
            o.ch = typeof currentChannel !== 'undefined' ? currentChannel : null;
            o.idx = typeof currentVideoIndex !== 'undefined' ? currentVideoIndex : null;
            o.com = typeof isPlayingCommercial !== 'undefined' ? !!isPlayingCommercial : null;
            var pl = p();
            if (pl && pl.getPlayerState) {
                o.st = pl.getPlayerState();
                o.t = Math.round(pl.getCurrentTime() * 10) / 10;
                o.d = Math.round(pl.getDuration());
                o.v = pl.getVideoData().video_id;
                o.vol = pl.getVolume ? pl.getVolume() : null;
                o.mute = pl.isMuted ? pl.isMuted() : null;
            }
        } catch (ignored) {}
        return o;
    }
    function from() {
        try { throw new Error('x'); } catch (e) {
            return String(e.stack || '').split('\n').slice(3, 9).map(function (s) {
                return s.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^)\s]*\/([^/)\s]+)\)?/g, '$1');
            }).join(' < ').slice(0, 400);
        }
    }
    function short(v) {
        try { if (typeof v === 'string') return v.slice(0, 80); if (v && typeof v === 'object') return JSON.stringify(v).slice(0, 120); return v; } catch (e) { return '?'; }
    }
    function log(kind, data) {
        var e = state();
        e.k = kind; e.at = Date.now(); e.n = ++seq;
        if (data) for (var key in data) e[key] = data[key];
        buf.push(e);
        if (buf.length > MAX) buf.splice(0, buf.length - MAX);
    }
    window.hafidPlayerLog = log;
    window.hafidPlayerLogDrain = function () { log('snap'); var out = buf; buf = []; return JSON.stringify(out); };

    function copyFlags(from, to) { for (var k in from) { try { if (k.indexOf('__') === 0) to[k] = from[k]; } catch (ignored) {} } }
    function wrapGlobal(name) {
        var fn = window[name];
        if (typeof fn !== 'function' || (wrappers && wrappers.has(fn)) || fn.__hafidLog) return;
        var wrapped = function () {
            var top = !busy[name];
            if (top) {
                busy[name] = true;
                var args = [];
                for (var i = 0; i < arguments.length && i < 3; i++) args.push(short(arguments[i]));
                log('call', {fn: name, args: args, from: from()});
            }
            try { return fn.apply(this, arguments); } finally { if (top) busy[name] = false; }
        };
        copyFlags(fn, wrapped);
        wrapped.__hafidLog = true;
        if (wrappers) wrappers.add(wrapped);
        window[name] = wrapped;
    }
    function watchPlayer() {
        var pl = p();
        if (!pl || (players && players.has(pl)) || pl.__hafidLogWatched) return;
        if (players) players.add(pl); else pl.__hafidLogWatched = true;
        log('player', {note: 'nýr spilari'});
        try {
            if (pl.addEventListener) {
                pl.addEventListener('onStateChange', function (e) { if (e && e.target === p()) log('state', {s: e.data}); });
                pl.addEventListener('onError', function (e) { if (e && e.target === p()) log('yterror', {code: e.data}); });
                pl.addEventListener('onAutoplayBlocked', function () { log('autoplayBlocked'); });
            }
        } catch (err) { log('note', {msg: 'addEventListener: ' + err}); }
    }
    function wrapLoad() {
        var pl = p();
        if (!pl || typeof pl.loadVideoById !== 'function') return;
        var fn = pl.loadVideoById;
        if ((wrappers && wrappers.has(fn)) || fn.__hafidLog) return;
        var wrapped = function (target) {
            var top = !busy.__load;
            if (top) { busy.__load = true; log('load', {id: short(typeof target === 'string' ? target : target && target.videoId), from: from()}); }
            try { return fn.apply(pl, arguments); } finally { if (top) busy.__load = false; }
        };
        copyFlags(fn, wrapped);
        wrapped.__hafidLog = true;
        if (wrappers) wrappers.add(wrapped);
        pl.loadVideoById = wrapped;
    }
    ['log', 'warn', 'error'].forEach(function (level) {
        var orig = console[level];
        if (typeof orig !== 'function') return;
        console[level] = function () {
            try {
                var text = Array.prototype.map.call(arguments, function (a) { return typeof a === 'string' ? a : short(a); }).join(' ');
                if (level !== 'log' || INTERESTING.test(text)) log('console', {level: level, msg: text.slice(0, 240)});
            } catch (ignored) {}
            return orig.apply(console, arguments);
        };
    });
    window.addEventListener('error', function (e) { log('jserror', {msg: String(e.message).slice(0, 200), src: String(e.filename || '').split('/').pop(), line: e.lineno}); });
    window.addEventListener('online', function () { log('net', {online: true}); });
    window.addEventListener('offline', function () { log('net', {online: false}); });
    document.addEventListener('visibilitychange', function () { log('visible', {state: document.visibilityState}); });

    window.hafidPlayerLogInstall = function () {
        NAMES.forEach(wrapGlobal);
        watchPlayer();
        wrapLoad();
    };
    log('start', {ua: navigator.userAgent.slice(0, 160)});
    window.hafidPlayerLogInstall();
}());
