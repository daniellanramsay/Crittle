# Decisions

The live record for this project: decisions, flagged additions, changes to the plan, pinned versions, tuned values and the phase log.

**This file wins.** If it disagrees with `docs/PLAN.md` or a phase brief, this file is right; Claude Code then updates the other file in the same session and says so.

**To change a decision,** tell Claude Code, for example "change D6 to Shorthair and Siamese only". It updates the table, adds a dated line to §3, and updates any affected file.

---

## 1. Decisions

Defaults are as planned on 31 October 2026. Status changes to "Confirmed (date)" once Daniella confirms, normally in the kickoff session.

| ID | Decision | Default | Status | Needed by | Notes |
| --- | --- | --- | --- | --- | --- |
| D1 | Art style | Illustrated cut-out cat drawn in Krita; each part drawn once and animated by code | Confirmed (31 Oct 2026); look set 6 Nov 2026 | Phase 3 | The look: a soft illustrated style, with clean line art, flat colours and soft shading, from Daniella's reference pictures. Colour, pattern and shading stay on separate layers, so every coat is still customisable (ART-GUIDE §4). Alternative: pixel art in Aseprite (PLAN §8.10); changes Phases 3 and 5 only |
| D2 | When the art arrives | Phase 5; a code-drawn placeholder cat built from the same parts until then | Confirmed (31 Oct 2026) | Phase 1 | |
| D3 | Hosting | GitHub Pages with git, public repository | Confirmed (31 Oct 2026) | Phase 0 | Free GitHub Pages works only with public repositories. Fallback without git: Netlify Drop |
| D4 | Default needs mode | Live (needs drop slowly while away); Relaxed is a switch in settings | Confirmed (31 Oct 2026) | Phase 1 | |
| D5 | What happens at 0 | Only sadness; never ill, never runs away, never dies | Confirmed (31 Oct 2026) | Phase 1 | |
| D6 | Breeds in v1 | Domestic Shorthair, Scottish Fold, Siamese | Confirmed (31 Oct 2026) | Phase 5 | Long-haired breeds are later (L5) |
| D7 | The mini view counts as | Away (slow 1 to 6 hour rates) | Confirmed (31 Oct 2026) | Phase 1 | |
| D8 | App name | Crittle; the short name is Crittle too | Confirmed (6 Nov 2026) | Phase 6 | Used for the install name, icon label and window title, which Phase 6 sets. The GitHub repository is already called Crittle (§3) |
| D9 | Hand recordings (Phase 2 test files) | Kept on the laptop only (git-ignored) | Confirmed (31 Oct 2026) | Phase 2 | They describe the shape and movement of your hand, and the repository is public. Replay tests skip, with a visible note, where the files are missing |
| D10 | Setting | Outdoors, painted in a Ghibli-inspired style. The bowls and treat jar sit on an outdoor ledge, such as a stone wall or garden bench, where the shelf is now | Confirmed (6 Nov 2026) | Phase 5 | Only the art changes: the layout positions (§6) stay, and Phase 1's indoor room is the placeholder until Phase 5. Daniella paints the background. The Phase 5 plan proposes its size and format, and whether the bowls, jar, treats and wand get painted art to match |
| Q1 | Access to a Mac? | — | Open | Later only | Affects only later phase L4 (native iPad app) |

---

## 2. Flagged additions

Not in the original request. Each is included unless struck.

| ID | Addition | Phase | Status | Why |
| --- | --- | --- | --- | --- |
| A1 | Touch and mouse controls for everything | 1 | Confirmed (31 Oct 2026) | Hand tracking fails in poor light or when camera access is refused; touch is natural on the iPad; the game can be built and tested before hand tracking exists |
| A2 | First-run tutorial | 6 | Confirmed (31 Oct 2026) | Teaches the pinch and thumb taps; says the camera image never leaves the device |
| A3 | Save backup (export and import a file) | 6 | Confirmed (31 Oct 2026) | Protects the cat if browser data is cleared; moves a cat between devices by hand |
| A4 | Developer panel (hidden by default) | 1 | Confirmed (31 Oct 2026) | Live gesture readings and time controls, so slow decay can be tested in seconds |
| A5 | git from Phase 0 | 0 | Confirmed (31 Oct 2026) | Every phase becomes a checkpoint that can be returned to |
| A6 | On-screen error log | 0 | Confirmed (31 Oct 2026); added 31 Oct 2026 | The iPad has no developer console without a Mac; without this, iPad failures cannot be diagnosed |
| A7 | `tests/clock.test.js`: speed changes and Pause never move game time back, and 60× runs 60 times faster | 1 | Confirmed (1 Nov 2026) | The 60× device checks depend on the clock, and the Phase 1 brief had no clock test |
| A8 | A Pause speed in the developer panel's Time tab | 1 | Confirmed (1 Nov 2026) | In-app decay keeps running while you read and click; paused, the developer checks give exact values however long they take |
| A9 | The Time tab's "Done" line lists all five meters | 1 | Confirmed (6 Nov 2026) | The open panel can cover the meters on a narrow screen, and the checks read them with it open |
| A10 | `tools/krita-setup.py`: a Krita Python script, run in Scripter, that creates a new 2048 × 2048 art document (RGB/Alpha, 8-bit, sRGB, transparent) with the 29 groups from ART-GUIDE §3, each holding that part's layers from §4, named exactly. It only ever creates a new document and never opens or changes an existing file | 2, before the hand work | Confirmed (6 Nov 2026) | 29 groups and well over 100 exactly named layers are slow to set up by hand, and a typo would only show when the Phase 5 build reads the file. Daniella wants to draw while Phases 2 to 4 are built |
| A11 | Two helpers on the Record button in the Hands tab: pick which of the eight recordings you are making, so the file downloads with its exact name, and a 3 s countdown before the 10 s starts | 2 | Confirmed (6 Nov 2026) | Eight hand-typed names are easy to get wrong, and the countdown gives time to move from the mouse into the pose |
| A12 | The version label says "offline" when the app can't reach its server: the laptop with no `npm run serve` running, or the iPad with no internet. It asks with a HEAD request, which the service worker lets through, when the app opens, on return and when the network changes | 2 | Confirmed (20 Nov 2026) | Twice during Phase 2 Edge quietly ran its stored copy while Daniella tested, once showing version 0.0.1 and once the old tap rule, which looked like bugs and cost time |

Further additions approved during the build get the next number (A7, A8, …) and a row here.

---

## 3. Changes and clarifications to the plan

Changes made after the plan doc, newest last. Each is already written into `docs/PLAN.md` and the phase briefs.

| Date | What changed | Why |
| --- | --- | --- |
| 2026-10-31 | Logic tests run with Node's built-in test runner (`npm test`), replacing `tests/tests.html` | Claude Code can run them itself after every change |
| 2026-10-31 | Art source moved to `art/source/` (git-ignored); build output to `art/build/` | Free GitHub Pages repositories are public; source art stays private |
| 2026-10-31 | Storage keys start with `vpet.`; cache names start with `vpet-` | Every GitHub Pages project on one account shares one web origin |
| 2026-10-31 | The service worker fetches with `cache: 'no-cache'` while in development | GitHub Pages lets browsers reuse files for 10 minutes; without this the iPad can run old files after a deploy |
| 2026-10-31 | `APP_VERSION` scheme `0.N.x`, kept in `src/version.js` and line 1 of `sw.js`, checked by a test | One visible version per deploy, so testers know which build they are running |
| 2026-10-31 | Scene fixed at 1000 × 700 units, scaled to fit; canvas pixel ratio capped at 2 | Positions and speeds must mean the same on every screen |
| 2026-10-31 | Moods use the four needs only, not energy | A tired cat sleeps; it is not sad |
| 2026-10-31 | The save records whether the cat is asleep; launch state defined (PLAN §5.6) | Closing the app no longer wakes the cat |
| 2026-10-31 | Treats: +5 hunger, always eaten while awake, also count as the trick reward | The plan used treats as rewards without saying what they do otherwise |
| 2026-10-31 | Thumb taps have their own detector; the pose holds still during a tap | A tap must not disturb petting or the wand |
| 2026-10-31 | Gesture distances measured in video pixels | Normalised coordinates stretch differently in x and y |
| 2026-10-31 | Touch and mouse: hold 300 ms on empty floor to bring out the wand | The plan said "press and hold" without a time |
| 2026-10-31 | No sound in v1; purring and mewing shown visually | Sound was implied but never specified; it moves to L5 |
| 2026-10-31 | Pattern-to-colour mapping table; part hierarchy; sitting and lying skeletons; sleep pose reuses ear and eye parts; `sleep_tail@slim` added | Phase 5 art and Phase 3 rig need exact rules |
| 2026-10-31 | Art data flow defined: `rig.json` → `recolour.js` → finished parts → `rig.js`; formats for `rig.json`, finished parts, `poses.json` and hand recordings | Removes ambiguity between Phases 3 and 5 |
| 2026-10-31 | New file `src/input/handmath.js` (pure smoothing and mapping) and `src/ui/errorlog.js` (A6) | Lets recorded hand data be replayed in tests; holds the error log |
| 2026-10-31 | Default first cat named "Kitty"; developer panel opens by tapping the version label 5 times within 3 s | The plan needed a name for the window title before the creator exists |
| 2026-10-31 | Quickest learner reaches 80 mastery in about 22 commands (was "about 20"); simulation table added to PLAN §7.3 | Checked by simulation |
| 2026-10-31 | `pet:stroke` carries its speed; the cat decides between petting (80 to 1200 units/s) and flinching (faster) | Keeps the event list fixed while letting touch and hands share one rule |
| 2026-10-31 | At most one pounce per second (+2 fun each) | Without a limit, a fast wand would add fun on every frame |
| 2026-10-31 | The art tool halves `region` layers by majority vote per 2 × 2 block | Averaging would blend key colours into unrecognisable in-between colours |
| 2026-10-31 | Energy regained while away keeps its fraction in a new `progress.rest` field | Without it, the mini view's once-a-minute catch-ups each rounded down to 0 and energy never rose |
| 2026-10-31 | Save schema 1 also holds `settings.preview` and `settings.tutorialDone` | Phases 2 and 6 need them; adding them now avoids a schema change |
| 2026-10-31 | Affection from petting is +1 per 0.5 s (still 2 per second) | Meters move in whole points |
| 2026-10-31 | Play ends at once when energy reaches 20, and the cat falls asleep | Otherwise endless play could drain energy to 0 and block sleep |
| 2026-10-31 | The in-app tick ignores elapsed time of 0 or less; "In app for" bypasses the 10 s gap rule | A clock moved back must not raise the meters; the developer control must apply in-app rates |
| 2026-10-31 | Items float back to the shelf over 0.5 s; the Phase 2 check counts from the moment the hand leaves | The plan gave no duration, and no-hand detection itself takes 300 ms |
| 2026-10-31 | Camera: the first start after each launch needs a tap; later restarts on return happen by themselves | The plan said both "only from a tap" and "restarts on return" |
| 2026-10-31 | The floating window counts as the mini view (D7) | Its rates and camera behaviour were unstated |
| 2026-10-31 | Skeletons (root and parents) are data in `src/render/poses.json` | `rig.js` then works with any part set, including the test sample |
| 2026-10-31 | New Phase 6 files `src/ui/tutorial.js`, `src/ui/backup.js` and `src/ui/appicon.js`; optional `src/input/hands.worker.js` (Phase 0) | Every feature needs a named home, and `CLAUDE.md` forbids unlisted files |
| 2026-10-31 | Precache scope defined as the app's own files, not docs, tests or tools | GitHub Pages serves the whole repository, so "every served file" was ambiguous |
| 2026-10-31 | `.claude/settings.json` mirrors each Bash rule as a PowerShell rule, and asks before `git commit --amend` and forced tags | On Windows, Claude Code's primary shell is usually PowerShell, and Bash rules don't apply to it |
| 2026-10-31 | "Needs attention" durations corrected to 71 drops (41 to 71 minutes in the app) | The earlier figures counted to 30, which is still "Okay" |
| 2026-10-31 | D9 added: hand recordings stay on the laptop by default | The repository is public |
| 2026-10-31 | Claude Code installs `.claude` from `claude-setup` as step 0 of the kickoff, copying exactly five files with your approval and doing nothing else; SETUP no longer asks you to run `robocopy` | Your choice; a remote Claude session can't write into `.claude` |
| 2026-10-31 | That install is a one-time permission, not a general one. Any later change in `.claude/` needs your explicit instruction (rule in `CLAUDE.md`), and `.claude/settings.json` adds an ask rule, `Edit(/.claude/**)`, so edits there always prompt | Your instruction |
| 2026-10-31 | The build runs in the Claude desktop app's Code tab, not the terminal; WORKFLOW §3 and SETUP §8 say how the app differs | The terminal `claude` command isn't installed. The app reads the project settings, but a resumed session can come back in another mode, so Plan is checked at each session start |
| 2026-10-31 | The manifest has no `id`, so the app's identity is its `start_url`, the app's own folder (PLAN §4.5 rule 8, Phase 0 step 7) | A relative `id` resolves against the origin, so `./` meant `https://<username>.github.io/`, which every Pages project on the account shares |
| 2026-10-31 | `src/config.js` starts in Phase 0 with that phase's numbers; Phase 1 extends it | Rule 9 applies from Phase 0, which already has tunable numbers |
| 2026-10-31 | `src/ui/errorlog.js` loads from its own module script before `main.js`, and `hands.js` loads the MediaPipe bundle with `import()` when the camera starts | A file that fails to load can't stop the error log, and the service worker caches the bundle at the first camera start |
| 2026-10-31 | If the first detection with the GPU delegate fails, `hands.js` switches to CPU once and logs it (PLAN §6.1) | GPU creation can succeed while detection still fails |
| 2026-10-31 | A camera stream that ends unexpectedly after the first 3 s also shows the failed state, with Try again (PLAN §6.6) | Otherwise a frozen picture would show as "on" |
| 2026-10-31 | Visual CSS values (spacing, font sizes) are not tunable numbers and aren't listed in `config.js` or §6, as long as they meet the accessibility rules in `CLAUDE.md` | Daniella's choice in the Phase 0 plan |
| 2026-10-31 | The GitHub repository is named `Crittle`, not `my-virtual-pet` (it was briefly `MyVirtualPet`, before anything was published), so the app's address is `https://daniellanramsay.github.io/Crittle/`. SETUP §5, WORKFLOW and the Phase 0 brief now use that name; the laptop folder is still `MyVirtualPet`. `package.json` keeps the name `my-virtual-pet` that the brief gives it, because npm's name doesn't affect the app | Daniella's choice |
| 2026-10-31 | The iPad's Phase 0 readouts (detection rate and time, delegate) were not recorded; the worker decision used the laptop's numbers | Daniella's choice |
| 2026-10-31 | `.gitignore` also ignores `.claude/launch.json`, the desktop app's setting for starting the local server | Daniella's choice; `/deploy` adds every new file, so it would otherwise be published |
| 2026-10-31 | Details settled while building Phase 0: the error log has a Close button besides Copy, Clear and Test error, opens by itself if `config.js` can't load, and keeps MediaPipe's own notes and warnings at their level, so its badge counts only errors; the camera's 3 s window for a first frame starts when the stream arrives, so time on the permission prompt doesn't count | The brief left these open; listed for Daniella after the build |
| 2026-10-31 | Worker decision: detection runs in a module worker, `src/input/hands.worker.js` (PLAN §6.1). The page fetches the worker's files through the service worker and hands them over, so the worker fetches nothing itself, and lends MediaPipe a canvas from the page (`transferControlToOffscreen`). If the worker can't start, detection runs on the page as before. The Delegate readout shows where detection runs, for example "GPU (worker)". Delegate before the worker: GPU on the laptop; the iPad's wasn't recorded | Daniella's choice, after the laptop measured 12.3 to 24.9 ms per detection, over the 12 ms line, and the page froze while hand tracking started. Tested in the Claude app's browser (Chromium) with a stand-in video: with a canvas of the worker's own, every first detection took 12 to 14 s, because the browser didn't reuse its stored graphics setup; with the page's canvas it took 0.9 s. The page then never paused for more than 35 ms. Some browsers send a worker's own requests past the service worker, which would break offline use |
| 2026-11-01 | A new save's `createdAt` and `lastSeenAt` are the moment it's made; the 0 in PLAN §4.7's example is the time the test uses | Taken literally, the first catch-up would count 30 days away, and Kitty would start at 0, 0, 0, 0 and 100 |
| 2026-11-01 | Three kinds of time. Game time (`clock.now()`) drives the cat. Unscaled wall time (`clock.wallNow()`, `Date.now()`) decides the 10 s gap rule, through the pure `chooseUpdate` in `needs.js`. The browser's own event and frame times drive touch speeds, the 300 ms hold, items floating back and the 10 s autosave. Game time that moved back also goes to catch-up, which changes nothing and re-bases the time, and the cat's timers shift with it | If touch used game time, then at 60× a stroke would measure 60 times too slow and the hold would last 5 ms. Frame times can stop while a computer sleeps, so hours away could be charged at in-app rates (Daniella's change to the Phase 1 plan) |
| 2026-11-01 | Developer time controls: Away for moves the game clock forward and runs catch-up. In app for runs one in-app tick and then moves the clock on by the same amount. Clock back moves the game clock back. Pause (A8) stops game time. All of these last only until a reload | The brief didn't say how the controls and the clock fit together |
| 2026-11-01 | Developer mode is `settings.dev`: opening the developer panel turns it on and saves it, and Reset save turns it off. In Phase 1 its only effect is a warning for unknown event names | PLAN never defined it (Daniella approved the default) |
| 2026-11-01 | Event payloads, in scene units: `cursor:move` {x, y}; `pet:stroke` {x, y, speed}; `grab:start` {item, x, y}, where item is `food`, `water` or `treat`; `grab:move` and `grab:end` {x, y}; `wand:move` {x, y}; the rest carry nothing. The hit test from `scene.js` returns `cat`, `food`, `water`, `treat` (the jar) or nothing | Phase 2's hands must send exactly what touch sends |
| 2026-11-01 | Behaviour details: a higher-priority trigger takes over at once (a bowl dropped during play is eaten), and a lower one is ignored (strokes during a meal do nothing). Sleep at energy 20 waits for a meal to finish or petting to end, while play ends at once. The nap timer counts from the last interaction, or from launch. A meal's gain arrives when it ends. Stroking time counts the gaps between strokes that come within 0.8 s of each other. Flinch, sniff, pounce and the idle extras are short reactions, not states, and a stroke too fast to pet is ignored while asleep | PLAN §5.6 left these open |
| 2026-11-01 | Items while the cat sleeps: when it falls asleep, a held item floats back; one picked up while it sleeps floats back when released. Only one treat is out at a time | Daniella approved the default |
| 2026-11-01 | The wand starts after a 300 ms hold anywhere that isn't the cat, a bowl or the jar, including the wall. Moving more than 10 units first makes it a drag | "Empty floor" was unclear (Daniella approved the default) |
| 2026-11-01 | The error log is now the developer panel's Errors tab. `errorlog.js` still loads on its own, owns the version label (its text, badge and 5 taps), and opens the panel, which is non-modal and on the left. If the game fails to load, the panel opens with only the Errors tab working | The log must survive a file that fails to load (31 Oct entry above) |
| 2026-11-01 | Developer panel details: Away for also offers 2 h; Reset meters also wakes the cat, which is the PLAN §5.8 starting point; the Time tab's "Done" line lists all five meters, because the open panel can cover them on a narrow screen | Laptop step 3 needed a 2 h button; the other two came up while testing in the browser pane |
| 2026-11-01 | Phase 1 test scripts revised. Steps 1 to 5, 11 and 13 start with Pause. Steps 7, 8 and 11 set the meter low first. Step 14 strokes the cat before watching. Step 15 runs with the cat asleep, in Live and in Relaxed. The iPad repeats laptop steps 1 to 5 before 6 to 10. The floating-point test adds two cases that fail without the 1e-9 guard | In-app decay raced the checks, the 100 cap hid gains, three "Done when" items weren't covered, and the brief's own floating-point case passes even without the guard |
| 2026-11-06 | Each Time button names its group ("Away 10 min", "In app 10 min"), and a meter box applies its number as soon as typing ends: Enter, Done on the iPad keyboard, a tap elsewhere, or Set. Laptop steps 1 to 5 are done in one sitting | Two buttons both read "10 min". The boxes lost what was typed: the panel refreshes every frame and put the old number back once a box lost focus, so only Enter worked. Closing the app ends Pause, and real time away then adds to the buttons |
| 2026-11-06 | D8 decided: the app is called Crittle, and the short name is Crittle too. Phase 6 applies it | Daniella's choice |
| 2026-11-06 | D1's look set: a soft illustrated style with clean line art, flat colours and soft shading, still a cut-out cat drawn in Krita | Daniella's choice, from her reference pictures. A realistic 3D cat was considered, but realistic fur can't be drawn live in a browser on the iPad while hand tracking runs, and it would clash with a painted setting |
| 2026-11-06 | D10 added: the setting is outdoors, painted in a Ghibli-inspired style, with the same layout. Phase 5 adds the painted background (Phase 5 brief, step 11) | Daniella's choice |
| 2026-11-06 | A10 added: `tools/krita-setup.py` creates the art document. It is built at the start of the Phase 2 session (Phase 2 brief, step 0) | Daniella's request |
| 2026-11-06 | The Phase 5 build skips empty layers instead of reporting them (PLAN §8.8, ART-GUIDE §4, Phase 5 brief) | The setup script creates each part's layers up front, and a spare one may stay empty |
| 2026-11-06 | Layer names are exact, including the capital A and B in `patchA` and `patchB`. ART-GUIDE §4 and the Phase 5 brief had said names are lowercase | The guide contradicted its own layer table |
| 2026-11-06 | The six rows above were written into this file, PLAN, ART-GUIDE, README and the Phase 2 and 5 briefs by Claude in the Claude app, at Daniella's request, after Phase 1 closed. The Phase 2 session commits them first (Phase 2 brief, step 0) | Daniella asked for the changes to go straight into the plan |
| 2026-11-06 | A10's layers: 26 coat parts, including `mouth_open`, get all ten layers; `eye_near` and `eye_far` get `pivot`, `region`, `shade`, `light` and `line`; `tongue` gets `pivot` and `line`. That makes 272 layers in 29 groups. The tongue is painted fully on `line` (ART-GUIDE §4) | Daniella approved the lists and added `mouth_open`: the jaw is fur, so a patterned cat would show a bare patch when the mouth opens. No key colour suits a tongue, and `shade` and `light` don't show on `line` |
| 2026-11-06 | The One Euro filter runs in video pixels and smooths the cursor only. Pinch, tap and pose distances use unsmoothed points (PLAN §6.1) | In simulation, smoothing every landmark lost quick taps: an 80 ms tap at about 60 cm was caught 59% of the time at 30 detections a second and never at 20, against 100% unsmoothed, and a steady hand gave no false taps. This assumes fingertip points stop 0.2 *s* apart. On normalised coordinates the same filter lagged the cursor about three times as much as in pixels |
| 2026-11-06 | When a pinch starts, the cursor stays where it is, then moves as far as the fingertips move (PLAN §6.3) | The palm centre and the pinch point are about 100 to 190 units apart, estimated from typical hand proportions, and a bowl is 100 × 40. A pinch aimed with the open-hand cursor would miss |
| 2026-11-06 | A thumb contact holds the pose and cursor for at most 450 ms, and that finger must open past 0.45 *s* before it can tap again (PLAN §6.4) | §6.4 set no limit, and a pointing hand often rests the thumb by the curled middle finger, which would stop the wand appearing |
| 2026-11-06 | One thumb contact runs at a time, and the nearest of the three fingers counts. A contact that began during a pinch never counts (PLAN §6.4) | Neighbouring fingertips sit close together, and letting go of a pinch could otherwise fire a tap |
| 2026-11-06 | Ending a pinch needs the 3 detections too (PLAN §6.4) | §6.3 and §6.4 disagreed, and one bad frame could have dropped a bowl |
| 2026-11-06 | Whichever input starts a grab or wand owns it until it ends; until then the other input's grab, wand and `cursor:hide` events are ignored. `src/events.js` does this, so game logic still never knows the input type (PLAN §6.7) | Confirmed in the code: with a hand holding the food bowl, a touch could grab the water bowl, and the food bowl then stayed stranded until a reload. On the iPad, an arm leaving the camera's view would also have dropped a bowl being dragged by finger |
| 2026-11-06 | 300 ms without detections counts as no hand, whatever the reason (PLAN §6.3) | With the camera stopped, no frames arrive, so the rule would never run and a held bowl would hang in the air |
| 2026-11-06 | Hand speed is measured over the last 100 ms, as touch's is, and restarts at each pose change. A visible hand in no pose uses the palm centre and the open-hand cursor (PLAN §6.3) | A new pose moves the cursor about 190 units at once, which over the cat would read as a fast swipe and a flinch. PLAN gave a relaxed hand no cursor |
| 2026-11-06 | `gestures.js` gains a third pure function, `advance`, which runs `classify` and `toEvents` and remembers what is held: state in, state out, with the filter's memory in that state (PLAN §6.4) | The app and the replay tests then share one path. `classify` has to know what is held, and only `toEvents` does the hit test. Daniella asked that it stays pure (rule 5) |
| 2026-11-06 | Try again handles both iPad cases after Don't Allow: if the iPad asks again, carry on; if it fails straight away, the app says to close and reopen it to get the prompt back (PLAN §6.6) | Safari usually won't ask again until the app is closed and reopened (Daniella's change to the Phase 2 plan) |
| 2026-11-06 | Phase 2 device script: step 1 checks the preview switched off, step 5 says about one tap a second and counts from the tap log, and step 10 gains Try again checks. Each new tap restarts the command icon with a small pop | The 1.5 s icon left no gap between taps a second apart, and two taps a second lose every other one to the 600 ms cooldown. Try again was in "Done when" with no device step, and a preview that is off is new on the iPad |
| 2026-11-06 | While a pinch is ending, the cursor holds still (PLAN §6.4) | Found by running the app: the fingers are already opening during the 3 confirming detections, which dragged a released bowl about 70 units |
| 2026-11-06 | The camera corner says "Starting hand tracking…" until the first detection, and the hint's 2 s count from then. On the laptop, a Try again that is refused as well points to the browser's site settings (PLAN §6.5, §6.6) | The first detection can take seconds, and the hint would have appeared while tracking was still loading. A browser remembers a blocked camera across restarts, so "close and reopen" would be wrong there |
| 2026-11-09 | A tap counts only while the other two of the middle, ring and pinky stay extended (PLAN §6.2's test) throughout. A tap is made with an open hand; a thumb on a curled finger, as when pointing, is never a tap (PLAN §6.3) | Daniella's recordings of 8 Nov: in all 14 real taps the other two fingers stayed straight (ratio 1.30 to 1.36), and in every accidental contact, while pointing or curling into a point, they were curled (0.02 to 0.69). The plan's rule fired 4 false taps while pointing and 1 in natural play, and duration couldn't tell the two apart (Daniella's approval) |
| 2026-11-09 | The Phase 2 recordings table and device step 5 say about one tap every 2 s, start the taps as soon as recording begins, start the pinch recording with the hand open, and keep the hand in view until "Saved" | Daniella's taps last up to about 1 s and the 600 ms cooldown follows each, so one a second can't work. Taking it at that pace, a fifth tap that starts late is cut off by the end of the 10 s, a pinch held at the start counts, and a hand that leaves early adds a second no-hand period |
| 2026-11-20 | PLAN §11 gains a throw gesture for later: in L5, a fist opening quickly into a palm tosses a toy, such as a yarn ball or a toy fish, for the cat to chase; in L3, the dog plays fetch with a ball thrown the same way | Daniella's idea. It needs a new gesture, a new event name and a new game, so it waits for a later phase rather than Phase 2 |
| 2026-11-20 | `.gitignore` also ignores `__pycache__/` | Krita leaves Python's cache next to `tools/krita-setup.py` when it runs the script, and `/deploy` would publish it (Daniella's choice) |

---

## 4. Pinned versions

Filled in during Phase 0 (and Phase 5 for art tools). Change only with a dated note in §3.

| Item | Version | Where | Pinned on | Notes |
| --- | --- | --- | --- | --- |
| `@mediapipe/tasks-vision` | 1.1.1 | `vendor/mediapipe/` | 31 Oct 2026 | Rule: newest stable release (not rc, not nightly) published at least 14 days before Phase 0. On 31 Oct 2026 that was 1.1.1 (published 14 Oct 2026); 1.2.0 (27 Oct 2026) was too new. npm tarball shasum `9a219124017db10bbeb4aedca86d367a640c555d`. Copied: `vision_bundle.mjs`, `package.json`, and in `wasm/` the `vision_wasm_internal` and `vision_wasm_nosimd_internal` pairs (`.js` and `.wasm`), plus the `vision_wasm_module_internal` pair for the worker (§3; same package, copied 31 Oct 2026). Its type definitions were checked against the calls in the Phase 0 brief, step 12 |
| Hand model `hand_landmarker.task` | float16, version 1 | `vendor/mediapipe/` | 31 Oct 2026 | From `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`; 7,819,105 bytes; SHA-256 `FBC2A30080C3C557093B5DDFC334698132EB341044CCEE322CCF8BCF3607CDE1` |
| `serve` (local server) | 14.2.6 | `npm run serve` (npx) | 31 Oct 2026 | Development only |
| App address | `https://daniellanramsay.github.io/Crittle/` | GitHub Pages, repository `daniellanramsay/Crittle` | 31 Oct 2026 | First published at version 0.0.1. The path is case-sensitive: `/crittle/` gives a 404 |
| Node.js | v24.20.0 | Laptop | 31 Oct 2026 | Development only; version 22 or newer |
| Art tool libraries | — | devDependencies | — | Phase 5 |

---

## 5. Tuned values

Every value changed from its starting value in `docs/PLAN.md`, once tested on Daniella's devices.

| Date | Value | Old | New | Why |
| --- | --- | --- | --- | --- |
| 2026-11-09 | Longest thumb tap (`gestures.tap.maxMs`) | 450 ms | 1200 ms | Daniella's taps are slow touches: 500 to 951 ms in her recordings of 8 Nov |
| 2026-11-09 | Index distance that blocks a tap (`gestures.tap.indexFar`) | 0.45 *s* | 0.35 *s* | On one thumb-to-middle tap her index came to 0.42 *s*. A pinch still needs it below 0.30 *s*, so the two stay apart |

---

## 6. Layout and other numbers chosen during the build

Numbers the plan left to a phase (for example object positions in Phase 1, purr and mew timings in Phase 3).

| Date | Phase | Value | Chosen | Why |
| --- | --- | --- | --- | --- |
| 2026-10-31 | 0 | Colours | Background and theme `#1f1d2b`; text `#f4f1ea`; buttons `#f2a65a` with `#1f1d2b` text | A dark page suits the camera view; text contrast about 15:1, button contrast about 8:1 |
| 2026-10-31 | 0 | Placeholder icons | A `#f2a65a` paw on `#1f1d2b`, inside the middle 60% | Clear at 180 px; replaced by Daniella's icons in Phase 6 |
| 2026-10-31 | 0 | Landmark drawing | Dots of radius 4 px in `#f2a65a`; white lines 2 px wide | Visible over the video at 640 × 480 |
| 2026-10-31 | 0 | Worker rule (12 ms) | Judged on the 60-detection average, with a hand in view | Single detections vary, and with no hand in view the detector does different work |
| 2026-11-01 | 1 | Layout (scene units, x and y from the top-left) | Floor from y 470; shelf x 600 to 960, top surface at y 330; food bowl 100 × 40 centred at (670, 310); water bowl 100 × 40 at (790, 310); treat jar 70 × 90 at (900, 285); treats 24 across; cat box x 250 to 490, y 280 to 620, which is also where strokes count; mouth point (480, 395); feeding spot (550, 600) for a bowl in use, while a treat is eaten at the mouth | The HUD covers roughly the top 110. The cat sits facing the shelf, and the bowls on it are at least 208 from the mouth, outside the 120 reach. Items are grabbed by their drawn box |
| 2026-11-01 | 1 | Hold tolerance | Moving more than 10 units before 300 ms makes a drag, not the wand | A finger jitters a little while it holds still |
| 2026-11-01 | 1 | Stroke speed | Measured over the last 100 ms of movement | The iPad's 120 Hz touches would otherwise spike into false flinches |
| 2026-11-01 | 1 | Placeholder reaction lengths | Flinch 0.5 s, sniff and turn away 1.5 s, pounce 0.4 s, idle extra 2 s | Phase 3's animations replace them with real lengths |
| 2026-11-01 | 1 | Rolled aptitude and affinity | Rounded to 2 decimal places | As in the PLAN §4.7 example |
| 2026-11-01 | 1 | Room colours | Wall `#3a3552`, floor `#5b4636`, shelf `#8a5a3b`, food bowl `#e07a5f`, water bowl `#5fa8d3`, jar `#cfe3ea`, treat `#b5651d`, cat `#c8742a` (the default coat), eyes `#6aa84f`, nose `#e8a0a8` | Text `#f4f1ea` on the wall is about 10:1 |
| 2026-11-06 | 2 | Hand stroke speed | Measured over the last 100 ms, reusing touch's value | Hands and touch should feel the same |
| 2026-11-06 | 2 | "Mostly" in the recordings table | At least 80% of frames with a hand | The brief gives no figure |
| 2026-11-06 | 2 | No-hand check in replay | Starts 300 to 400 ms after the last frame with a hand | Matches the 400 ms in "Done when" |
| 2026-11-06 | 2 | Command icon | 64 units across, centred at (422, 148); a new tap restarts it with a 0.2 s pop from 1.3 times its size | Above the head, between the HUD and the placeholder's labels. The pop shows each tap even when icons overlap |
| 2026-11-06 | 2 | Hand cursor | About 70 units across | Clear at every screen size |
| 2026-11-06 | 2 | Preview dots | Radius 2 px | Phase 0's 4 px was for a 640 × 480 view |
| 2026-11-06 | 2 | Tap log | The last 20 taps, numbered for each finger | Enough for one finger's 20-tap check |
| 2026-11-06 | 2 | Slider ranges | A quarter to four times each starting value, with the low end rounded so the starting value sits exactly on a step; 0 to 1 for the camera region; 1 to 6 for the detection count | Room to tune without silly values. A slider can only stop on whole steps from its low end, so an unrounded range could never return to 0.30 |
| 2026-11-06 | 2 | Record countdown | 3 s (A11) | Time to move from the mouse into the pose |
| 2026-11-06 | 2 | Krita document resolution | 300 ppi | Krita's default; the game ignores it |

---

## 7. Phase log

| Phase | Finished | Tag | Version | Notes |
| --- | --- | --- | --- | --- |
| 0 | 1 Nov 2026 | `phase-0` | 0.0.2 | Laptop, Edge at localhost (31 Oct 2026): 48.3 fps, 19.8 ms average over the last 60 detections, GPU delegate, video 640 × 480. The first camera start failed once with `NotReadableError: Could not start video source`; Try again worked. Laptop, installed app from GitHub Pages: online 60.0 fps, 12.3 ms, GPU, 640 × 480; offline (Wi-Fi off) 38.4 fps, 24.9 ms, GPU, 640 × 480. Offline it opened and tracked hands, but the camera and the first landmarks took a long time to appear, and the page lagged just before. Laptop, installed app, version 0.0.2 with the worker: 36.9 fps, 18.3 ms, GPU (worker), 640 × 480. iPad, Home Screen app: every check passed with versions 0.0.1 and 0.0.2, including offline; its readouts weren't measured (§3). |
| 1 | 6 Nov 2026 | `phase-1` | 0.1.2 | Laptop, Edge: every check confirmed, with the moods steps run on their own on 6 Nov 2026, using Set. iPad, Home Screen app, version 0.1.1: the meter boxes put the old number back, because the panel's refresh overwrote a box once it lost focus and only Enter worked; fixed in 0.1.2, which also names each time button's group. Two iPad readings on 0.1.1 were off and their cause wasn't established: 72, 64, 76, 78, 100 after Away 2 h (exactly 16 hours away in total) and 80, 80, 80, 80, 90 after 10 min. The same steps gave the right numbers with real clicks in headless Edge, and the readings didn't come back. Daniella's first confirmation of the time controls was on v0.1.1. iPad, version 0.1.2, after a full close and reopen: the time controls and a meter box all matched. For Phase 2: `behaviour.js` ignores `cursor:hide` for now, so PLAN §6.3's No hand row (a held item floats back, the wand disappears) needs adding there, and Phase 2's build list doesn't name that file. |
| 2 | 26 Nov 2026 | `phase-2` | 0.2.1 | Laptop, Edge at localhost; laptop, installed app; iPad, Home Screen app, version 0.2.1: every check confirmed on 26 Nov 2026, each one on its own. iPad Try again: after Don't Allow, it asked again and the camera started. Recordings (kept on the laptop, D9): the first set on 8 Nov showed Daniella's taps are slow touches of 0.5 to 1.1 s, and that the plan's tap rule fired false taps while pointing, so the tap rule changed and two values were tuned (§3, §5); the passing set was recorded on 9 Nov. Detection on the laptop ran at 21 to 26 a second on 8 and 9 Nov, and 15 to 18 on 20 Nov. Twice the page ran stored old code because no server was running, once as version 0.0.1 and once with the old tap rule, which led to A12. Carried forward, set aside by Daniella on 20 Nov: fast swipes lose the hand. MediaPipe found it in 94% of frames with her face in view and 58% without, and never in the fast middle of a swipe, so a flinch comes only when a tracked swipe crosses the cat. Measuring speed across short gaps and testing whether a jump crosses the cat changed nothing on her recordings, so neither was made. To try later: Windows camera settings such as Automatic framing, detection speed in the Hands tab, and MediaPipe's confidence settings (PLAN §6.1). Also tried, not made: ending a point only after the 150 ms hold (one take went from 78% to 87% pointing; the passing take reaches 84%), as the wand can blink when the finger angles towards the camera. For Phase 3: a hand in view sends `cursor:move` with every small movement, so it always "moved last", which matters for look at cursor. |
| 3 | — | — | — | |
| 4 | — | — | — | |
| 5 | — | — | — | |
| 6 | — | — | — | |
