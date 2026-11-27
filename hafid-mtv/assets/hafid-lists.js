// Listar frá thverhaus.com (stjórnað á thverhaus.com/mtv/stjorn/). Sama stokk-regla og Íslenskt:
// hvert box man óspiluð lög hvers lista milli ræsinga og uppfærslna.
(function () {
    'use strict';
    if (window.hafidUpdateLists) { window.hafidInstallLists(); return; }
    var PREFIX = '__hafid_l_', VID = /^[A-Za-z0-9_-]{11}$/;
    var data = {lists: [], liveUpstream: [], hideOwn: []}, bags = Object.create(null), byKey = Object.create(null);
    var adsEnabled = false, sinceAd = 0, adGap = 4, inAd = false;

    function clean(input) {
        if (!input || input.format !== 1 || !Array.isArray(input.lists)) return null;
        var lists = input.lists.filter(function (l) {
            return l && typeof l.id === 'string' && /^[a-z0-9-]{1,60}$/.test(l.id) && typeof l.name === 'string' && Array.isArray(l.ids);
        }).map(function (l) {
            return {id: l.id, name: l.name.slice(0, 60), icon: typeof l.icon === 'string' ? l.icon.slice(0, 8) : '🎵',
                ids: l.ids.filter(function (v) { return typeof v === 'string' && VID.test(v); })};
        }).filter(function (l) { return l.ids.length; });
        return {lists: lists, liveUpstream: Array.isArray(input.liveUpstream) ? input.liveUpstream.filter(function (k) { return typeof k === 'string'; }) : [],
            hideOwn: Array.isArray(input.hideOwn) ? input.hideOwn : []};
    }
    function own(key) { return typeof key === 'string' && key.indexOf(PREFIX) === 0 && !!byKey[key]; }
    function playingOwn() { return typeof currentChannel !== 'undefined' && own(currentChannel); }

    function apply(next) {
        data = next; byKey = Object.create(null);
        data.lists.forEach(function (l) {
            var key = PREFIX + l.id; byKey[key] = l;
            if (!bags[key]) bags[key] = window.hafidShuffleBag('hafidListV1_' + l.id);
            bags[key].catalogue(l.ids);
        });
    }

    window.hafidInstallLists = function () {
        if (typeof databaseLoaded === 'undefined' || !databaseLoaded ||
            typeof allPlaylists === 'undefined' || typeof channelInfo === 'undefined') return false;
        Object.keys(allPlaylists).forEach(function (k) { if (k.indexOf(PREFIX) === 0 && !byKey[k]) delete allPlaylists[k]; });
        Object.keys(byKey).forEach(function (key) {
            allPlaylists[key] = byKey[key].ids.slice();
            channelInfo[key] = {name: byKey[key].name, icon: byKey[key].icon};
        });
        if (!window.__hafidAdsGuard) {
            // Auglýsingar á milli laga: slökkt nema kveikt sé á þeim í appinu.
            var original = playRandomCommercial;
            playRandomCommercial = function () {
                if (!adsEnabled) { videosSinceLastCommercial = 0; return playNextVideo(); }
                return original.apply(this, arguments);
            };
            window.__hafidAdsGuard = true;
        }
        return true;
    };

    window.hafidSetAds = function (on) { adsEnabled = !!on; sinceAd = 0; };

    window.hafidListsTick = function () {
        if (!playingOwn() || inAd || typeof player === 'undefined' || !player || !player.getVideoData) return;
        try { bags[currentChannel].consume(player.getVideoData().video_id); } catch (ignored) {}
    };

    function playNext() {
        var key = currentChannel, bag = bags[key];
        if (!bag) return;
        if (inAd) inAd = false;
        else if (adsEnabled && allPlaylists.commercials && allPlaylists.commercials.length && ++sinceAd >= adGap) {
            sinceAd = 0; adGap = 3 + Math.floor(Math.random() * 3); inAd = true;
            var pool = allPlaylists.commercials;
            player.loadVideoById(pool[Math.floor(Math.random() * pool.length)]);
            return;
        }
        currentVideoIndex++;
        if (!currentPlaylist.length || currentVideoIndex >= currentPlaylist.length) { currentPlaylist = bag.queue(true); currentVideoIndex = 0; }
        var id = currentPlaylist[currentVideoIndex];
        if (!id) return;
        bag.consume(id); player.loadVideoById(id);
        if (typeof updateNowPlaying === 'function') updateNowPlaying();
    }
    var previousNext = playNextVideo;
    playNextVideo = function () {
        if (playingOwn()) return playNext();
        return previousNext.apply(this, arguments);
    };

    window.hafidStartList = function (id, videoId) {
        var key = PREFIX + id, bag = bags[key];
        if (!window.hafidInstallLists() || !bag || typeof player === 'undefined' || !player || !player.loadVideoById) return [];
        isPlayingCommercial = false; videoBeforeCommercial = null; inAd = false; sinceAd = 0;
        var queue = bag.queue(true);
        if (videoId) queue = [videoId].concat(queue.filter(function (v) { return v !== videoId; }));
        if (!queue.length) return [];
        loadChannel(key, queue[0]);
        currentPlaylist = queue; currentVideoIndex = 0;
        bag.consume(queue[0]);
        if (typeof updateNowPlaying === 'function') updateNowPlaying();
        return [];
    };

    // Valmyndin „Rásir / playlistar“: föstu listarnir þrír, svo listarnir frá thverhaus, svo lifandi stöðvar frá wantmymtv.
    window.hafidChannelMenu = function () {
        if (typeof databaseLoaded === 'undefined' || !databaseLoaded) return [];
        window.hafidInstallLists();
        var hide = data.hideOwn, out = [];
        if (hide.indexOf('afterdark') < 0) out.push({label: '🌙 Hafið after Dark', cmd: 'hafid-native:afterDark'});
        if (hide.indexOf('iceland') < 0) out.push({label: '🇮🇸 Íslenskt — Hafid mtv', cmd: 'window.hafidStartIceland();'});
        if (hide.indexOf('christmas') < 0) out.push({label: '🎅 Jólin — Hafid mtv', cmd: 'window.hafidStartChristmas();'});
        data.lists.forEach(function (l) { out.push({label: l.icon + ' ' + l.name, cmd: 'window.hafidStartList(' + JSON.stringify(l.id) + ');'}); });
        data.liveUpstream.forEach(function (k) {
            if (allPlaylists[k] && allPlaylists[k].length) out.push({label: (channelInfo[k] && channelInfo[k].name) || k, cmd: 'loadChannel(' + JSON.stringify(k) + ');'});
        });
        return out;
    };

    window.hafidUpdateLists = function (input) {
        var next = clean(input);
        if (!next) return false;
        var playing = null;
        if (playingOwn() && typeof currentPlaylist !== 'undefined' && currentPlaylist.length) playing = currentPlaylist[currentVideoIndex];
        var key = playingOwn() ? currentChannel : null;
        apply(next);
        window.hafidInstallLists();
        if (key && bags[key] && playing) {
            // Klára lagið sem er í gangi; breytingar gilda um restina.
            bags[key].consume(playing);
            currentPlaylist = [playing].concat(bags[key].queue(false).filter(function (v) { return v !== playing; }));
            currentVideoIndex = 0;
        } else if (key && !bags[key]) {
            // Listanum var eytt eða hann falinn á meðan hann var í spilun: halda áfram á lagi sem er í gangi.
        }
        return true;
    };

    var initial = clean(window.HAFID_LISTS);
    if (initial) apply(initial);
    window.hafidInstallLists();
}());
