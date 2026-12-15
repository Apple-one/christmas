import { attachStream } from './stream.js';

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
  // Duplicate just the edges so there are always lines above and below the
  // active verse, even during the opening piano and across the loop point.
  const edge=12;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tape=[...rows.slice(-edge),...rows,...rows.slice(0,edge)].map(row=>{
    const p=document.createElement('p');
    p.textContent=row.label;
    if (/^[a-z]/i.test(row.label)) p.lang='en';
    if (row.type) p.classList.add(row.type);
    return p;
  });
  lines.replaceChildren(...tape);
  let current=-1, leading=false;
  return time=>{
    let i=rows.length-1;
    while (i>0 && rows[i].at>time) i--;
    const intro=i===0;
    // During the instrumental lead-in the lyrics drift, then lock to the vocal.
    const position=intro ? (reduced.matches?1:-5+6*time/rows[1].at) : i;
    const center=edge+Math.round(position);
    if (center!==current || intro || leading) {
      leading=intro;
      lines.style.setProperty('--index',edge+position);
      lines.classList.toggle('intro',intro);
      lines.classList.toggle('jump',current===-1 || Math.abs(current-center)>1);
    }
    if (center===current) return;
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
  let display=()=>{}, last=-1, startOnTap=true;
  let dragging=false, preview=null, waitTimer;

  function paint() {
    const t=preview ?? track.currentTime;
    if (!Number.isFinite(t)) return;
    const tenth=Math.floor(t*10);
    if (tenth===last) return;
    last=tenth;
    display(t);
    const total=Number(seek.max);
    if (!dragging) seek.value=t;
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
    if (on) startOnTap=false;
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
  function play(automatic=false) {
    if (!automatic) startOnTap=false;
    if (track.error) track.load();
    track.play().catch(error=>{
      if (error.name==='AbortError') return;
      playback();
      if (automatic && error.name==='NotAllowedError') return;
      notify('音乐暂时无法播放，轻点播放键重试');
    });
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
  track.addEventListener('seeked',paint);
  sound.onclick=()=>{
    startOnTap=false;
    if (track.paused || track.error) play();
    else track.pause();
  };

  // Moving the thumb previews the timestamp and lyric only. A drag, however
  // long, submits a single media seek when the user releases the thumb.
  function finish() {
    dragging=false;
    if (preview===null) return;
    const target=preview;
    preview=null;
    if (startOnTap || track.error) play();
    track.currentTime=target;
    paint();
  }
  seek.addEventListener('pointerdown',e=>{
    if (e.isPrimary && e.button===0) dragging=true;
  });
  seek.addEventListener('input',()=>{
    preview=Number(seek.value);
    paint();
    if (!dragging) finish();
  });
  window.addEventListener('pointerup',e=>{if (dragging && e.isPrimary) finish();});
  window.addEventListener('pointercancel',e=>{if (dragging && e.isPrimary) finish();});
  seek.addEventListener('blur',finish);
  words.onclick=()=>{
    const panel=$('lyrics');
    panel.hidden=!panel.hidden;
    words.setAttribute('aria-pressed',String(!panel.hidden));
    words.title=panel.hidden?'显示歌词':'隐藏歌词';
    words.setAttribute('aria-label',words.title);
  };
  const unlock=()=>{if (startOnTap && track.paused) play();};
  for (const id of ['tree','colors','spread','show','unbox']) {
    $(id).addEventListener('click',unlock,{once:true});
  }
  attachStream(track);
  play(true);
  return paint;
}
