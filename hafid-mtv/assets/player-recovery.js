/* Reset the iframe only when advancing after an unplayable-video error/watchdog.
   The site's skip delay, dead-video memory, failure cap and next-song choice remain authoritative. */
(function () {
    'use strict';
    if (window.hafidInstallRecovery) { window.hafidInstallRecovery(); return; }
    var failedPlayer = null;
    function current() { return typeof player !== 'undefined' ? player : null; }
    function live() { return !!window.isLiveMode; }
    function rebuild(old, id, start) {
        if (!old || !id || typeof YT === 'undefined' || typeof YT.Player !== 'function') return false;
        var mount = document.getElementById('player');
        var parent = mount && mount.parentNode;
        if (!parent) return false;
        var volume = null, muted = false;
        try { if (old.getVolume) volume = old.getVolume(); if (old.isMuted) muted = old.isMuted(); } catch (ignored) {}
        failedPlayer = null;
        if (typeof clearPlayWatchdog === 'function') clearPlayWatchdog();
        try { old.destroy(); } catch (ignored) {}
        player = null;
        var stale = document.getElementById('player');
        if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
        var fresh = document.createElement('div');
        fresh.id = 'player';
        parent.appendChild(fresh);
        try {
            player = new YT.Player('player', {
                width: '100%', height: '100%', videoId: id,
                playerVars: {autoplay: 1, controls: 0, fs: 0, cc_load_policy: 0,
                    rel: 0, iv_load_policy: 3, playsinline: 1, start: start || 0},
                events: {
                    onReady: function (e) {
                        if (e.target !== current()) return;
                        window.hafidInstallRecovery();
                        if (typeof onPlayerReady === 'function') onPlayerReady(e);
                        try { if (volume !== null && e.target.setVolume) e.target.setVolume(volume);
                            if (muted && e.target.mute) e.target.mute(); } catch (ignored) {}
                        if (window.hafidAudioTick) window.hafidAudioTick();
                    },
                    onStateChange: function (e) {
                        if (e.target === current() && typeof onPlayerStateChange === 'function') onPlayerStateChange(e);
                    },
                    onError: function (e) {
                        if (e.target === current() && typeof window.onPlayerError === 'function') window.onPlayerError(e);
                    }
                }
            });
            wrapPlayer();
            return true;
        } catch (e) {
            // Use the site's existing bounded recovery if iframe construction itself fails.
            if (typeof rebuildPlayerForThrottle === 'function') rebuildPlayerForThrottle();
            console.warn('Hafid mtv player recovery failed', e);
            return true;
        }
    }
    // Explicitly called only when finishing the optional frame-local DSP trial.
    window.hafidResetAfterDsp = function () {
        var old = current(), id = '', seconds = 0;
        try { id = old.getVideoData().video_id; seconds = Math.floor(old.getCurrentTime()); } catch (ignored) {}
        return rebuild(old, id, seconds);
    };
    function wrapPlayer() {
        var p = current();
        if (!p || typeof p.loadVideoById !== 'function' || p.loadVideoById.__hafidRecovery) return;
        var original = p.loadVideoById;
        function load(target, start) {
            if (!live() && failedPlayer === p && p === current()) {
                var id = typeof target === 'string' ? target : target && target.videoId;
                var seconds = typeof target === 'object' && target ? target.startSeconds : start;
                if (rebuild(p, id, seconds)) return;
            }
            return original.apply(p, arguments);
        }
        load.__hafidRecovery = true;
        load.__hafidAudio = !!original.__hafidAudio;
        p.loadVideoById = load;
    }
    function markFailed() { if (!live() && !window._rebuilding) { failedPlayer = current(); wrapPlayer(); } }
    window.hafidInstallRecovery = function () {
        if (typeof window.onPlayerError === 'function' && !window.onPlayerError.__hafidRecovery) {
            var previousError = window.onPlayerError;
            function error(e) {
                if (e && e.target && e.target !== current()) return;
                if (e && [5, 100, 101, 150].indexOf(Number(e.data)) !== -1) markFailed();
                return previousError.apply(this, arguments);
            }
            error.__hafidRecovery = true;
            window.onPlayerError = error;
        }
        if (typeof window.skipDeadVideo === 'function' && !window.skipDeadVideo.__hafidRecovery) {
            var previousSkip = window.skipDeadVideo;
            function skip() { markFailed(); return previousSkip.apply(this, arguments); }
            skip.__hafidRecovery = true;
            window.skipDeadVideo = skip;
        }
        wrapPlayer();
    };
    window.hafidInstallRecovery();
}());
