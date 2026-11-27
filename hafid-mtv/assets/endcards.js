/* Runs at document start only in the allowed YouTube frame origins. */
(function () {
  'use strict';
  if (window.__hafidEndcardsGuard) return;
  window.__hafidEndcardsGuard = true;
  var selectors = [
    '.ytp-ce-element', '.ytp-ce-video', '.ytp-ce-channel', '.ytp-ce-playlist',
    '.ytp-ce-website', '.ytp-ce-covering-overlay', '.ytp-ce-expanding-overlay',
    '.ytp-cards-teaser', '.ytp-endscreen-content', '.ytp-modern-endscreen-content',
    '.ytp-suggested-action', '.ytp-suggested-action-badge', '.ytp-suggestion-set',
    '.ytp-pause-overlay', '.ytp-pause-overlay-container', '.ytp-bezel',
    '.ytp-bezel-text-wrapper', '.ytp-large-play-button', '.ytp-chrome-top', '.ytp-chrome-bottom',
    '.ytp-mobile-controls', '.ytp-mobile-topbar', '.ytp-mobile-bottom-controls',
    '.ytp-progress-bar-container', '.ytp-suggested-action-container',
    '.ytp-autonav-endscreen-upnext-container', '.ytp-suggestion-link', '.ytp-suggestions'
  ].join(',');
  var styleId = 'hafid-player-guard';
  var styleText = selectors + '{display:none!important;visibility:hidden!important;opacity:0!important;pointer-events:none!important}';
  var pending = false;
  var targets = new MutationObserver(schedule);
  var tree = new MutationObserver(schedule);
  function hide(node) {
    node.style.setProperty('display', 'none', 'important');
    node.style.setProperty('visibility', 'hidden', 'important');
    node.style.setProperty('opacity', '0', 'important');
    node.style.setProperty('pointer-events', 'none', 'important');
  }
  function clean() {
    pending = false;
    tree.disconnect();
    targets.disconnect();
    // Frame-local CSS is independent of stylesheet downloads and remains active
    // between observer callbacks, including when YouTube resets a control's style.
    var root = document.head || document.documentElement;
    if (root) {
      var style = document.getElementById(styleId);
      if (!style) { style = document.createElement('style'); style.id = styleId; root.appendChild(style); }
      if (style.textContent !== styleText) style.textContent = styleText;
    }
    document.querySelectorAll(selectors).forEach(function (node) {
      hide(node);
      targets.observe(node, {attributes: true, attributeFilter: ['style', 'class']});
    });
    tree.observe(document, {childList: true, subtree: true, attributes: true, attributeFilter: ['class']});
  }
  function schedule() {
    if (!pending) { pending = true; setTimeout(clean, 0); }
  }
  clean();
})();
