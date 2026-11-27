// App-owned catalogue, independent of wantmymtv's channel database.
(function () {
    'use strict';
    if (window.hafidStartChristmas) { window.hafidInstallChristmas(); return; }
    var key = '__hafid_christmas';
    var bag = window.hafidShuffleBag('hafidChristmasShuffleV1');
    var catalogue = window.HAFID_CHRISTMAS_CATALOG || [];
    var ids = catalogue.map(function (v) { return v.id; });
    bag.catalogue(ids);
    window.hafidChristmasTick = function () {
        if (typeof currentChannel !== 'undefined' && currentChannel === key && typeof player !== 'undefined' && player && player.getVideoData) {
            try { bag.consume(player.getVideoData().video_id); } catch (ignored) {}
        }
    };
    window.hafidInstallChristmas = function () {
        if (typeof databaseLoaded === 'undefined' || !databaseLoaded ||
            typeof allPlaylists === 'undefined' || typeof channelInfo === 'undefined') return false;
        allPlaylists[key] = ids.slice();
        channelInfo[key] = {name: 'Jólin — Hafid mtv', icon: '🎅'};
        if (!window.__hafidChristmasAdGuard) {
            // The site's nostalgic TV commercial pool is foreign music/programming.
            // Keep this app-owned channel entirely within its Jólin — Hafid mtv catalogue.
            var original = playRandomCommercial;
            playRandomCommercial = function () {
                if (currentChannel === key) {
                    videosSinceLastCommercial = 0;
                    return playNextVideo();
                }
                return original.apply(this, arguments);
            };
            window.__hafidChristmasAdGuard = true;
        }
        return true;
    };
    window.hafidChristmasItems = function () {
        return [{label: 'Spila allt í bland', cmd: 'window.hafidStartChristmas();'}].concat(
            catalogue.map(function (v) {
                return {label: v.label || (v.artist + ' — ' + v.song),
                    cmd: 'window.hafidStartChristmas(' + JSON.stringify(v.id) + ');'};
            })
        );
    };
    function playNext() {
        if (!currentPlaylist.length) return;
        currentVideoIndex++;
        if (currentVideoIndex >= currentPlaylist.length) { currentPlaylist = bag.queue(true); currentVideoIndex = 0; }
        var id = currentPlaylist[currentVideoIndex];
        if (!id) return;
        bag.consume(id); player.loadVideoById(id);
        if (typeof updateNowPlaying === 'function') updateNowPlaying();
    }
    var previousNext = playNextVideo;
    playNextVideo = function () {
        if (currentChannel === key) return playNext();
        return previousNext.apply(this, arguments);
    };
    window.hafidUpdateChristmas = function (next) {
        if (!Array.isArray(next) || !next.length || next.some(function (v) {
            return !v || !/^[A-Za-z0-9_-]{11}$/.test(v.id);
        })) return false;
        var playing = null;
        if (typeof currentChannel !== 'undefined' && currentChannel === key &&
            typeof currentPlaylist !== 'undefined' && currentPlaylist.length) {
            playing = currentPlaylist[currentVideoIndex];
        }
        if (playing) bag.consume(playing);
        catalogue = next;
        ids = catalogue.map(function (v) { return v.id; });
        bag.catalogue(ids);
        window.HAFID_CHRISTMAS_CATALOG = catalogue;
        window.hafidInstallChristmas();
        if (playing) {
            // Finish the current song; apply playlist edits to the remaining queue.
            var remaining = bag.queue(false).filter(function (id) { return id !== playing; });
            currentPlaylist = [playing].concat(remaining);
            currentVideoIndex = 0;
        }
        return true;
    };
    window.hafidStartChristmas = function (id) {
        if (!window.hafidInstallChristmas() || !ids.length ||
            typeof player === 'undefined' || !player || !player.loadVideoById) return [];
        if (id && ids.indexOf(id) < 0) return [];
        isPlayingCommercial = false;
        videoBeforeCommercial = null;
        var queue = bag.queue(true);
        if (id) queue = [id].concat(queue.filter(function (value) { return value !== id; }));
        if (!queue.length) return [];
        // Upstream may build its own shuffle, but the explicit first ID prevents
        // playing a stray opener before installing our retained queue.
        loadChannel(key, queue[0]);
        currentPlaylist = queue; currentVideoIndex = 0;
        bag.consume(queue[0]);
        if (typeof updateNowPlaying === 'function') updateNowPlaying();
        return window.hafidChristmasItems();
    };
    window.hafidInstallChristmas();
}());
