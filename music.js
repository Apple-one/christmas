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
    if (label.startsWith('圣诞结 -')) {
      rows.push({at,label:label.split(' - ')[1],type:'credit'});
      continue;
    }
    if (/^(词|曲|编曲)[：:]/.test(label)) {
      rows.push({at,label,type:'credit'});
      continue;
    }
    const last=rows.at(-1);
    if (last.type==='credit') {
      rows.push({at:last.at+4,label:'圣诞结',type:'title'});
    } else if (!last.type && at-last.at>12) {
      rows.push({at:last.at+7,label:'· · ·',type:'instrumental'});
    }
    rows.push({at,label});
  }
  if (!rows.some(row=>!row.type)) throw Error('No timecodes');
  rows.push({at:rows.at(-1).at+7,label:'Merry Christmas',type:'title'});
  const lines=$('lines');
  lines.replaceChildren(...rows.map(row=>{
    const p=row.el=document.createElement('p');
    p.textContent=row.label;
    if (row.type) p.classList.add(row.type);
    return p;
  }));
  let current=-1;
  return time=>{
    let i=rows.length-1;
    while (i>0 && rows[i].at>time) i--;
    if (i===current) return;
    const jump=current===-1 || Math.abs(current-i)>1;
    lines.classList.toggle('jump',jump);
    lines.style.setProperty('--index',i);
    rows.forEach((row,index)=>{
      const distance=Math.abs(index-i);
      row.el.classList.toggle('current',distance===0);
      row.el.classList.toggle('near',distance===1);
      row.el.classList.toggle('far',distance===2);
    });
    current=i;
  };
}

export function setupMusic(notify) {
  const track=$('track'), sound=$('sound'), seek=$('seek'), elapsed=$('elapsed');
  const words=$('words');
  let display=()=>{}, last=-1, startOnTap=true;
  function paint() {
    const t=track.currentTime;
    const tenth=Math.floor(t*10);
    if (tenth===last) return;
    last=tenth;
    display(t);
    const total=Number(seek.max);
    seek.value=t;
    seek.style.setProperty('--played',100*t/total+'%');
    const clock=format(t);
    if (elapsed.textContent!==clock) elapsed.textContent=clock;
    seek.setAttribute('aria-valuetext',clock+' / '+format(total));
  }
  fetch('assets/christmas.lrc')
    .then(response=>{if (!response.ok) throw Error('Missing LRC');return response.text();})
    .then(text=>{display=lyrics(text);display(track.currentTime);})
    .catch(()=>notify('歌词未载入，音乐仍可播放'));

  function playback() {
    const on=!track.paused;
    sound.setAttribute('aria-pressed',String(on));
    sound.title=on?'暂停《圣诞结》':'播放《圣诞结》';
    sound.setAttribute('aria-label',sound.title);
    $('player').classList.toggle('audible',on);
    if (on) startOnTap=false;
  }
  function play(automatic=false) {
    if (!automatic) startOnTap=false;
    track.play().catch(error=>{
      if (error.name==='AbortError') return;
      playback();
      if (automatic && error.name==='NotAllowedError') return;
      notify('音乐暂时无法播放，轻点播放键重试');
    });
  }
  track.addEventListener('loadedmetadata',()=>{
    if (Number.isFinite(track.duration)) seek.max=track.duration;
    last=-1;
    paint();
  });
  track.addEventListener('play',playback);
  track.addEventListener('pause',playback);
  track.addEventListener('playing',()=>sound.removeAttribute('aria-busy'));
  track.addEventListener('waiting',()=>sound.setAttribute('aria-busy','true'));
  track.addEventListener('pause',()=>sound.removeAttribute('aria-busy'));
  track.addEventListener('error',()=>{
    sound.removeAttribute('aria-busy');
    playback();
  });
  track.addEventListener('seeked',paint);
  sound.onclick=()=>{
    startOnTap=false;
    if (track.paused) play();
    else track.pause();
  };
  seek.oninput=()=>{
    const t=Number(seek.value);
    if (!track.readyState && startOnTap) play();
    track.currentTime=t;
    paint();
  };
  words.onclick=()=>{
    const panel=$('lyrics');
    panel.hidden=!panel.hidden;
    words.setAttribute('aria-pressed',String(!panel.hidden));
    words.title=panel.hidden?'显示歌词':'隐藏歌词';
    words.setAttribute('aria-label',words.title);
  };
  // A single deliberate interaction can unlock audio. Never override a pause.
  const unlock=()=>{if (startOnTap && track.paused) play();};
  for (const id of ['tree','colors','spread','show','unbox']) {
    $(id).addEventListener('click',unlock,{once:true});
  }
  play(true);
  return paint;
}
