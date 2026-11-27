/* Persist unplayed IDs rather than reshuffling the full catalogue on restart.
   Storage is local to this box. Explicit user selections may repeat a song. */
(function () {
    'use strict';
    if (window.hafidShuffleBag) return;
    window.hafidShuffleBag = function (storageKey) {
        var state = {remaining: [], seen: [], last: ''}, catalogue = [];
        function unique(ids) {
            var seen = Object.create(null);
            return ids.filter(function (id) {
                if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id) || seen[id]) return false;
                seen[id] = true; return true;
            });
        }
        function shuffle(ids) {
            var out = ids.slice();
            for (var i = out.length - 1; i > 0; i--) {
                var j = Math.floor(Math.random() * (i + 1)), tmp = out[i]; out[i] = out[j]; out[j] = tmp;
            }
            return out;
        }
        function save() { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (ignored) {} }
        try {
            var saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
            if (saved && Array.isArray(saved.remaining) && Array.isArray(saved.seen) && saved.remaining.length <= 20000 && saved.seen.length <= 20000)
                state = {remaining: unique(saved.remaining), seen: unique(saved.seen), last: typeof saved.last === 'string' ? saved.last : ''};
        } catch (ignored) {}
        return {
            catalogue: function (ids) {
                catalogue = unique(ids);
                var allowed = Object.create(null), known = Object.create(null);
                catalogue.forEach(function (id) { allowed[id] = true; });
                state.seen = state.seen.filter(function (id) { return allowed[id]; });
                state.seen.forEach(function (id) { known[id] = true; });
                state.remaining = state.remaining.filter(function (id) { return allowed[id] && !known[id]; });
                state.remaining.forEach(function (id) { known[id] = true; });
                // Random insertion preserves the order of retained unplayed IDs.
                catalogue.forEach(function (id) {
                    if (!known[id]) { state.remaining.splice(Math.floor(Math.random() * (state.remaining.length + 1)), 0, id); known[id] = true; }
                });
                save();
            },
            queue: function (refill) {
                if (!state.remaining.length && refill && catalogue.length) {
                    state.seen = []; state.remaining = shuffle(catalogue);
                    if (state.remaining.length > 1 && state.remaining[0] === state.last) {
                        var j = 1 + Math.floor(Math.random() * (state.remaining.length - 1));
                        state.remaining[0] = state.remaining[j]; state.remaining[j] = state.last;
                    }
                    save();
                }
                return state.remaining.slice();
            },
            consume: function (id) {
                if (catalogue.indexOf(id) < 0 || (state.last === id && state.remaining.indexOf(id) < 0 && state.seen.indexOf(id) >= 0)) return;
                state.remaining = state.remaining.filter(function (value) { return value !== id; });
                if (state.seen.indexOf(id) < 0) state.seen.push(id);
                state.last = id; save();
            }
        };
    };
}());
