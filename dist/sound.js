// All five recordings are bundled locally. Only request them after a gesture.
const files = {
  meow: 'assets/sounds/meow.mp3',
  chirp: 'assets/sounds/chirp.mp3',
  purr: 'assets/sounds/purr.mp3',
  fire: 'assets/sounds/fire.mp3',
  music: 'assets/sounds/music.mp3'
};

export class Sound {
  constructor(enabled = true) {
    this.enabled = !!enabled;
    this.voices = new Set();
    this.epoch = 0;
    document.addEventListener('visibilitychange', () => this.sync());
  }

  unlock() {
    if (!this.enabled || document.hidden) return;
    if (!this.ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      try { this.ctx = new Context(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain();
      this.master.gain.value = 0;
      this.master.connect(c.destination);
      this.noise = c.createBuffer(1, Math.ceil(c.sampleRate * .45), c.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      this.clips = {};
      for (const [name, url] of Object.entries(files)) {
        // An unavailable recording should never interrupt another sound or the game.
        this.clips[name] = fetch(window.__assets?.[url]??url).then(r => {
          if (r.ok) return r.arrayBuffer();
        }).then(data => data && c.decodeAudioData(data)).catch(() => null);
      }
      this.ambience('music', .29);
      this.ambience('fire', .19);
    }
    this.sync();
  }

  set(on) {
    this.enabled = !!on;
    if (this.enabled) this.unlock();
    else this.sync();
  }

  sync() {
    const c = this.ctx;
    if (!c) return;
    const on = this.enabled && !document.hidden;
    if (on === this.audible && (!on || c.state === 'running')) return;
    this.audible = on;
    clearTimeout(this.pauseTimer);
    this.master.gain.setTargetAtTime(on ? 1 : 0, c.currentTime, on ? .045 : .009);
    if (on) {
      // Resume synchronously in the gesture handler, even if a clip is still loading.
      c.resume().catch(() => {});
    } else {
      this.epoch++;
      for (const voice of this.voices) voice.stop(c.currentTime + (document.hidden ? 0 : .035));
      this.voices.clear();
      const pause = () => { if (!this.audible) c.suspend().catch(() => {}); };
      if (document.hidden) pause();
      else this.pauseTimer = setTimeout(pause, 55);
    }
  }

  async ambience(name, volume) {
    const buffer = await this.clips[name];
    if (!buffer) return;
    const c = this.ctx;
    const node = c.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    const level = c.createGain();
    node.connect(level).connect(this.master);
    level.gain.setValueAtTime(0, c.currentTime);
    level.gain.linearRampToValueAtTime(volume, c.currentTime + 1);
    node.start();
  }

  // Finite envelopes for both recorded and synthesized cues.
  cue(source, volume, length, { delay = 0, attack = .01, hold = 0, offset = 0, filter } = {}) {
    const c = this.ctx, t = c.currentTime + delay;
    const level = c.createGain();
    const out = filter ? source.connect(filter) : source;
    out.connect(level).connect(this.master);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(volume, t + attack);
    level.gain.setValueAtTime(volume, t + attack + hold);
    level.gain.exponentialRampToValueAtTime(.0001, t + length);
    this.voices.add(source);
    source.addEventListener('ended', () => this.voices.delete(source), { once: true });
    if (offset) source.start(t, offset);
    else source.start(t);
    source.stop(t + length + .005);
  }

  rustle(hz, endHz, volume, length, attack, delay = 0) {
    const c = this.ctx;
    const source = c.createBufferSource();
    source.buffer = this.noise;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = .8;
    filter.frequency.setValueAtTime(hz, c.currentTime + delay);
    filter.frequency.exponentialRampToValueAtTime(endHz, c.currentTime + delay + length);
    this.cue(source, volume, length, { delay, attack, filter, offset: Math.random() * .1 });
  }

  play(name, id = 0) {
    if (!this.audible || !this.enabled || document.hidden) return;
    const c = this.ctx;
    switch (name) {
      case 'throw':
        this.rustle(400, 2100, .115, .28, .08);
        break;
      case 'miss': {
        this.rustle(570, 130, .15, .16, .005);
        const thump = c.createOscillator();
        thump.frequency.setValueAtTime(175, c.currentTime);
        thump.frequency.exponentialRampToValueAtTime(72, c.currentTime + .115);
        this.cue(thump, .067, .21, { attack: .004 });
        break;
      }
      case 'page':
        this.rustle(900, 5500, .065, .18, .043);
        this.rustle(3900, 850, .035, .15, .022, .095);
        break;
      case 'win':
        // One shimmering sleigh-bell flourish, with inharmonic overtones.
        [1160, 1732, 2310, 2830, 3224, 4082, 4693].forEach((hz, i) => {
          const bell = c.createOscillator();
          bell.frequency.value = hz;
          this.cue(bell, .025 / (1 + i * .33), 1.3 - i * .09, { delay: (i % 3) * .065, attack: .006 });
        });
        break;
      case 'hit':
      case 'hint':
      case 'purr': {
        const epoch = this.epoch, at = performance.now();
        const purr = name === 'purr', hint = name === 'hint';
        const key = purr ? 'purr' : (hint || id % 2 ? 'chirp' : 'meow');
        this.clips[key].then(buffer => {
          if (!buffer || !this.audible || epoch !== this.epoch || performance.now() - at > 750) return;
          const voice = c.createBufferSource();
          voice.buffer = buffer;
          const variation = ((Number(id) || 0) * 7 % 16) / 15;
          const rate = hint ? 1.26 : purr ? .94 + variation * .12 : .87 + variation * .33;
          voice.playbackRate.value = rate;
          if (purr) this.cue(voice, .64, 3.16, { attack: .2, hold: 2, offset: 1.43 });
          else this.cue(voice, hint ? .19 : .32, buffer.duration / rate, { hold: buffer.duration / rate - .08 });
        });
        break;
      }
    }
  }
}
