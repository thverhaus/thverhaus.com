/* Keep the actual YouTube player and its loading indicator visible.
   Hide surrounding site overlays, even when inserted after playback starts. */
(function () {
  if (window.__tvCleanObserver) window.__tvCleanObserver.disconnect();
  try {
    localStorage.setItem('mtvRewindWelcomeSeen', '1');
    localStorage.setItem('mtvSurveySeen', '1');
    localStorage.setItem('mtv50kCelebrationSeen', 'true');
    localStorage.setItem('mtv100kCelebrationSeen', 'true');
    localStorage.setItem('mtvBubbleSoundMuted', 'true');
  } catch (e) {}
  var pending = false;
  var options = {subtree: true, childList: true, attributes: true,
                 attributeFilter: ['style', 'class', 'id']};
  function hide(element) {
    if (!element || /^(SCRIPT|STYLE|LINK)$/.test(element.tagName)) return;
    element.style.setProperty('display', 'none', 'important');
    element.style.setProperty('visibility', 'hidden', 'important');
    element.style.setProperty('pointer-events', 'none', 'important');
  }
  function clean() {
    pending = false;
    observer.disconnect();
    var player = document.getElementById('player');
    if (player) {
      var node = player;
      while (node && node.parentElement) {
        var parent = node.parentElement;
        Array.prototype.forEach.call(parent.children, function (sibling) {
          if (sibling !== node && sibling.id !== 'loading') hide(sibling);
        });
        if (parent === document.body) break;
        node = parent;
      }
    }
    document.querySelectorAll('#surveyPill,.sv-pill,#surveyOverlay,.sv-overlay,.sv-modal,#popup-bubble-container,.popup-bubble,.guilt-message,.guilt-message-bottom,.floating-coffee-btn,.mobile-welcome-coffee-btn,.celebration-banner,#celebration-100k-banner,#welcomeModal,#mobileWelcomeModal,.sv-overlay').forEach(hide);
    observer.observe(document.documentElement, options);
  }
  var observer = new MutationObserver(function () {
    if (!pending) { pending = true; setTimeout(clean, 50); }
  });
  window.__tvCleanObserver = observer;
  clean();
})();
