import { attachStream } from './stream.js?v=7';

const vocalStart=38.53;
const $ = id => document.getElementById(id);
const format = seconds => Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0');

// Use the recording's clock for everything, including seeks, stalls and repeats.
function lyrics(text) {
  const rows=[{at:0,label:'圣诞结',type:'title'}];

  const timed=/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.+)$/;
  for (const line of text.split(/\r?\n/)) {
    const match=timed.exec(line.trim());
    if (!match) continue;
    const [,minutes,seconds,label]=match;
    const at=Number(minutes)*60+Number(seconds);
    if (label.startsWith('圣诞结 -') || /^(词|曲|编曲)[：:]/.test(label)) continue;
    const last=rows.at(-1);
    if (!last.type && at-last.at>12) {
      rows.push({at:last.at+7,label:'· · ·',type:'instrumental'});
    }
    rows.push({at,label});
  }
  if (!rows.some(row=>!row.type)) throw Error('No timecodes');
  rows.push({at:rows.at(-1).at+15,label:'Merry Christmas',type:'title'});
  const lines=$('lines');
  // Keep neighboring lines available where the song wraps.
  const edge=12;
  const tape=[...rows.slice(-edge),...rows,...rows.slice(0,edge)].map(row=>{
    const p=document.createElement('p');
    p.textContent=row.label;
    if (/^[a-z]/i.test(row.label)) p.lang='en';
    if (row.type) p.classList.add(row.type);
    return p;
  });
  lines.replaceChildren(...tape);
  let current=-1;
  return time=>{
    let i=rows.length-1;
    while (i>0 && rows[i].at>time) i--;
    const center=edge+Math.max(1,i);
    if (center===current) return;
    lines.style.setProperty('--index',center);
    lines.classList.toggle('jump',current===-1 || Math.abs(current-center)>1);
    tape.forEach((line,index)=>{
      const distance=Math.abs(index-center);
      line.classList.toggle('current',!distance);
      line.classList.toggle('near',distance===1);
      line.classList.toggle('far',distance===2);
      line.setAttribute('aria-hidden',String(distance>0));
    });
    current=center;
  };
}

export function setupMusic(notify) {
  const track=$('track'), sound=$('sound'), seek=$('seek'), elapsed=$('elapsed');
  const player=$('player'), timeline=seek.closest('.timeline'), words=$('words');
  let display=()=>{}, last=-1;
  const startup=new AbortController();
  const main=document.querySelector('main'), mute=$('mute');
  const stream=attachStream(track);
  let pointer=null, preview=null, waitTimer;

  function paint() {
    const t=preview ?? stream.time();
    if (!Number.isFinite(t)) return;
    main.classList.toggle('instrumental',t<vocalStart);
    display(t);
    const tenth=Math.floor(t*10);
    if (tenth===last) return;
    last=tenth;
    const total=Number(seek.max);
    if (pointer===null) seek.value=t;
    timeline.style.setProperty('--played',100*t/total+'%');
    const clock=format(t);
    if (elapsed.textContent!==clock) elapsed.textContent=clock;
    seek.setAttribute('aria-valuetext',clock+' / '+format(total));
  }
  fetch('assets/christmas.lrc')
    .then(response=>{if (!response.ok) throw Error('Missing LRC');return response.text();})
    .then(text=>{display=lyrics(text);last=-1;paint();})
    .catch(()=>notify('歌词未载入，音乐仍可播放'));

  function playback() {
    const on=!track.paused && !track.error;
    sound.setAttribute('aria-pressed',String(on));
    sound.title=on?'暂停《圣诞结》':'播放《圣诞结》';
    sound.setAttribute('aria-label',sound.title);
    const waiting=on && (track.seeking || track.readyState<3);
    player.classList.toggle('audible',on && !waiting);
    if (!waiting) {
      clearTimeout(waitTimer);
      waitTimer=null;
      sound.removeAttribute('aria-busy');
      $('loading').textContent='';
    } else if (!waitTimer) {
      waitTimer=setTimeout(()=>{
        sound.setAttribute('aria-busy','true');
        $('loading').textContent='缓冲中';
      },350);
    }
  }
  async function play(automatic=false) {
    try {
      if (track.error) stream.retry();
      await track.play();
      return true;
    } catch(error) {
      if (error.name==='AbortError') return false;
      playback();
      if (!(automatic && error.name==='NotAllowedError')) notify('音乐暂时无法播放，轻点播放键重试');
      return false;
    }
  }
  track.addEventListener('durationchange',()=>{
    if (!Number.isFinite(track.duration) || track.duration<=0) return;
    seek.max=track.duration;
    $('total').textContent=format(track.duration);
    last=-1;
    paint();
  });
  for (const event of ['play','pause','playing','waiting','seeking','seeked','canplay','error']) {
    track.addEventListener(event,playback);
  }
  for (const event of ['seeked','timeupdate','loadedmetadata']) track.addEventListener(event,paint);
  sound.onclick=()=>{
    if (track.paused || track.error) play();
    else {
      startup.abort();
      track.autoplay=false;
      track.pause();
    }
  };
  function volume() {
    mute.setAttribute('aria-pressed',String(track.muted));
    mute.title=track.muted?'取消静音':'静音';
    mute.setAttribute('aria-label',mute.title);
  }
  mute.onclick=()=>{track.muted=!track.muted;volume();};
  track.addEventListener('volumechange',volume);
  volume();

  // Moving the thumb previews the timestamp and lyric only. The release
  // commits one seek and retains the user gesture needed to start playback.
  function jump(target) {
    pointer=null;
    preview=null;
    if (track.error) stream.retry();
    stream.seek(target);
    last=-1;
    paint();
    return play();
  }
  function finish() {
    pointer=null;
    if (preview!==null) jump(preview);
  }
  seek.addEventListener('pointerdown',e=>{
    if (e.isPrimary && e.button===0) pointer=e.pointerId;
  });
  seek.addEventListener('input',()=>{
    preview=Number(seek.value);
    paint();
    if (pointer===null) finish();
  });
  window.addEventListener('pointerup',e=>{if (e.pointerId===pointer) finish();});
  window.addEventListener('pointercancel',e=>{if (e.pointerId===pointer) finish();});
  seek.addEventListener('blur',finish);
  words.onclick=()=>{
    const panel=$('lyrics');
    panel.hidden=!panel.hidden;
    words.setAttribute('aria-pressed',String(!panel.hidden));
    words.title=panel.hidden?'显示歌词':'隐藏歌词';
    words.setAttribute('aria-label',words.title);
  };
  // An autoplay denial should never require a separate "enable" step.
  // Use the first normal interaction, and retire every retry on success.
  const options={capture:true,signal:startup.signal};
  track.addEventListener('playing',()=>startup.abort(),options);
  function unlock(e) {
    if (!e.isTrusted || !track.paused || e.target.closest?.('#sound,#mute,#seek,#replay')) return;
    if (e.type==='pointerdown' && e.pointerType!=='mouse') return;
    if (e.type==='keydown' && (e.repeat || e.metaKey || e.altKey || e.ctrlKey)) return;
    play(true);
  }
  for (const event of ['pointerdown','pointerup','touchend','click','keydown']) {
    document.addEventListener(event,unlock,options);
  }
  // A background tab can become eligible when it first comes to the front.
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden && track.paused) play(true);
  },options);
  paint.play=()=>play();
  paint.restart=()=>jump(0);
  paint();
  play(true);
  return paint;
}
