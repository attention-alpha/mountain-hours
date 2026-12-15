// Six half-second takes per surface, interleaved left/right. See README for credits.
const bootSurfaces = ['grass', 'earth', 'gravel', 'rock', 'wood', 'sand', 'snow'];
function bootPlayer(ac, bank, output, random = Math.random) {
  const last = new Map();
  const level = [0.34, 0.36, 0.355, 0.35, 0.345, 0.345, 0.36];
  let count = 0,
    material = '';
  function play(surface, side, rain = 0, at = ac.currentTime) {
    const group = bootSurfaces.indexOf(surface);
    const key = surface + side;
    const previous = last.get(key);
    const take = previous === undefined ? Math.floor(random() * 3) : (previous + 1 + Math.floor(random() * 2)) % 3;
    last.set(key, take);
    const slot = 6 * group + take * 2 + Number(side > 0);
    const src = ac.createBufferSource(),
      filter = ac.createBiquadFilter(),
      volume = ac.createGain(),
      pan = ac.createStereoPanner();
    src.buffer = bank;
    const rate = 0.84 + 0.105 * random();
    src.playbackRate.value = rate;
    filter.type = 'lowpass';
    filter.frequency.value =
      [2450, 2670, 3120, 2470, 2780, 2700, 2880][group] * (1 - 0.37 * rain) * (0.89 + 0.11 * random());
    filter.Q.value = -3.2;
    pan.pan.value = side * (0.105 + 0.055 * random());
    const gain = level[group] * (0.908 + 0.149 * random());
    volume.gain.setValueAtTime(0, at);
    volume.gain.linearRampToValueAtTime(gain, at + 0.019);
    volume.gain.setValueAtTime(gain, at + 0.35);
    volume.gain.linearRampToValueAtTime(0, at + 0.49 / rate);
    src.connect(filter).connect(volume).connect(pan).connect(output);
    src.start(at, slot * 0.5, 0.5);
    // Short, low-passed sole contact beneath the scuff. Reuse the existing
    // wooden tread recordings so the weight of the boot is not pure hiss.
    if (surface !== 'wood') {
      const impact = ac.createBufferSource(),
        sole = ac.createBiquadFilter(),
        heel = ac.createGain();
      impact.buffer = bank;
      impact.playbackRate.value = rate * 0.89;
      sole.type = 'lowpass';
      sole.frequency.value = surface === 'snow' ? 164 : 224;
      sole.Q.value = -4;
      heel.gain.setValueAtTime(0, at);
      heel.gain.linearRampToValueAtTime(gain * (surface === 'rock' ? 0.58 : 0.396), at + 0.026);
      heel.gain.exponentialRampToValueAtTime(0.0001, at + 0.24);
      impact.connect(sole).connect(heel).connect(pan);
      impact.start(at, (24 + (slot % 6)) * 0.5, 0.23);
    }
    count++;
    material = surface;
  }
  return { play, status: () => ({ count, material }) };
}
