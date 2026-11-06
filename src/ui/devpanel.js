// The developer panel (A4): the Time, Meters, Hands and Save tabs. The Errors
// tab is the error log (A6). errorlog.js fills it, opens the panel after 5 taps
// on the version label and closes it, so the panel and its Errors tab still work
// if the game fails to load (DECISIONS §3).
//
// game is main.js's set of developer controls: awayFor, inAppFor, setSpeed,
// speed, clockBack, setMeter, resetMeters, setAsleep, resetSave,
// enableDevMode, save (the current save), hands (the hand input), cameraOn and
// drawRate.

const METERS = [
  ['hunger', 'Hunger'],
  ['thirst', 'Thirst'],
  ['fun', 'Fun'],
  ['affection', 'Affection'],
  ['energy', 'Energy'],
];

export function createDevPanel({ game, cfg }) {
  const $ = (id) => document.getElementById(id);
  const panel = $('devpanel');
  const tabs = [...panel.querySelectorAll('[role="tab"]')];
  const speedButtons = [];
  const meterInputs = new Map();
  const handsReadout = preBlock();
  const tapList = preBlock();
  const takeNote = document.createElement('p');
  let take = null; // the recording under way: { file, phase, until }
  let recordButton = null;
  let ratesShownAt = -Infinity;
  let ratesText = [];
  let wasOpen = false;

  buildTime($('devpanel-time'));
  buildMeters($('devpanel-meters'));
  buildHands($('devpanel-hands'));
  buildSave($('devpanel-save'));
  for (const tab of tabs) tab.addEventListener('click', () => select(tab.dataset.tab));
  select('time');

  return {
    // Called every frame; an open panel follows the save as it changes.
    update() {
      const open = panel.open;
      // Opening the panel turns on developer mode (DECISIONS §3).
      if (open && !wasOpen) game.enableDevMode();
      wasOpen = open;
      followTake(); // a recording carries on even if the panel closes
      if (open) refresh();
    },
  };

  function select(name) {
    for (const tab of tabs) {
      const selected = tab.dataset.tab === name;
      tab.setAttribute('aria-selected', String(selected));
      $(tab.getAttribute('aria-controls')).hidden = !selected;
    }
    refresh();
  }

  function buildTime(section) {
    const { awayFor, inAppFor, speeds, clockBackMs } = cfg.devPanel;
    // The note repeats the meters, which the open panel can cover on a narrow screen.
    const note = status();
    const done = (text) => {
      const { hunger, thirst, fun, affection, energy } = game.save.needs;
      note.textContent = `Done: ${text}. Hunger ${hunger}, thirst ${thirst}, fun ${fun}, `
        + `affection ${affection}, energy ${energy}.`;
      refresh();
    };
    group(section, 'Away for', 'Catch-up at away rates. Relaxed mode freezes the needs.',
      awayFor.map((ms) => button(`Away ${durationLabel(ms)}`, () => {
        game.awayFor(ms);
        done(`away for ${durationLabel(ms)}`);
      })));
    group(section, 'In app for', 'One in-app tick for the whole time, with the cat as it is now.',
      inAppFor.map((ms) => button(`In app ${durationLabel(ms)}`, () => {
        game.inAppFor(ms);
        done(`in app for ${durationLabel(ms)}`);
      })));
    group(section, 'Speed', 'Pause stops game time; touch still works.',
      speeds.map((speed) => {
        const element = button(speed === 0 ? 'Pause' : `${speed}×`, () => {
          game.setSpeed(speed);
          done(speed === 0 ? 'paused' : `speed ${speed}×`);
        });
        speedButtons.push([speed, element]);
        return element;
      }));
    group(section, 'Clock', 'Moves the game clock back. Nothing should change.', [
      button(`Clock back ${durationLabel(clockBackMs)}`, () => {
        game.clockBack(clockBackMs);
        done(`clock back ${durationLabel(clockBackMs)}`);
      }),
    ]);
    section.append(note);
  }

  function buildMeters(section) {
    const note = status();
    const list = document.createElement('div');
    list.className = 'devpanel-meters';
    for (const [key, label] of METERS) {
      const row = document.createElement('div');
      row.className = 'devpanel-row';
      const input = document.createElement('input');
      input.type = 'number';
      input.min = '0';
      input.max = '100';
      input.step = '1';
      input.inputMode = 'numeric';
      input.id = `devpanel-meter-${key}`;
      const name = document.createElement('label');
      name.htmlFor = input.id;
      name.textContent = label;
      const set = () => {
        const value = Math.round(Number(input.value));
        if (!Number.isFinite(value) || input.value === '') return;
        const clamped = Math.min(100, Math.max(0, value));
        game.setMeter(key, clamped);
        note.textContent = `Done: ${label.toLowerCase()} set to ${clamped}.`;
        refresh();
      };
      // 'change' fires as typing ends, however it ends: Enter, Done on the iPad
      // keyboard, or a press on Set, which takes the focus before its click
      // lands. Applying the number then stops refresh() putting the old one back.
      input.addEventListener('change', set);
      input.addEventListener('keydown', (event) => {
        if (event.key === 'Enter') input.blur();
      });
      row.append(name, input, button('Set', () => {
        set();
        input.blur();
      }));
      list.append(row);
      meterInputs.set(key, input);
    }
    section.append(list);
    const actions = (text, run) => button(text, () => {
      run();
      note.textContent = `Done: ${text.toLowerCase()}.`;
      refresh();
    });
    group(section, 'Start again', 'Start values are 80, 80, 80, 80 and 90, with every progress at 0 and the cat awake.', [
      actions('Reset meters to start values', () => game.resetMeters()),
    ]);
    group(section, 'Sleep', null, [
      actions('Set asleep', () => game.setAsleep(true)),
      actions('Set awake', () => game.setAsleep(false)),
    ]);
    section.append(note);
  }

  // PLAN §6.8: live readings, a tap log, a slider for every threshold, and the
  // recorder.
  function buildHands(section) {
    const note = status();
    const heading = (text) => {
      const element = document.createElement('h3');
      element.textContent = text;
      return element;
    };
    section.append(heading('Readings'), handsReadout);
    section.append(heading('Taps, newest first'), tapList);
    const taps = document.createElement('div');
    taps.className = 'devpanel-buttons';
    taps.append(button('Clear taps', () => game.hands.clearTaps()));
    section.append(taps);
    buildRecorder(section);
    section.append(heading('Thresholds'));
    const hint = document.createElement('p');
    hint.className = 'devpanel-hint';
    hint.textContent = 'Changes apply at once and last until a reload. Copy JSON keeps them: paste it to Claude Code.';
    section.append(hint);
    let group = null;
    for (const slider of cfg.devPanel.sliders) {
      if (slider.group !== group) {
        group = slider.group;
        const title = document.createElement('strong');
        title.textContent = group;
        const line = document.createElement('p');
        line.className = 'devpanel-hint';
        line.append(title);
        section.append(line);
      }
      section.append(buildSlider(slider));
    }
    const copyBox = preBlock();
    copyBox.hidden = true;
    const row = document.createElement('div');
    row.className = 'devpanel-buttons';
    row.append(button('Copy JSON', () => copyJson(copyBox, note)));
    section.append(row, copyBox, note);
  }

  function buildSlider({ path, label, min, max, step }) {
    const row = document.createElement('div');
    row.className = 'devpanel-slider';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.id = `devpanel-slider-${path.replaceAll('.', '-')}`;
    input.value = String(readPath(cfg, path));
    const name = document.createElement('label');
    name.htmlFor = input.id;
    name.textContent = label;
    const value = document.createElement('output');
    value.htmlFor = input.id;
    const places = (String(step).split('.')[1] ?? '').length;
    const show = () => {
      value.textContent = readPath(cfg, path).toFixed(places);
    };
    input.addEventListener('input', () => {
      writePath(cfg, path, Number(input.value));
      show();
    });
    show();
    row.append(name, value, input);
    return row;
  }

  function copyJson(box, note) {
    const { gestures, behaviour: { strokeSpeed } } = cfg;
    const text = JSON.stringify({ gestures, behaviour: { strokeSpeed } }, null, 2);
    box.textContent = text;
    navigator.clipboard.writeText(text).then(
      () => {
        box.hidden = true;
        note.textContent = 'Copied.';
      },
      () => {
        // The Clipboard API is missing or was refused: select the text instead.
        box.hidden = false;
        const range = document.createRange();
        range.selectNodeContents(box);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        note.textContent = "Couldn't copy automatically. The text is selected: press Ctrl+C, or tap Copy in the iPad's menu.";
      },
    );
  }

  // The recorder (PLAN §6.8, A11): pick the recording, so the file gets its
  // exact name, then a countdown to get into position, then 10 s. Numbers only,
  // never images.
  function buildRecorder(section) {
    const { files } = cfg.devPanel.recording;
    const title = document.createElement('h3');
    title.textContent = 'Record';
    const hint = document.createElement('p');
    hint.className = 'devpanel-hint';
    hint.textContent = 'Saves landmark numbers only, never pictures. The file goes to your Downloads folder.';
    const choice = document.createElement('select');
    choice.id = 'devpanel-recording';
    choice.setAttribute('aria-label', 'Which recording');
    for (const file of files) choice.add(new Option(file, file));
    recordButton = button('Record', () => startTake(choice.value));
    const row = document.createElement('div');
    row.className = 'devpanel-buttons';
    row.append(choice, recordButton);
    takeNote.className = 'devpanel-take';
    takeNote.setAttribute('role', 'status');
    section.append(title, hint, row, takeNote);
  }

  function startTake(file) {
    if (!game.cameraOn()) {
      takeNote.textContent = 'Turn the camera on first.';
      return;
    }
    take = { file, phase: 'countdown', until: performance.now() + cfg.devPanel.recording.countdownMs };
    recordButton.disabled = true;
  }

  // Runs the countdown and the recording from the browser's own time, so Pause
  // and 60× never change them.
  function followTake() {
    if (!take) return;
    const now = performance.now();
    const left = Math.max(0, Math.ceil((take.until - now) / 1000));
    if (take.phase === 'countdown') {
      if (!game.cameraOn()) {
        endTake('The camera went off, so nothing was recorded.');
      } else if (now >= take.until) {
        const { lengthMs } = cfg.devPanel.recording;
        take = { ...take, phase: 'recording', until: now + lengthMs };
        game.hands.record(lengthMs, finishTake);
      } else {
        showTake(`Get ready: ${left}`);
      }
    } else {
      showTake(`Recording: ${left} s left`);
    }
  }

  function showTake(text) {
    if (takeNote.textContent !== text) takeNote.textContent = text;
  }

  function endTake(text) {
    take = null;
    recordButton.disabled = false;
    takeNote.textContent = text;
  }

  function finishTake(recording) {
    if (!recording) {
      endTake('The camera went off, so nothing was saved.');
      return;
    }
    const { file } = take;
    const seen = recording.frames.filter(({ hand }) => hand !== null).length;
    download(file, JSON.stringify(recording));
    endTake(`Saved ${file}: ${recording.frames.length} frames, ${seen} with a hand.`);
  }

  // The pose and distances are live, for tuning; the rates change twice a
  // second, so they can be read.
  function handsReadoutText() {
    const { readings, pose, stats, delegate, video } = game.hands.readout;
    const lines = [`Pose: ${pose}`];
    if (readings) {
      const { s, distances } = readings;
      lines.push(`s: ${s.toFixed(1)} px`);
      for (const finger of ['index', 'middle', 'ring', 'pinky']) {
        lines.push(`Thumb to ${finger}: ${distances[finger].toFixed(2)} s`);
      }
    }
    const now = performance.now();
    if (now - ratesShownAt >= cfg.readoutsEveryMs) {
      ratesShownAt = now;
      const measured = stats && stats.count > 1;
      ratesText = [
        `Detection: ${measured ? `${stats.time.toFixed(1)} ms, ${stats.rate.toFixed(1)} fps` : '–'}`,
        `Drawing: ${game.drawRate().toFixed(1)} fps`,
      ];
    }
    lines.push(...ratesText);
    lines.push(`Delegate: ${delegate}`);
    lines.push(`Video: ${video.width ? `${video.width} × ${video.height}` : '–'}`);
    return lines.join('\n');
  }

  function buildSave(section) {
    const json = document.createElement('pre');
    json.className = 'devpanel-json';
    json.id = 'devpanel-save-json';
    const confirm = document.createElement('div');
    confirm.className = 'devpanel-confirm';
    confirm.hidden = true;
    const question = document.createElement('p');
    question.textContent = 'Reset the save? This replaces the cat with a new one, and can’t be undone.';
    const ask = button('Reset save…', () => {
      confirm.hidden = false;
      ask.hidden = true;
    });
    const close = () => {
      confirm.hidden = true;
      ask.hidden = false;
    };
    confirm.append(question, button('Reset', () => {
      game.resetSave();
      close();
      refresh();
    }), button('Cancel', close));
    section.append(json, ask, confirm);
  }

  // Re-reads the save into the panel, changing the page only where a value
  // changed. An input being typed into is left alone.
  function refresh() {
    const { save } = game;
    for (const [key, input] of meterInputs) {
      const value = String(save.needs[key]);
      if (document.activeElement !== input && input.value !== value) input.value = value;
    }
    for (const [speed, element] of speedButtons) {
      const pressed = String(game.speed() === speed);
      if (element.getAttribute('aria-pressed') !== pressed) element.setAttribute('aria-pressed', pressed);
    }
    const json = $('devpanel-save-json');
    if (!$('devpanel-save').hidden) {
      const text = JSON.stringify(save, null, 2);
      if (json.textContent !== text) json.textContent = text;
    }
    if (!$('devpanel-hands').hidden) {
      const readout = handsReadoutText();
      if (handsReadout.textContent !== readout) handsReadout.textContent = readout;
      const { taps } = game.hands.readout;
      const log = taps.map(({ finger, count }) => `${finger} ${count}`).reverse().join('\n') || 'No taps yet.';
      if (tapList.textContent !== log) tapList.textContent = log;
    }
  }
}

// config paths such as 'gestures.tap.start'.
function readPath(object, path) {
  return path.split('.').reduce((value, key) => value[key], object);
}

function writePath(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  keys.reduce((inner, key) => inner[key], object)[last] = value;
}

function preBlock() {
  const element = document.createElement('pre');
  element.className = 'devpanel-json';
  return element;
}

// Saves a file through a download link. It never navigates, so the URL doesn't
// change (PLAN §4.5 rule 3).
function download(name, text) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

function group(section, title, hint, buttons) {
  const heading = document.createElement('h3');
  heading.textContent = title;
  section.append(heading);
  if (hint) {
    const text = document.createElement('p');
    text.className = 'devpanel-hint';
    text.textContent = hint;
    section.append(text);
  }
  const row = document.createElement('div');
  row.className = 'devpanel-buttons';
  row.append(...buttons);
  section.append(row);
}

function button(text, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.addEventListener('click', onClick);
  return element;
}

function status() {
  const note = document.createElement('p');
  note.className = 'devpanel-note';
  note.setAttribute('role', 'status');
  return note;
}

// 600000 → "10 min", 7200000 → "2 h", 86400000 → "1 day".
function durationLabel(ms) {
  const minutes = ms / 60_000;
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  if (hours < 24) return `${hours} h`;
  const days = hours / 24;
  return days === 1 ? '1 day' : `${days} days`;
}
