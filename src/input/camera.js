// Starts, stops and retries the camera (PLAN §6.6). The first start after each
// launch comes from a tap: main.js calls start() only from a button's click.
// After that the camera stops while the page is hidden or the settings switch
// is off, and restarts by itself on return if it was running. Frames are only
// shown and handed to the detector; they are never stored or sent.

export function createCamera({ video, constraints, startTimeoutMs, onChange }) {
  let state = 'off'; // off, starting, on or failed
  let stream = null;
  let attempt = 0; // raised by every start and release, so a late result from an older start is ignored
  let resumeOnShow = false;
  let resumeOnSwitch = false;
  let refusals = 0; // permission refusals in a row (see hud.js, cameraMessage)

  document.addEventListener('visibilitychange', onVisibilityChange);

  return {
    get state() {
      return state;
    },
    get refusals() {
      return refusals;
    },
    start,
    // The settings switch. Switching back on restarts the camera by itself only
    // if it was running; otherwise the Turn on camera button returns.
    switchOff() {
      resumeOnSwitch = isRunning() || resumeOnShow;
      resumeOnShow = false;
      release();
      setState('off');
    },
    switchOn() {
      if (resumeOnSwitch) start();
      resumeOnSwitch = false;
    },
  };

  function isRunning() {
    return state === 'starting' || state === 'on';
  }

  async function start() {
    if (isRunning()) return;
    const id = ++attempt;
    setState('starting');
    try {
      if (!navigator.mediaDevices) {
        throw new Error('No camera access here: the page must come from https:// or localhost');
      }
      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      if (id !== attempt) {
        stopTracks(newStream);
        return;
      }
      stream = newStream;
      // A stream that ends by itself, early or late, counts as a failure.
      // (Stopping a track ourselves doesn't fire 'ended'.)
      for (const track of stream.getTracks()) {
        track.addEventListener('ended', () => {
          if (id === attempt) fail(new Error('The camera stream ended'));
        });
      }
      video.muted = true;
      video.srcObject = stream;
      await Promise.all([video.play(), firstFrame()]);
      if (id === attempt) {
        refusals = 0;
        setState('on');
      }
    } catch (error) {
      if (id === attempt) fail(error);
    }
  }

  // Resolves once the video has a frame to show; fails if none arrives within
  // startTimeoutMs of the stream arriving, so time spent on the permission
  // prompt doesn't count.
  function firstFrame() {
    return new Promise((resolve, reject) => {
      const events = ['loadeddata', 'playing', 'resize'];
      const timer = setTimeout(() => {
        done(reject, new Error(`No camera frame within ${startTimeoutMs} ms`));
      }, startTimeoutMs);
      const check = () => {
        if (video.videoWidth > 0 && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) done(resolve);
      };
      function done(settle, value) {
        clearTimeout(timer);
        for (const name of events) video.removeEventListener(name, check);
        settle(value);
      }
      for (const name of events) video.addEventListener(name, check);
      check();
    });
  }

  function fail(error) {
    console.error('Camera failed:', error);
    // After Don't Allow the iPad usually won't ask again until the app is
    // reopened, so a second refusal in a row says how to get the prompt back.
    refusals = error?.name === 'NotAllowedError' ? refusals + 1 : 0;
    release();
    setState('failed');
  }

  // Stops every track and detaches the stream. Raising attempt makes a start
  // that is still in progress ignore its result.
  function release() {
    attempt += 1;
    if (stream) stopTracks(stream);
    stream = null;
    video.srcObject = null;
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      if (isRunning()) {
        release();
        resumeOnShow = true;
        setState('off');
      }
    } else if (resumeOnShow) {
      resumeOnShow = false;
      start();
    }
  }

  function setState(next) {
    state = next;
    onChange?.(next);
  }
}

function stopTracks(mediaStream) {
  for (const track of mediaStream.getTracks()) track.stop();
}

// iPadOS Safari calls itself a Mac, so a touch screen tells them apart. The
// recordings and the Try again message need to know.
export function isIPad() {
  const { userAgent, maxTouchPoints } = navigator;
  return /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}
