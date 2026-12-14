// A music-box arrangement of the traditional "We Wish You a Merry Christmas".
// Durations are measured in eighth notes. The lower part plays broken chords.
const score = [
  [0, [67,2]],
  [48,[72,2,72,1,74,1,72,1,71,1]], [53,[69,2,69,2,69,2]],
  [50,[74,2,74,1,76,1,74,1,72,1]], [43,[71,2,67,2,67,2]],
  [52,[76,2,76,1,77,1,76,1,74,1]], [45,[72,2,69,2,67,1,67,1]],
  [53,[69,2,74,2,71,2]], [48,[72,4,67,2]],
  [48,[72,2,72,2,72,2]], [43,[71,4,71,2]],
  [45,[72,2,71,2,69,2]], [43,[67,4,67,2]],
  [48,[76,2,74,2,72,2]], [53,[79,2,67,2,67,1,67,1]],
  [43,[69,2,74,2,71,2]], [48,[72,6]]
];
const eighth=.246;

export class Music {
  active=false;
  setup() {
    const audio = this.context = new (window.AudioContext || window.webkitAudioContext)();
    const out=this.output=audio.createGain();
    out.gain.value=.0001;
    out.connect(audio.destination);
    const delay=audio.createDelay();
    delay.delayTime.value=eighth*1.5;
    const echo=audio.createGain();
    echo.gain.value=.17;
    const filter=audio.createBiquadFilter();
    filter.frequency.value=2850;
    out.connect(delay).connect(filter).connect(echo).connect(audio.destination);
    echo.connect(delay);
  }
  note(pitch,at,duration,level,bright=true) {
    const audio=this.context, freq=440*2**((pitch-69)/12);
    const partials=bright ? [[1,1],[2.002,.28],[3.008,.092],[5.01,.039]] : [[1,1],[2,.19]];
    for(const [multiple,strength] of partials) {
      const osc=audio.createOscillator(), env=audio.createGain();
      osc.frequency.value=freq*multiple;
      const end=at+duration/Math.sqrt(multiple);
      env.gain.setValueAtTime(0,at);
      env.gain.linearRampToValueAtTime(level*strength,at+.011);
      env.gain.exponentialRampToValueAtTime(.00006,end);
      osc.connect(env).connect(this.output);
      osc.start(at);
      osc.stop(end+.02);
    }
  }
  schedule() {
    const audio=this.context;
    while(this.next < audio.currentTime+.26) {
      const [root,bar]=score[this.bar];
      const at=this.next;
      if (root) {
        const third=[45,52].includes(root) ? 3 : 4;
        this.note(root,at,2.1,.076,false);
        this.note(root+7,at+eighth*2,1.45,.036,false);
        this.note(root+12+third,at+eighth*4,1.4,.032,false);
      }
      for (let i=0;i<bar.length;i+=2) {
        const n=bar[i], length=bar[i+1];
        this.note(n+12,this.next,1.48+length*.19,.061);
        this.note(n,this.next+.008,1.63,.036,false);
        this.next+=eighth*length;
      }
      this.bar=(this.bar+1)%score.length;
      if (this.bar===0) this.next+=eighth*2;
    }
  }
  async play() {
    if (!this.context) this.setup();
    await this.context.resume();
    if (this.active) return;
    this.active=true;
    this.output.gain.setTargetAtTime(.74,this.context.currentTime,.09);
    this.bar=0;
    this.next=this.context.currentTime+.04;
    this.schedule();
    this.timer=setInterval(()=>this.schedule(),110);
  }
  stop() {
    this.active=false;
    clearInterval(this.timer);
    this.output.gain.setTargetAtTime(.0001,this.context.currentTime,.035);
  }
  chime(big=false) {
    if (!this.active) return;
    const notes=big ? [72,79,84,88,91] : [79,84];
    notes.forEach((n,i)=>this.note(n,this.context.currentTime+.073*i,1.75,.035));
  }
}
