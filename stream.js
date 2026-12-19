// Embedded by tools/embed_intro.py. Start before styles, modules and the GPU.
// A single media element owns both the inline frames and every later segment.
(() => {
'use strict';
const type='audio/mp4; codecs="mp4a.40.2"';
const directory='assets/song/';
const playlist=directory+'fast.m3u8';
const hls='application/vnd.apple.mpegurl';

// The same recording at a fixed revision of this public repository. A separate
// host lets a slow Pages request keep running while another route is tried.
const raw='https://raw.githubusercontent.com/Apple-one/christmas/901570fb38cd5502255d848857a5d0230185fe21/';
let preferred='';

async function request(path,signal,urgent) {
  const controller=new AbortController();
  const first=preferred, second=first ? '' : raw;
  let release;
  const delayed=new Promise(resolve=>{release=resolve;});
  const race=setTimeout(release,urgent ? 1800 : 4500);
  const abort=()=>{controller.abort();release();};
  const deadline=setTimeout(abort,urgent ? 9000 : 15000);
  signal.addEventListener('abort',abort);
  async function load(base) {
    if (controller.signal.aborted) throw Error("Cancelled");
    const result=await fetch(base+directory+path,{signal:controller.signal});
    if (!result.ok) throw Error('Audio unavailable');
    const bytes=await result.arrayBuffer();
    if (!bytes.byteLength) throw Error('Empty segment');
    return {bytes,base};
  }
  try {
    const winner=await Promise.any([
      load(first).catch(err=>{release();throw err;}),
      delayed.then(()=>load(second))
    ]);
    preferred=winner.base;
    return winner.bytes;
  } finally {
    clearTimeout(deadline);
    clearTimeout(race);
    signal.removeEventListener('abort',abort);
    abort();
  }
}

function inlineAudio(id) {
  return Uint8Array.from(atob(document.getElementById(id).textContent),c=>c.charCodeAt(0));
}

function attachStream(track) {
  const fallback=track.dataset.src;
  // Keep only the most recent destination while the media element has no
  // metadata. In particular, a failed load or source swap must not reset it.
  let pending=null, wantsPlay=false;
  let wake=()=>{};
  const time=()=>pending ?? track.currentTime;
  const target=t=>Math.max(0,Number.isFinite(track.duration) && track.duration>0
    ? Math.min(t,track.duration-.08) : t);
  function applyPending() {
    if (pending===null || !track.readyState) return;
    const t=target(pending);
    if (Math.abs(track.currentTime-t)>.001) track.currentTime=t;
    pending=null;
  }
  function seek(t) {
    pending=t;
    applyPending();
    wake();
  }
  track.addEventListener('loadedmetadata',applyPending);
  track.addEventListener('play',()=>{wantsPlay=true;});
  track.addEventListener('pause',()=>{if (!track.error) wantsPlay=false;});
  // Do not leave an accepted play() at 0:00 waiting indefinitely for a native
  // playlist. Try progressive MP3, then change hosts only after a range of
  // the second copy has actually arrived. Never cancel a working first load
  // because a timer elapsed while the tab was hidden or the user paused.
  const lite='assets/knot-lite.m4a';
  let mode='stream', timer, probe, copy;
  let detach=()=>{};
  const controls={time,seek,slow:false,retry(){
    switchTo('mp3');
  }};
  function setSlow(value) {
    if (controls.slow===value) return;
    controls.slow=value;
    track.dispatchEvent(new Event('bufferstatus'));
  }
  function clearWatch() {
    clearTimeout(timer);
    timer=null;
    probe?.abort();
    probe=null;
    setSlow(false);
  }
  function switchTo(next,url) {
    const resume=!track.paused || (track.error && wantsPlay);
    pending=time() || null;
    clearWatch();
    detach();
    // Native MP3 backends can stay paused after loop's automatic seek to 0.
    // Restart on ended instead, leaving explicit pauses alone.
    track.loop=false;
    mode=next;
    track.src=url || (mode==='backup' ? raw : '')+fallback;
    track.replaceChildren();
    if (resume) track.play().catch(()=>{});
  }
  track.addEventListener('ended',()=>{
    if (mode==='stream' || !track.ended) return;
    track.addEventListener('seeked',()=>{
      if (track.paused && track.currentTime<.2) track.play().catch(()=>{});
    },{once:true});
    seek(0);
  });
  function waiting() {
    return !document.hidden && !track.paused && !track.ended && !track.error &&
      (track.seeking || track.readyState<3);
  }
  async function checkBackup() {
    const job=probe=new AbortController();
    try {
      const result=await fetch(raw+fallback,{
        headers:{Range:'bytes=0-16383'},signal:job.signal
      });
      if (result.status===206 && (await result.arrayBuffer()).byteLength &&
          job===probe && waiting()) switchTo('backup');
    } catch { /* Keep the original download running if this host is blocked. */ }
    if (job===probe && waiting()) prepareCopy();
  }
  // A slow range request after a seek can block the native decoder. Fetch
  // one compact copy for this page, keeping the current source playing if it
  // recovers first. With the whole song in memory, later seeks need no HTTP.
  async function prepareCopy() {
    if (!track.canPlayType(type) || mode==='local' || mode==='lite') return;
    if (!copy) {
      copy=fetch(lite).then(async response=>{
        if (response.status!==200) throw Error('Incomplete audio');
        const bytes=await response.arrayBuffer();
        return URL.createObjectURL(new Blob([bytes],{type:'audio/mp4'}));
      }).catch(()=>{copy=null;});
    }
    const url=await copy;
    if (url && (mode==='mp3' || mode==='backup') && waiting()) switchTo('local',url);
  }
  function watch() {
    if (!waiting()) return clearWatch();
    if (timer || controls.slow) return;
    timer=setTimeout(()=>{
      if (!waiting()) return clearWatch();
      if (mode==='stream') return switchTo('mp3');
      if (mode==='mp3') checkBackup();
      if (mode==='backup' || time()>0) prepareCopy();
      timer=setTimeout(()=>{
        if (!waiting()) return clearWatch();
        setSlow(true);
        prepareCopy();
      },6000);
    },mode!=='stream' && track.seeking ? 1500 : 3000);
  }
  for (const event of ['play','pause','playing','canplay','waiting','seeking','seeked','stalled','ended']) {
    track.addEventListener(event,watch);
  }
  document.addEventListener('visibilitychange',watch);
  track.addEventListener('error',()=>{
    clearWatch();
    if (mode==='stream') switchTo('mp3');
    else if (mode==='mp3') switchTo('backup');
    // Some WebViews support AAC over HTTP but reject blob: media URLs.
    else if ((mode==='backup' || mode==='local') && track.canPlayType(type)) switchTo('lite',lite);
  });

  // iPhone may offer ManagedMediaSource without exposing MediaSource.
  // Without either, a single progressive MP3 needs no HLS manifest or init.
  const Source=window.MediaSource?.isTypeSupported?.(type) ? window.MediaSource :
    window.ManagedMediaSource?.isTypeSupported?.(type) ? window.ManagedMediaSource : null;
  let source, objectURL;
  if (Source) {
    try {
      source=new Source();
      objectURL=URL.createObjectURL(source);
    } catch { /* A WebView can expose the interface but disallow its use. */ }
  }
  if (!objectURL) {
    switchTo('mp3');
    return controls;
  }
  const session=new AbortController();
  const options={signal:session.signal};
  let buffer, intro, continuation;
  const parts=[];
  let duration=0;

  detach=()=>{
    if (session.signal.aborted) return;
    wake=()=>{};
    session.abort();
    for (const part of jobs.keys()) drop(part);
    URL.revokeObjectURL(objectURL);
  };
  function recover() {
    if (!session.signal.aborted) switchTo('mp3');
  }

  // Fetch up to two missing segments at a time. They can complete in either
  // order, but SourceBuffer must be fed sequentially. A seek drops old jobs.
  const jobs=new Map();
  function drop(part) {
    const job=jobs.get(part);
    clearTimeout(job.retry);
    job.controller.abort();
    jobs.delete(part);
  }
  async function preload(part,job) {
    try {
      job.bytes=await request(part.path,job.controller.signal,part.start-time()<8);
    } catch {
      if (job.controller.signal.aborted) return;
      // Don't discard playable audio because a later download failed.
      if (part.start-time()>3) {
        job.retry=setTimeout(()=>preload(part,job),2500);
      } else recover();
      return;
    }
    if (!job.controller.signal.aborted) pump();
  }
  function pump() {
    if (!buffer || buffer.updating || session.signal.aborted) return;
    const t=target(time());
    // Include both sides of a seek at a rounded segment boundary.
    const index=parts.findIndex(p=>p.end+.001>t);
    if (index<0) return;
    const until=track.paused ? (index ? t+.5 : 4.1) : t+48;
    const ranges=buffer.buffered;
    const needed=[];
    for (let i=index;i<parts.length && parts[i].start<until;i++) {
      const part=parts[i];
      const at=i===index ? Math.min(t,part.end-.001) : part.mid;
      let present=false;
      for (let j=0;j<ranges.length;j++) {
        if (ranges.start(j)<=at+.0001 && at<ranges.end(j)) {present=true;break;}
      }
      if (!present) needed.push(part);
      if (needed.length===2) break;
    }
    for (const part of jobs.keys()) if (!needed.includes(part)) drop(part);
    const next=needed[0];
    if (!next) {
      if (index>=parts.length-2 && ranges.length &&
          ranges.end(ranges.length-1)>=duration-.05 && source.readyState==='open') {
        source.endOfStream();
      }
      return;
    }
    if (source.streaming===false && track.readyState>=3 && !track.seeking) return;
    for (const part of needed) {
      if (part===parts[0] || part===parts[1] || jobs.has(part)) continue;
      const job={controller:new AbortController()};
      jobs.set(part,job);
      preload(part,job);
    }
    // The parser wakes us when the second inline fragment has arrived.
    const bytes=next===parts[0] ? intro : next===parts[1] ? continuation : jobs.get(next)?.bytes;
    if (!bytes) return;
    jobs.delete(next);
    try { buffer.appendBuffer(bytes); } catch { recover(); }
  }

  source.addEventListener('sourceopen',()=>{
    URL.revokeObjectURL(objectURL);
    try {
      const text=document.getElementById('playlist').textContent;
      intro=inlineAudio('intro-aac');
      for (const [,seconds,path] of text.matchAll(/#EXTINF:([\d.]+),\s*((?:intro|part)\d+\.m4s)/g)) {
        duration+=Number(seconds);
        parts.push({start:duration-Number(seconds),end:duration,mid:duration-Number(seconds)/2,path});
      }
      if (!parts.length) throw Error('Missing segments');
      buffer=source.addSourceBuffer(type);
      source.duration=duration;
      buffer.addEventListener('error',recover,options);
      buffer.addEventListener('updateend',pump,options);
      // The init box and first fragment share a single append. Do not wait
      // for any network activity before priming the decoder.
      buffer.appendBuffer(intro);
    } catch { recover(); }
  },{once:true});
  for (const event of ['play','seeking','waiting','timeupdate']) {
    track.addEventListener(event,pump,options);
  }
  wake=pump;
  controls.bufferContinuation=()=>{
    continuation=inlineAudio('intro-next');
    pump();
  };
  if (Source===window.ManagedMediaSource) {
    // WebKit requires either an AirPlay source or disabled remote playback.
    source.addEventListener('startstreaming',pump,options);
    if (track.canPlayType(hls)) {
      const local=document.createElement('source'), remote=document.createElement('source');
      local.type='audio/mp4';
      local.src=objectURL;
      remote.type=hls;
      remote.src=playlist;
      track.append(local,remote);
    } else {
      track.disableRemotePlayback=true;
      track.src=objectURL;
    }
  } else {
    track.src=objectURL;
  }
  return controls;
}

const track=document.getElementById('track');
track.soundtrack=attachStream(track);

// Some browsers need an interaction. Listen even while the rest of the page
// is loading. Stop every retry after the first success or a deliberate pause.
const startup=new AbortController();
const options={capture:true,signal:startup.signal};
function start() {
  if (track.paused && !track.error) track.play().catch(()=>{});
}
function unlock(e) {
  if (!e.isTrusted || e.target.closest?.('#sound,#mute,#seek,#replay')) return;
  if (e.type==='pointerdown' && e.pointerType!=='mouse') return;
  if (e.type==='keydown' && (e.repeat || e.metaKey || e.altKey || e.ctrlKey)) return;
  start();
}
track.addEventListener('playing',()=>startup.abort(),options);
track.addEventListener('pause',()=>{if (!track.autoplay) startup.abort()},options);
for (const event of ['pointerdown','pointerup','touchend','click','keydown']) {
  document.addEventListener(event,unlock,options);
}
document.addEventListener('visibilitychange',()=>{
  if (!document.hidden) start();
},options);
start();
})();
