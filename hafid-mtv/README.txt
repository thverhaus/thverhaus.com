Hafid mtv 0.10 — personal Android TV wrapper for wantmymtv.org.
Package is.hafid.mtv; same signing key as versions 0.1–0.3, supports in-place updates.
Android 6+; no native libraries, ARM32/ARM64 supported. Oldest Mi TV Box installation issue remains unconfirmed pending Android version/error details.

0.4 (17 October 2026):
- App renamed Hafid mtv; dark teal backgrounds, pale teal text, teal focused buttons with mint borders.
- Native top-left Hafið TV logo layer stays visible independently of the web page, in preview and fullscreen.
- Intercept ONLY https://wantmymtv.org/player.js to set controls=0 and fs=0 before YouTube player creation; keeps the current upstream page and playback logic. Safe fallback to normal upstream loading if retrieval fails.
- Touches do not focus the embedded player and leave its controls stuck on screen. Remote navigation, skip and play/pause remain native.
- Explicit surveyPill/.sv-pill guard removes the Win $50 button and re-hides dynamic support overlays.
- Upstream end-of-video transition and age-restriction skipping preserved. YouTube title/channel info and end-screen recommendations can still appear; no promise to remove all YouTube-owned UI.

Remote: arrows navigate menus, OK selects. In fullscreen, left/right skip songs, OK toggles play/pause, up/down or Back returns to menus. Back from menus exits.

Validation: compiled against Android 34; APK signatures verified and certificate matches 0.3. Actual upstream JavaScript patched and syntax-checked. Overlay test covers an existing and dynamically re-shown survey pill. Playback/UI still require device verification; no Android TV emulator was available.

Logo asset generated from the supplied Hafið poster with imagegen, preserving the cursive logo, stars and Just a bar line; pale mint teal with dark outline/drop shadow on transparent background. Prompt requested a crisp 1990s television corner logo without the poster text/background.

Build with build.sh. Needs Java 17, ECJ 3.33, Android platform 34, build tools 34, zip.
ECJ: https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.33.0/ecj-3.33.0.jar
Platform: https://dl.google.com/android/repository/platform-34-ext7_r03.zip
Tools: https://dl.google.com/android/repository/build-tools_r34-linux.zip
Signing key alias mtv; password (geymt utan repo-sins) (personal build key).

0.5 (18 October 2026):
- Targets the player-owned overlay layer directly by appending player-clean.css to YouTube player/embedded-player stylesheets. No change to media responses, player HTML, playback events, timing, age-restriction handling or error messages.
- Adds selectors for the pause bezel, title/chrome, progress controls and the suggested-action badge (More videos).
- Removes mobile token from WebView UA and blocks hover/touch delivery to the frame; native remote controls remain active.
- Stylesheet fetch preserves original User-Agent/Referer/Accept-Language, validates HTTPS/host/path/MIME, and falls back to the original resource on error. YouTube CSS updates may require selector updates.
Validation: CSS cascade tested against YouTube's current www-player.css with forced-visible controls: pause, title, More videos and progress become display:none; video surface, spinner and error panel remain display:block. Android APK compiled and signatures verified. No on-device verification or rendered browser verification is claimed.

0.6: Dedicated end-card guard registered before navigation with AndroidX WebViewCompat.addDocumentStartJavaScript for the four exact HTTPS YouTube/YouTube-nocookie origins. Runs inside the embedded frame. An observer hides creator end cards, channel subscribe circles and related overlays with inline !important styles, and reapplies them if YouTube changes the style. No video cropping, audio changes or early skips. If the installed System WebView does not support DOCUMENT_START_SCRIPT, it retains the existing CSS fallback.
Validation: guard tested before a body exists, late end-card creation, changes to inline display:block!important, and preservation of unrelated video objects. Android compilation and APK signature verification passed. Runtime support and playback must still be confirmed on the user's Mi TV Box.
Vendored Apache-2.0 dependencies: AndroidX WebKit 1.12.1, annotation-jvm 1.8.1, and a closed transitive subset of Core 1.1.0 (Pair and ObjectsCompat only). Both core classes are unchanged; no unrelated activity/lifecycle classes included. Dependencies obtained from Google's Android Maven repository; upstream notices included.

0.7 (18 October 2026):
- New native Íslenskt toolbar button starts the app-owned Icelandic channel immediately in shuffle mode. Its paginated grid includes Play all plus direct song selection.
- 117 individually selected music-video links from Icelandic artists, including older and newer releases and songs sung in Icelandic or English. Catalogue is packaged locally in assets/icelandic-catalog.json and is independent of the site's published database.
- Each ID/title/uploader/source was matched to current public YouTube search metadata; oEmbed metadata added where retrieval succeeded. Topic/audio-only results, whole concerts and unrelated artists were excluded during selection. This is metadata curation, not a viewing review of every video or proof every embed works on every device. The upstream player retains its unavailable/age-restricted-video skip logic.
- Artist/song fields and nullable releaseYear/genres support future classification. Unknown release years are null, not guessed from upload dates. Search collection code is in research/collect.py and collect_more.py in the source archive; selected.tsv records the curated choices.
- Registers __hafid_iceland only when the upstream database is ready, uses the existing loadChannel/next/previous/ended paths and reshuffles this channel on exhaustion. A channel-specific guard keeps the site's foreign retro-commercial video pool out of this Icelandic-only channel. The original commercial function remains in use for all other channels.
- Existing teal theme, corner logo, remote controls and 0.6 end-card/overlay guards preserved.
Validation: Node VM integration tests execute the current upstream loadChannel, nextVideo, previousVideo and playNextVideo functions with the extension; check deferred database readiness, random start, direct selection, repeated next/previous, looping past 30 transitions, isolation from foreign commercials, return to original commercial logic and idempotent re-registration. APK compiled against API 34; signature verified with the existing signing certificate. Playback and layout still require testing on the Mi TV Box; no device verification claimed.

0.8 (18 October 2026):
Fixes a 0.7 startup race: the added Icelandic menu entry made the native menu nonempty before the upstream database finished loading, so its empty-menu retry condition never refreshed the other channels. The exact channel expression now returns an empty array until databaseLoaded, allowing the existing poll to populate every original channel plus Icelandic. Regression test executes the exact Java-embedded expression before and after database readiness.
Page styling, survey cleanup and Icelandic helpers now initialize idempotently from onPageCommitVisible and the existing poll, instead of waiting solely for onPageFinished (which can be delayed by third-party resources). Set REWIND_TV at document start on the exact wantmymtv HTTPS origin when supported, before player creation, even if the player.js interception falls back. Frame guard installs and repairs its own stylesheet inside the YouTube frame and expands pause/mobile-control selectors, independently of player CSS downloads. Unsupported WebViews retain the CSS-interception fallback; rendering still needs device confirmation.
Validation: exact Java-bootstrap expression tested with no head yet, head available before database load, repeat poll without duplicate observers, late database registration; exact native channel/year/saved expressions; upstream playback integration; frame guard late creation, forced-visible pause, repaired stylesheet and preserved video; Android build and existing signing certificate verification.

0.9 (19 October 2026):
- Replaces the 117-item starter catalogue with exactly the 1,878 IDs recorded for the user's jullifus playlist https://www.youtube.com/playlist?list=PLAFQxTkgK0Pg . Titles and artist credits come from the matching saved research catalogue. User authorized inclusion of unreviewed recordings in the other conversation; no additional quality approval or playback review is claimed.
- Read-only background refresh at app startup reads that public/unlisted YouTube playlist, follows its primary video-list continuation pages, and commits only after successful complete pagination. Supports current lockupViewModel and legacy playlistVideoRenderer layouts. Ignores the separate recommended-playlists continuation, checks repeated tokens and page/size limits, and preserves the bundled or last complete cached list on any failure, empty result or unfamiliar response. No account sign-in, credentials, cookies or media download required. YouTube's public page format can change and then the saved fallback remains in use.
- Latest complete catalogue is cached in app-private preferences. Changes apply to the Icelandic menu and upcoming queue without restarting the current song. Sync does not replace or interrupt any other channel. The native toolbar/menu readiness fix and existing 0.8 playback overlay guards remain in place. The reported intermittent stuck pause icon remains an open device issue; no claim it is fixed by this playlist update.
- Tests cover exact ID-set inclusion, actual modern YouTube page parsing, legacy rows, Unicode labels, primary-list continuation instead of recommended-list continuation, refusal of malformed/empty pagination, playlist edits without restarting current playback, retaining the current song until it finishes, and isolation from other channels. Existing channel startup, bootstrap and frame-guard regressions also pass. Android compilation and signing verification performed; no on-device verification.

Live sync verification: the actual Java synchronizer fetched all continuation pages from the public YouTube playlist and returned exactly 1,878 unique IDs, equal to the saved playlist record. This validates retrieval from the test environment, not video playback on Android TV.

0.10 (19 October 2026):
User identified the stuck pause/title/More-videos overlay occurring after an age-restriction screen auto-skips into the next video. Adds player-recovery.js to the patched upstream script and to the idempotent native bootstrap fallback. It wraps the upstream onPlayerError and skipDeadVideo callbacks and the current player's loadVideoById method. After an unplayable-video error or watchdog skip, the NEXT load creates a fresh YT.Player iframe with controls=0/fs=0 instead of reusing the failed embed. Restricted content remains skipped by the site's normal logic; no authentication or restriction bypass.
Ordinary next/previous changes do not rebuild the iframe. The upstream choice of next song, dead-video memory, 2.5-second delay and five-consecutive-failure cap remain authoritative. Recreated player events check target identity so late errors from retired players do not trigger another skip. Native fullscreen/logo/menu stay attached to the same WebView. Volume and mute state preserved. Live mode is excluded. A failed iframe construction delegates to the existing upstream recovery; missing mount falls back to the original load.
Validation: actual current upstream onPlayerError/skipDeadVideo code tested in Node VM with the recovery guard. Covers error150 -> delayed skip -> one fresh player on the selected next ID; a watchdog-only skip; normal loads and live mode; no duplicate wrapping or double-skip; volume/mute and readiness/state callbacks; stale-player errors; five-failure cap; missing-mount fallback. Patched full player.js syntax checked. Existing exact native bootstrap, channels/years/saved menus, frame guard, playlist editing and looping regression tests pass. APK compiled and signed with the existing certificate. This is targeted recovery for the reported transition, not confirmation the visual symptom is resolved on the user's hardware.

0.11 (19 October 2026): experimental audio comparison
- Native Jafna hljóð button opens an ON/OFF dialog and six preselected Icelandic test recordings. OFF on every app start. Applies only to this app's player, not system-wide TV audio. Normal channels retain their current playback/playlist and original volume when disabled.
- Reads public YouTube watch-page audioConfig metadata asynchronously in Java; no media download, audio capture, microphone or new permissions. Cache lasts seven days; network/unsupported responses retain the conservative reference. This depends on YouTube's public page format and may need maintenance.
- Experimental quiet-track compensation: reserve player volume at 25%, then add at most 12 dB for negative loudnessDb recordings. Leaves positive loudnessDb at the reference to retain YouTube's existing loud-track normalization instead of applying the same attenuation twice. Only accepts non-stateful, per-format normalization metadata with a -14 LKFS target. Player volume is capped at 100%. No compressor, intra-song AGC, hardware gain or guarantee that watch-page and embedded playback normalization are identical. That assumption is why this is an explicitly opt-in device experiment.
- Smooth gain ramps; reset to reference before each new video so a preceding quiet track's raised level cannot carry into a louder intro. Leaving normal-channel normalization restores prior player volume gradually. The test channel deliberately uses the SAME lower reference while OFF and ON, allowing a fair within-channel comparison. Test clips: GDRN / Hvað með það?, KALEO / Way Down We Go, Halli og Laddi / Tafist í Texas, Nýdönsk / Fullkomið farartæki, Emilíana Torrini / Me and Armini, Laufey / Bewitched. All six public metadata responses verified playable, embeddable, per-format/non-stateful with target -14 during preparation; this is not verification of playback on the user's box.
- Ordinary channels, years, saved list, 1,878-item Icelandic catalogue and public playlist refresh remain. Christmas-song review is deferred. Existing error-150 recovery and overlay cleanup retained; shared wrapper markers prevent repeated wrapper nesting after recovery.
Validation: JVM metadata parser against real public watch HTML and invalid/unsupported cases; actual Java public HTTP metadata fetch; Node VM OFF isolation, gain bound, loud/unknown fallback, stale responses, ramp termination/restoration, shared-reference test, channel isolation; actual upstream loadChannel/nextVideo/commercial paths; combined actual upstream error150 recovery and enabled audio; exact native bootstrap/menu expressions, existing iframe cleanup and playlist-edit regressions; Android API34/min23 build and existing signing certificate. No emulator or Mi TV Box playback/hearing test performed.
Usage: install over existing Hafid mtv; select Jafna hljóð > Prófunarlög. While a low recording plays, compare ON and OFF, then skip to the next higher recording and repeat. Allow a few seconds for each change. For ordinary channels, enabling reserves headroom and lowers the overall reference; set the listening level only after enabling. This experiment reduces between-recording differences; it does not measure room sound pressure or handle within-song peaks.

0.12 (19 October 2026):
- Audio leveling is now ON on every app startup, as requested after the user's listening comparison. Native button immediately shows Jöfnun: kveikt. It remains possible to disable for comparison or troubleshooting.
- OFF state is explicitly Jöfnun: SLÖKKT in white on a dark red background. Focus and pressed states remain bright red with a white border, preventing the remote-control focus treatment from obscuring the warning. Re-enabling restores teal colors. Button has matching accessible state text.
- One universal APK, minSdk23 (Android6+) including the pictured MIBOX4 Android9/API28; no native CPU architecture dependencies or required touchscreen. Existing guarded AndroidX WebView feature checks and CSS fallback retained. Explicit RSA JAR/v1 and v2 signatures avoid relying on v3 verification for older installers; unchanged signing identity allows normal update over prior versions. This does not establish the cause of the user's earlier App not installed message. Android9 is within the existing declared API range; an on-box installation test is still needed, and the installed WebView must support the upstream site.
- Build signs to a staging path and verifies before replacing the release filename, avoiding publication of an incomplete signing output.
Validation: exact Java button-state method executed with drawable/button test doubles (idle/focused/pressed red when OFF, teal restored ON); checked native initial state and toggle wiring. Existing audio, actual upstream error150 recovery, test playback, bootstrap, and channel-menu regressions passed. Final APK archive CRCs intact, version12/min23 confirmed, no native libraries; apksigner verification at API23, API28, and API34 succeeded with original SHA256 signing certificate. No physical MIBOX4 test claimed.

0.13 (20 October 2026): Christmas playlist
- Adds native Jólin toolbar button with a bundled red-and-white Santa-hat vector drawable (not dependent on an emoji font), plus a Christmas entry in the channel list.
- Bundles all 190 unique video IDs retrieved from the user's jullifus Christmas playlist, Hafið MTV – Jólin: https://www.youtube.com/playlist?list=PLf-6PUCuVGe4 . Read-only startup refresh uses the same complete-pagination parser as the Icelandic playlist and stores its own last-successful cache. User playlist edits apply without restarting the currently playing video. On failed/empty/unrecognized responses, retained/bundled Christmas catalogue remains available.
- Generalizes PlaylistSync.fetch(String playlistId), preserving fetch() as the original Icelandic playlist. Christmas has its own channel, catalogue, cache, menu and update function; it does not replace the Icelandic or site playlists. Play all shuffles, individual recordings are selectable, and next/previous use existing player paths. Christmas playback excludes the site's unrelated retro-commercial pool.
- Existing default-on audio leveling, red OFF indicator, logo, player-error recovery and minimum Android6/API23 with v1/v2 signatures retained. No claim that the older MIBOX4's separately reported buffering/stutter has been fixed in this playlist update.
Validation: actual Java HTTP fetch and complete pagination returned 190 unique Christmas IDs, including the two Hrúðurkarlarnir titles and foreign Christmas recordings. JVM existing modern/legacy playlist parser and error-case regressions passed. Node VM executes upstream channel/next/previous/commercial functions together with Icelandic, Christmas and audio helpers; covers random/direct Christmas playback, 50 transitions within the channel, separate Icelandic queue, update without restarting current playback, rejection of invalid/empty updates and retaining ordinary commercial logic on other channels. Exact Java bootstrap/channel menu expressions tested, including delayed database readiness and both own catalogues. Existing audio/recovery tests passed. Android build and original signing identity verified; final archive integrity and API28 signature verified. Physical TV playback and button layout still need user confirmation.


0.14 (21 October 2026):
- New native “Uppfæra app” button beside the page controls. Updates are manually checked so a playing evening is never interrupted by an update prompt.
- Fixed public update host: https://hafid-mtv-updates.opalmap10.chatgpt.site
  Metadata: /latest.json; bootstrap download: /Hafid-mtv.apk; immutable files: /releases/Hafid-mtv-VERSION.apk.
- Version-aware check, release notes, download progress/cancel, error handling and Android's confirmed package installer. Android 8+ source permission is requested through system settings only when needed, then installation resumes after returning.
- Downloads stay in app-private cache. A non-exported, read-only provider grants Android's installer temporary access to the one verified APK. No broad file/storage permission.
- HTTPS origin/path validation including redirects, 32 MiB cap, exact size/SHA-256, Android version check and same package/signing certificate validation. No downgrade; all future releases must use the original signing identity.
- Android 6+ and v1/v2 APK signatures retained, including MIBOX4 Android 9.
- Hosting source is separately synced with the Sites Git repository. Publish new APK + checksum/version metadata through that source to make future updates discoverable. Do not upload this Android source archive or signing key to the public host.
Validation: Android API34 build passed. Signature verifies for minimum API23 and matches 0.13. JVM update-policy tests passed 18 checks (origin/redirect-address rules, path traversal, invalid metadata, oversize APK, valid and corrupted digest). Download page visually checked in the browser. No physical Mi TV Box or emulator was available; installer/remote flow still needs the user's device verification.
Hosting project: appgprj_6ad8dd162e6881919c9af1ffc71c6de0. Source checkout: /workspace/sites/hafid-mtv-updates (recover through Sites if missing).
Public deployment and bootstrap/versioned APK downloads verified without authentication; exact SHA-256 and byte size matched the signed 0.14 APK.


0.15 — 2026-11-08
Hafið after Dark is first in Rásir / playlistar, with a native song menu. Refreshes PLERxmGuRDvrk at each cold start using the existing playlist parser, with a bundled seed and last-successful cache fallback. No extra toolbar button.


0.16 — Temporary opt-in Android 14+ playback diagnostics
Under Jafna hljóð > Prófanir > Tímabundin hljóðgreining. OFF on every app start; no autostart or saved enable preference. API <34 retains the old test-song action and never starts the diagnostic service. Existing normalization/playback assets are unchanged.
Consent flow: RECORD_AUDIO runtime permission, then default-display MediaProjection consent, then unexported mediaProjection foreground service. Only own-UID media/game/unknown capture; no microphone or screen capture, no raw audio retained, no automatic network upload. Stops on user request, projection revocation, activity destruction, failure or 30 minutes. Only newest report retained.
48k stereo PCM statistics: K-weighted gated integrated LUFS since approximate track/toggle boundary, 400ms momentary LUFS, sample peak and RMS dBFS, nonzero frames, player normalization metadata/volume/state/position and system music volume. Metadata polled every 2.5 seconds; stale metadata explicitly flagged. Silence and unsupported capture must not be interpreted as successful measurement. Sample peak is NOT true peak; captured PCM is NOT an analog-output measurement.
Sækja skýrslu explicitly opens a read-only capability URL on the current LAN interface for ten minutes while the activity is alive. A frozen report snapshot is downloaded, not uploaded. No report content is hosted on the public update site.
Validation: signed APK builds with minSdk23/target34 (API35 compile jar), certificate matches installed 0.15. Existing audio normalization Node regression passes. Stereo tone, mixed frequencies/noise and gated tone integrated measurements agree with FFmpeg ebur128 within 0.11 LU; silence produces null/-Infinity, never a false valid LUFS. No Android emulator/device test available: consent flow, TV layout, actual WebView capture and LAN report transfer need device verification. Older recovery/playback harnesses reference absent upstream fixture files and were not executed successfully.
Removal: delete AudioDiagnosticService.java, DiagnosticUi.java, LoudnessMeter.java; remove their manifest service and three diagnostic permissions, MainActivity diagnostic field/options/poll/result/cleanup hooks; restore original test-song neutral action. Keep audio-level.js unchanged.

0.17 — Update failure visibility and bounded transient retry
Check/download/installation errors now show concrete exception causes, operation stage, elapsed time, attempt count and Android API. Up to two connection attempts for DNS, timeout/connect/socket failures; TLS/certificate/policy/metadata/package verification failures are not retried. Failed response connections are closed. A non-JSON HTTP200 response is reported with content type and size, never response contents. Existing origin, HTTPS redirect restrictions, size/hash/package/signer checks remain in force.
Validated: signed APK compilation; UpdateFailureTest classification/formatting; all 18 original UpdatePolicy tests. Server DNS/metadata/APK respond from two independent retrieval environments. Original on-device cause remains UNCONFIRMED: this diagnostic release is not proof that the user's underlying updater failure is fixed. Installing the revised updater requires bootstrapping outside the failing installed updater.

0.18 — Fix truncated diagnostic report downloads
Reproduced previous Java report server's connection reset: unread HTTP request headers remained when socket closed; a slow download received only 1,209,344 of 4,194,304 bytes. DiagnosticHttp now reads bounded complete headers before response, buffers output and gracefully shuts down output. Supports HEAD and single byte ranges for resuming downloads. Token, LAN interface, read-only snapshot and expiry unchanged. No changes to capture, normalization, playlists or stored reports.
Regression: six real localhost socket transfers including two complete slow 4MiB downloads, delayed header terminator, HEAD length/no body, wrong token 404, resumed 206 and invalid range 416 all matched exact bytes and clean EOF. APK builds, signed with same installed key. On-box transfer must still be confirmed by user. Existing reports survive same-package app update; do NOT start a new capture when recovering a report.

0.19 — Opt-in two-minute frame-local compressor feasibility trial + report QR
Android14+ only, OFF on every launch. Jöfnun > Prófanir > Compressor — próf > Hefja próf while a song is playing. Requires supported AndroidX document-start/origin-restricted message features, a same-origin MSE blob, unencrypted media, running AudioContext and allowed AudioWorklet blob module. No capture-permission or global audio-session trick used. CORS/CSP/unsupported routes fail before rerouting whenever detectable; a six-second silent-signal watchdog, context/processor checks and native + frame two-minute expiry disable the trial and rebuild the player at the current song/position, preserving channel, playlist, volume and mute. A direct WebAudio bypass is connected before rebuild. It is NOT yet verified with actual YouTube playback on the user's TV box.
Processor: stereo linked soft-knee compressor (-18 dBFS, 1.5:1, 6 dB knee, 10 ms attack / 200 ms release), at most 3 dB compressor reduction, no makeup gain. 5 ms lookahead sample-peak limiter at -1 dBFS with 100 ms release; no true-peak claim. Typed, bounded monotonic peak queue avoids per-sample allocation. AudioWorklet posts metrics once per second only during active processing. Source is never attached until context and worklet module are ready. Frame tokens reject stale frame status; async-generation guards protect rapid stop/restart. No modification to original metadata normalization.
New trial results go to separate temporary-dsp-trial.jsonl, leaving existing captured reports intact. Original measurement reports and new DSP trial reports now show an on-device QR for the expiring LAN capability URL; no URL upload to a QR service and no typing required. ZXing core 3.5.3 bundled for QR encoding. Original measurement report remains under Tímabundin hljóðgreining; DSP report under Compressor — próf.
Validation: signed minSdk23/target34 APK builds using compile API35; certificate matches prior releases. AudioWorklet sample tests pass quiet unity/no makeup, stereo linking, max3dB compression, -1dBFS output ceiling on large impulses, bounded queues and finite outputs. Frame VM tests pass OFF isolation, direct cross-origin refusal, module/CSP failure before rerouting, signal detection, silent/paused-context restoration, two-minute expiry and stale async start protection. Player restore preserves song/position/playlist/channel/volume/mute. Existing audio normalization VM suite passes. All six HTTP download regression cases pass, including complete slow 4MiB downloads and ranged resume. The actual 640px QR image decodes to the exact URL using ZXing and was visually inspected. Android TV dialog layout, actual YouTube/WebAudio access and sound remain unverified on device.
Removal: delete DspTrial.java, ReportQr.java (if QR also removed), dsp-frame.js, dsp-worklet.js and trial hooks in MainActivity/player-recovery.js; remove DSP share action and restore prior DiagnosticUi QR flow as desired. Remove ZXing jar/notice and classpath entry only if QR is removed. Measurement data need not be deleted.

0.20 — Replace failed blob worklet module loading
User device reported Failed to load worklet module script: blob:https://www.youtube.com/... before source attachment. Replace blob URL with one same-origin HTTPS module route, /__hafid_dsp_worklet_v1.js, whose bytes are supplied locally by WebViewClient.shouldInterceptRequest only while explicit DSP trial is enabled. Exact GET/HTTPS/YouTube-host/path checks reject all other requests; no WebView security flags, TLS behavior or CSP headers are relaxed. This avoids the observed blob fetch failure, but on-device worklet loading/access must still be verified.
New moduleServed field in trial diagnostics distinguishes an intercepted module delivery from requests that never reach the callback. All compressor/limiter coefficients, automatic restore, two-minute cap, default OFF and QR report workflow remain unchanged.
Validation: ModulePolicyTest accepts four supported HTTPS hosts and rejects disabled/POST/spoofed/unrelated/encoded/query/fragment/userinfo/port requests. Frame lifecycle suite passes with blob creation explicitly forbidden and exact same-origin module URL asserted. Processor sample tests, restore and original normalization tests pass. Signed APK builds with same certificate; final frame bytes match APK. No device success claim.

0.21 — Match DSP thresholds to existing normalizer reference
On-box 0.20 report confirmed a running worklet and source/output peaks -19.28 to -12.53 dBFS, but negligible compressor reduction and no limiting. Previous compressor threshold -18 dBFS and ceiling -1 dBFS were referenced to full scale, ignoring the normalizer's 25% media-volume reference before the WebAudio node. Keep 1.5:1, 6dB knee, max3dB compressor reduction, no makeup and all timing constants; shift threshold and ceiling by 20log10(.25)=-12.0412dB to effective -30.0412 / -13.0412dBFS. This reference is fixed to the normalizer BASE, not to per-song raised gain or Android system volume. No global gain increase.
DSP trial now requires normalizer ON; turning normalization off ends the active trial to avoid feeding a full-volume stream into the reference-relative preset. Report adds effective threshold, reference volume and detector peak level. Defaults remain OFF/two minutes/API34+.
Validation: v021/test-reference checks the 25% reference invariant, quiet unity/no makeup, mild compression at observed-scale input, linked stereo, max3dB compressor reduction, bounded queue, and effective limiter ceiling. A -12.53 dBFS isolated impulse matching the reported maximum gets ~0.514dB limiting; quiet input gets none. Frame lifecycle/failure/expiry/async tests, player restore and original normalization suite pass. Signed APK compiles and tested asset matches packaged bytes. Prior v019 processor test had full-scale ceiling assumptions and is superseded by v021/test-reference. New preset still needs listening/metrics confirmation on the box.

0.22 — Continuous multi-song trial with append-only reports
Start once under Jöfnun > Prófanir > Compressor — próf. The Til baka button or dialog Back dismisses only the dialog, not the session. Toolbar shows Jöfnun · próf while requested. Removed native and frame two-minute expiry. Stop explicitly with Stöðva próf; closing the app or disabling normalization also stops, and startup remains OFF.
DspSession separates user intent from current iframe/song. Pause and buffering retain the current processing route. Same-element song changes reset lookahead/detector/meter state; element replacement requests player restoration/reattachment, then the fresh frame automatically rejoins the same session. An unsupported/failed song is logged and bypassed with original playback; trial intent stays ON for following songs. Per-attachment module loading still has a bounded timeout; this does not end the session. Empty loading IDs do not clear failed-song blocks.
DspReportFile always appends: new manual starts create UUID session markers, never truncate prior rows. Existing DSP reports survive this update. Rows include a snapshot of current native YouTube title/video ID/channel/time/state; song metadata is polled every 2.5 seconds so boundaries are approximate. Each actual song-ID change gets a dsp-track marker. No prior measurement report is modified. Same QR workflow. Calibrated 0.21 processor parameters unchanged.
Validation: SessionReportTest checks intent across track/frame events, failed-song bypass and next-track resumption, empty-ID handling, explicit stop/new session, and real append-only file preservation across sessions. Frame VM cases cover >2-minute continuous operation, paused startup/wait, pause/return, temporary empty buffering source, same-element next song, element replacement, explicit stop, unsupported/media/module failures without retry loops, silence recovery and rapid start/stop async isolation. Processor reset clears prior delay/gain/detector/queue/meter state. Existing calibrated signal tests, explicit restore and original normalization tests pass. Signed APK builds; tested frame/worklet/normalizer bytes match packaged assets. Full Android TV UI/back/multiple-song behavior still needs user device confirmation. Historical expiry tests in v019/v020 are superseded by v022 session tests.

0.23 — opt-in built-in compressor candidate
- Replaces custom AudioWorklet processing with Web Audio DynamicsCompressorNode
  (1.3:1, 6 dB knee, 10 ms attack, 200 ms release, -30.0412 dBFS threshold).
- No custom limiter in this trial. No sample-peak or true-peak ceiling is claimed.
  The previous fixed maximum 3 dB reduction is not a property of this compressor.
- Before attaching MediaElementSource, three one-second OfflineAudioContext
  renders measure fixed makeup gain, compensate it with a native GainNode,
  verify quiet gain within 0.1 dB and louder signal attenuation. Failure leaves
  the media element untouched. A 15-second setup timeout also fails closed.
- Live sample processing runs inside native audio nodes. JavaScript reads one
  short analyser snapshot and reduction meter per second; sampled peaks are
  not maximum peaks and must not be used as limiter verification.
- OFF by default every app start; back/pause/song changes retain an opted-in
  session. Stop restores the ordinary player at its song/position. Original
  metadata normalization stays unchanged and remains ON by default.
- Removed app-imposed Android 14 restriction for compressor. WebView document
  start + origin-restricted message capabilities and audio APIs are checked.
  Unsupported WebView keeps original playback. The separate capture measurement
  service remains Android 14+; this does not gate built-in compressor.
- Tests: v023 simulated-node graph/calibration failures and frame lifecycle;
  existing session/report, metadata normalization and player restore tests.
  APK built and signing certificate checked. Real browser signal-render test
  could not execute in this environment (local browser launch denied; cloud
  browser disallows data URLs). Simulations do NOT verify real DSP behavior.
  The native offline check runs on the device before connecting this trial.
- No old Mi Box compatibility, CPU load, temperature or long-run performance
  measurements have been obtained. Native nodes are not proof of low load.

0.24 — direct compressor control
- Dedicated remote-focusable compressor toggle immediately below normalization
  in the main toolbar. Red = OFF/inactive, green = native frame acknowledges
  connected running audio processing, amber = requested but waiting/setup.
- Main normalization button retains its own independent status. Compressor
  still requires normalization ON; disabling normalization stops it. Compressor
  defaults OFF each app start, matching 0.23; button does not save an ON setting.
- Toolbar and diagnostics use the same session controller and start/stop path.
  Stopping restores normal player at same song/position as before. Unsupported
  WebView reports unsupported instead of pretending it enabled compression.
- Normal silence no longer triggers a processing-failure reload after six
  seconds. Actual context, source support and setup failures retain bypass.
- Existing compressor parameters, built-in makeup calibration and default
  metadata normalization are unchanged. No limiter added. Hardware and thermal
  validation limits from 0.23 still apply; 0.23 was confirmed functioning on
  user's newest box by a 36-minute report, not on the older boxes.
- Checks: v024 lifecycle/processing acknowledgement, indefinite silence,
  explicit stop; v023 native-node simulation/calibration; signed API23-min build.
  Android TV screen layout and remote navigation not exercised on hardware here.

0.25 — Hafið after Dark persistent shuffle
- The app-owned After Dark channel does not use the upstream featured/pinned
  rules. Its actual problem was a fresh full shuffle on each start, plus
  catalogue sync rebuilding a queue containing already consumed songs.
- New local shuffle bag stores unplayed order and consumed video IDs in DOM
  storage on this box. Starting/reopening/updating the app continues with
  unplayed IDs. Automatic new cycles begin only after the bag is exhausted;
  cycle boundary avoids immediately repeating the last ID where possible.
- Catalogue sync retains current song and pending order, removes obsolete IDs,
  inserts new IDs randomly and does not reinsert consumed tracks. Duplicate
  video IDs are removed from the playing queue. Same-song native polling does
  not repeatedly write storage. Explicit song choice/Previous can repeat by
  user request. Failed attempts can count as consumed to avoid retry loops.
- Applies specifically to Hafið after Dark. Other channels, historical concert
  ordering and metadata normalization/compressor are unchanged. The history is
  per box; removing app data erases it, normal APK replacement preserves it.
  Existing 0.24 playback history cannot be reconstructed; collection starts now.
- Tests run against extracted current upstream loadChannel/shuffle helpers:
  restart across VM sessions sharing storage, unchanged/edited catalogue,
  full-cycle coverage and boundaries, explicit selection, other-channel
  isolation, bootstrap idempotency, no redundant writes, invalid storage and
  single-song catalogues. APK built/signed. No TV remote/device test here.

0.26 — common rule for every user-added catalogue
- User requirement: every playlist they add to the app must use the persistent
  shuffle rule, not just After Dark. New app-owned playlist integrations must
  use assets/shuffle-bag.js and follow the same channel contract by default.
- Icelandic and Christmas now use the same shuffle bag/controller behavior as
  After Dark: persistent unplayed order, one automatic play per ID per cycle,
  restart/update continuity and catalogue edits without replaying consumed IDs.
- Each list keeps its own history on each box. After Dark's 0.25 storage key is
  unchanged and retained. Icelandic/Christmas histories start in 0.26. Explicit
  song selection and Previous remain user overrides; one-song lists repeat.
- Existing external channels, ordered concert programmes and the editable
  upstream My List feature are not reinterpreted as app-added catalogues.
- Checks: shared regression suite against actual upstream loadChannel for all
  three catalogues; combined-channel wrapper coexistence, switching/history
  isolation, reload idempotency. Signed build with minSdk23; no TV UI changes.
