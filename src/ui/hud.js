// The heads-up display: five meter bars, the mood (PLAN §5.4), the Settings
// panel with the Live/Relaxed switch (D4), the camera and preview switches and
// the version, the camera button, and on-screen messages. The version label in
// the corner belongs to errorlog.js, so it works even if the game fails to load.

const METERS = [
  ['hunger', 'Hunger'],
  ['thirst', 'Thirst'],
  ['fun', 'Fun'],
  ['affection', 'Affection'],
  ['energy', 'Energy'],
];

// What the camera corner says (PLAN §6.6). After Don't Allow, the iPad usually
// won't ask again until the app is reopened, so a Try again that is refused as
// well says how to get the prompt back. A browser remembers a blocked camera
// across restarts, so on the laptop that answer would be wrong.
export function cameraMessage({ state, refusals, onIPad, startingTracking }) {
  if (state === 'starting') return 'Starting camera…';
  if (state === 'on') return startingTracking ? 'Starting hand tracking…' : '';
  if (state !== 'failed') return '';
  if (refusals < 2) return "Camera didn't start";
  return onIPad
    ? "Camera didn't start. To get the camera prompt back, close the app fully and open it again."
    : "Camera didn't start. The camera is blocked for this app: allow it in the browser's site settings, then tap Try again.";
}

export function createHud({ version, onModeChange, onCameraButton, onCameraSwitch, onPreviewSwitch }) {
  const $ = (id) => document.getElementById(id);
  const settings = $('settings');
  const moodText = $('mood');
  const cameraStatus = $('camera-status');
  const cameraButton = $('camera-button');
  const cameraRetry = $('camera-retry');
  const cameraSwitch = $('setting-camera');
  const previewSwitch = $('setting-preview');
  const modeInputs = [...document.querySelectorAll('input[name="mode"]')];
  const meters = new Map(METERS.map(([key, label]) => [key, addMeter(key, label)]));
  let shown = { mood: null, mode: null, cameraMessage: null };

  $('settings-version').textContent = `Version ${version}`;
  $('settings-button').addEventListener('click', () => settings.showModal());
  $('settings-close').addEventListener('click', () => settings.close());
  for (const input of modeInputs) {
    input.addEventListener('change', () => {
      if (input.checked) onModeChange(input.value);
    });
  }
  // Both are taps, which the first camera start after each launch needs
  // (PLAN §6.6).
  cameraButton.addEventListener('click', onCameraButton);
  cameraRetry.addEventListener('click', onCameraButton);
  cameraSwitch.addEventListener('change', () => onCameraSwitch(cameraSwitch.checked));
  previewSwitch.addEventListener('change', () => onPreviewSwitch(previewSwitch.checked));
  $('message-close').addEventListener('click', () => {
    $('message').hidden = true;
  });

  return {
    // needs, the mood's name and label, the lowest need, the needs mode, the
    // camera and the two switches; the page changes only where a value changed.
    update({ needs, mood, moodLabel, lowest, mode, camera, cameraOn, previewOn }) {
      const low = mood === 'attention' || mood === 'urgent';
      for (const [key, meter] of meters) {
        const value = needs[key];
        if (meter.value !== value) {
          meter.value = value;
          meter.number.textContent = String(value);
          meter.fill.style.width = `${value}%`;
          meter.bar.setAttribute('aria-valuenow', String(value));
        }
        // The lowest need pulses below 30 (PLAN §5.4); the mood label names it too.
        meter.row.classList.toggle('low', low && key === lowest);
      }
      if (shown.mood !== moodLabel) {
        shown.mood = moodLabel;
        moodText.textContent = `Mood: ${moodLabel}`;
      }
      if (shown.mode !== mode) {
        shown.mode = mode;
        for (const input of modeInputs) input.checked = input.value === mode;
      }
      if (cameraSwitch.checked !== cameraOn) cameraSwitch.checked = cameraOn;
      if (previewSwitch.checked !== previewOn) previewSwitch.checked = previewOn;
      showCamera(camera, cameraOn);
    },
    showMessage(text) {
      $('message-text').textContent = text;
      $('message').hidden = false;
    },
  };

  // With the switch off there is no camera button (PLAN §4.7).
  function showCamera(camera, switchOn) {
    const offerStart = switchOn && camera.state === 'off';
    if (cameraButton.hidden === offerStart) cameraButton.hidden = !offerStart;
    const offerRetry = camera.state === 'failed';
    if (cameraRetry.hidden === offerRetry) cameraRetry.hidden = !offerRetry;
    const message = cameraMessage(camera);
    if (shown.cameraMessage !== message) {
      shown.cameraMessage = message;
      cameraStatus.textContent = message;
      cameraStatus.hidden = message === '';
    }
  }

  function addMeter(key, label) {
    const row = document.createElement('div');
    row.className = 'meter';
    const name = document.createElement('span');
    name.className = 'meter-label';
    name.textContent = label;
    const number = document.createElement('span');
    number.className = 'meter-number';
    const bar = document.createElement('span');
    bar.className = 'meter-bar';
    bar.setAttribute('role', 'meter');
    bar.setAttribute('aria-label', label);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    const fill = document.createElement('span');
    fill.className = 'meter-fill';
    bar.append(fill);
    row.append(name, number, bar);
    $('meters').append(row);
    return { row, number, bar, fill, value: null };
  }
}
