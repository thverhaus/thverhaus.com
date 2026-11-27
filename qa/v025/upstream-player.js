// Relevant functions from https://wantmymtv.org/player.js, retrieved 2026-11-09.
function loadChannel(channel, startVideoId) {
    // Exit playlist mode when switching channels
    stopPlaylist();

    // Keep URL in sync. For a deep-linked song (?v=...), don't expose the
    // internal channel we picked — the same video lives in many channels and
    // claiming one is misleading. For normal channel switches, expose channel
    // and strip any stale ?v= so the URL reflects the real intent.
    const url = new URL(window.location);
    if (startVideoId) {
        url.searchParams.set('v', startVideoId);
        url.searchParams.delete('channel');
    } else {
        url.searchParams.set('channel', channel);
        url.searchParams.delete('v');
    }
    window.history.replaceState(null, '', url);

    currentChannel = channel;
    // Leaving a curator rotation for any other channel: fully retire the Rotation
    // sidebar + mode. No-op unless a rotation was actually on screen.
    if (channel !== '__rotation' && window.__rotationMeta) {
        const rs = document.getElementById('rotation-sidebar');
        if (rs) rs.style.display = 'none';
        const fab = document.getElementById('rotation-fab');
        if (fab) fab.style.display = 'none';
        document.body.classList.remove('rotation-mode');
        window.__rotationMeta = null;
    }
    // Show the red PLAYLIST ribbon while a set playlist (This Day / ad-hoc queue)
    // is playing, so it's obvious you're in a playlist and obvious when it ends.
    setPlaylistBadge(channel === '__artist' || channel === 'thisday' || channel === '__rotation');
    videosSinceLastCommercial = 0;
    channelAdTarget = 0;
    
    let sourcePlaylist = [];
    if (channel === 'all') {
        // Use filtered channels for Shuffle All
        const activeChannels = window.CHANNEL_CONFIG.getActiveChannelsForShuffle();
        sourcePlaylist = activeChannels.reduce((acc, channelKey) => {
            return acc.concat(channelKey !== 'commercials' ? (allPlaylists[channelKey] || []) : []);
        }, []);
    } else {
        sourcePlaylist = [...(allPlaylists[channel] || [])];
    }
    
    // SPECIAL HANDLING FOR CHANNELS
    // Channels with a featured block (CHANNEL_CONFIG.channelFeatured) get pinned openers,
    // then a featured item woven in every few videos. Everything else keeps its own rule below.
    const featuredOrder = (channel === '__artist' || channel === 'thisday' || channel === '__rotation') ? null : featuredShuffle(channel, sourcePlaylist, true);
    if (featuredOrder) {
        currentPlaylist = featuredOrder;
    } else if (channel === '__artist' || channel === 'thisday' || channel === '__rotation') {
        // Ad-hoc / date-based / curator playlists: play in the given order (not shuffled)
        currentPlaylist = sourcePlaylist;
    } else if (channel === 'liveaid' || channel === 'sixtysongs90s') {
        // LIVE AID / 60 SONGS THAT EXPLAIN THE '90S - play in the given order (the finale's rundown)
        currentPlaylist = sourcePlaylist;
        } else if (channel === 'bangladesh') {
    // CONCERT FOR BANGLADESH - PLAY SEQUENTIALLY, NO SHUFFLE
    currentPlaylist = sourcePlaylist;
    } else if (channel === 'makingthevideo') {
    // MAKING THE VIDEO - PLAY SEQUENTIALLY, NO SHUFFLE (many multi-part episodes)
    currentPlaylist = sourcePlaylist;
    } else if (channel === 'videomusic') {
        // L'ERA VIDEOMUSIC - opens with Lionel Richie "All Night Long", the first clip
        // Videomusic ever aired (2 April 1984), then shuffles the rest
        if (sourcePlaylist.length > 1) {
            currentPlaylist = [sourcePlaylist[0], ...shuffleArray(sourcePlaylist.slice(1))];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'muchmusic') {
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0];
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1));
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'mtvuk') {
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0];
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1));
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
        } else if (channel === 'blackcrowes') {
    // BLACK CROWES - FIRST VIDEO (CHRIS ROBINSON RANT!) PLAYS FIRST, THEN SHUFFLE
    if (sourcePlaylist.length > 1) {
        const firstVideo = sourcePlaylist[0]; // Chris Robinson's MTV rant!
        const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
        currentPlaylist = [firstVideo, ...restOfVideos];
    } else {
        currentPlaylist = sourcePlaylist;
    }
    } else if (channel === 'grateful') {
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0];
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1));
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'flexlist') {
        currentPlaylist = sourcePlaylist;
    } else if (channel === 'beatles') {
        // THE BEATLES - SHUFFLE RANDOMLY
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'animated') {
        // ANIMATED - SHUFFLE RANDOMLY
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'markgoodman') {
        // MARK GOODMAN - FIRST VIDEO PLAYS FIRST (his intro!), THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // Always start with his signature intro!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'spikejonze') {
        // SPIKE JONZE - FIRST VIDEO (WEAPON OF CHOICE!) PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // Weapon of Choice with Walken!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'romancoppola') {
        // ROMAN COPPOLA - FIRST VIDEO (THE STROKES - SOMEDAY!) PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // Someday!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'michelgondry') {
        // MICHEL GONDRY - FIRST VIDEO PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // His signature video!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'floriasigismondi') {
        // FLORIA SIGISMONDI - FIRST VIDEO (THE BEAUTIFUL PEOPLE!) PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // The Beautiful People!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'chriscunningham') {
        // CHRIS CUNNINGHAM - FIRST VIDEO (WINDOWLICKER OR COME TO DADDY!) PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // His signature nightmarish video!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
        } else if (channel === 'johnhardin') {
        // JOHN HARDIN - FIRST VIDEO (UMBRELLA!) PLAYS FIRST, THEN SHUFFLE
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0]; // Umbrella feat. Jay-Z!
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1)); // Shuffle the rest
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'subpop') {
        // SUB POP RECORDS - SHUFFLE RANDOMLY (pure Seattle indie chaos!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'metalblade') {
        // METAL BLADE RECORDS - SHUFFLE RANDOMLY (heavy metal forever!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'roadrunner') {
        // ROADRUNNER RECORDS - SHUFFLE RANDOMLY (for metalmax!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'earache') {
        // EARACHE RECORDS - SHUFFLE RANDOMLY (grindcore chaos!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'empire') {
        // EMPIRE RECORDS - SHUFFLE RANDOMLY (damn the man!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === '4ad') {
        // 4AD - SHUFFLE RANDOMLY (ethereal dream-pop perfection!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'mergerecords') {
        // MERGE RECORDS - SHUFFLE RANDOMLY (North Carolina indie royalty!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'pearljam') {
        // PEARL JAM - SHUFFLE RANDOMLY (Seattle grunge legends!)
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === '1stday') {
        currentPlaylist = sourcePlaylist;
    } else if (channel === 'trl') {
        if (sourcePlaylist.length > 1) {
            const firstVideo = sourcePlaylist[0];
            const restOfVideos = shuffleArray(sourcePlaylist.slice(1));
            currentPlaylist = [firstVideo, ...restOfVideos];
        } else {
            currentPlaylist = sourcePlaylist;
        }
    } else if (channel === 'mtv2') {
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'popupvideo') {
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'springbreak') {
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'sonidolatino') {
        currentPlaylist = featuredShuffle(channel, sourcePlaylist, true) || shuffleArray(sourcePlaylist);
    } else if (channel === 'amp') {
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'fuse') {
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'country') {
        // COUNTRY - SHUFFLE RANDOMLY
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'colors') {
        // COLORS - SHUFFLE RANDOMLY
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else if (channel === 'jams') {
        // MTV JAMS - SHUFFLE RANDOMLY
        currentPlaylist = shuffleArray(sourcePlaylist);
    } else {
        currentPlaylist = shuffleArray(sourcePlaylist);
    }

    // If a specific video was requested (deep-link), make sure it plays first.
    let startIdx = 0;
    if (startVideoId && channel === '__rotation' && currentPlaylist.indexOf(startVideoId) >= 0) {
        // curator order is the point: resume at that track instead of moving it to the front
        startIdx = currentPlaylist.indexOf(startVideoId);
    } else if (startVideoId) {
        const idx = currentPlaylist.indexOf(startVideoId);
        if (idx > 0) {
            const [target] = currentPlaylist.splice(idx, 1);
            currentPlaylist.unshift(target);
        } else if (idx === -1) {
            // Not in this channel's playlist — prepend so it still plays
            currentPlaylist.unshift(startVideoId);
        }
    }

    currentVideoIndex = startIdx;

    if (player) {
        player.loadVideoById(currentPlaylist[startIdx]);
        updateNowPlaying();
    } else {
        player = new YT.Player('player', {
            height: '100%',
            width: '100%',
            videoId: currentPlaylist[startIdx],
            playerVars: {
                autoplay: 1,
                cc_load_policy: 0, // no subtitles on MTV Rewind (see killCaptions)
                controls: window.REWIND_TV ? 0 : 1, // TV app: remote-only, no YouTube chrome
                modestbranding: 1,
                rel: 0,
                iv_load_policy: 3,
                fs: window.REWIND_TV ? 0 : 1,
                playsinline: 1
            },
            events: {
                onReady: onPlayerReady,
                onStateChange: onPlayerStateChange,
                onError: function(e) { window.onPlayerError ? window.onPlayerError(e) : onPlayerError(e); }
            }
        });
    }
}

function onPlayerReady(){}

function featuredShuffle(channel, src, includePinned) {
    const cfg = window.CHANNEL_CONFIG && window.CHANNEL_CONFIG.channelFeatured;
    const f = cfg && cfg[channel];
    if (!f || !f.count) return null;
    const p = f.pinned || 0, every = Math.max(2, f.every || 4);
    const block = src.slice(p, p + f.count);
    const rest = shuffleArray(src.slice(p + f.count));
    const out = includePinned ? src.slice(0, p) : [];
    let feat = shuffleArray(block), i = 0, j = 0;
    while (j < rest.length) {
        for (let k = 0; k < every - 1 && j < rest.length; k++) out.push(rest[j++]);
        if (i >= feat.length) { feat = shuffleArray(block); i = 0; }
        if (feat.length) out.push(feat[i++]);
    }
    return out;
}
function channelAdGap(){}

function shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
}

function openWelcomeModal(){}
