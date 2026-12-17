// Embedded by tools/embed_intro.py. Start before styles, modules and the GPU.
// A single media element owns both the inline frames and every later segment.
(() => {
'use strict';
const type='audio/mp4; codecs="mp4a.40.2"';
const directory='assets/song/';
const playlist=directory+'fast.m3u8';
const hls='application/vnd.apple.mpegurl';

async function request(path,signal) {
  for (let attempt=0;attempt<2;attempt++) {
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    const timer=setTimeout(cancel,9000);
    signal.addEventListener('abort',cancel);
    try {
      const result=await fetch(directory+path,{signal:controller.signal});
      if (!result.ok) throw Error('Audio unavailable');
      return await result.arrayBuffer();
    } catch (err) {
      if (signal.aborted || attempt) throw err;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort',cancel);
    }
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
    track.currentTime=t;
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
  function replace(url) {
    const resume=!track.paused || (track.error && wantsPlay);
    pending=time();
    track.src=url;
    if (resume) track.play().catch(()=>{});
  }
  const controls={time,seek,retry(){
    pending=time();
    track.load();
  }};
  if (!window.MediaSource?.isTypeSupported(type)) {
    if (track.canPlayType(hls)) {
      track.addEventListener('error',()=>replace(fallback),{once:true});
      track.src=playlist;
    } else {
      track.src=fallback;
    }
    return controls;
  }

  const source=new MediaSource();
  const objectURL=URL.createObjectURL(source);
  const session=new AbortController();
  const options={signal:session.signal};
  let buffer, loading, intro, continuation;
  const parts=[];
  let duration=0;

  function recover() {
    if (session.signal.aborted) return;
    wake=()=>{};
    session.abort();
    loading?.controller.abort();
    URL.revokeObjectURL(objectURL);
    replace(fallback);
  }

  // Only one append can be in flight. On a jump, stop fetching obsolete
  // audio and request the destination before looking ahead again.
  async function pump() {
    if (!buffer || buffer.updating || session.signal.aborted) return;
    const t=target(time());
    // Playlist timestamps round to microseconds. Include both sides when
    // seeking at a segment boundary, even when paused, to fill the decoder.
    const index=parts.findIndex(p=>p.end+.001>t);
    if (index<0) return;
    // At the opening, use the preloaded network segment after both inline ones.
    const ahead=track.paused && index>0 ? (parts[index].end-t<.5 ? 2 : 1) : 3;
    // The browser may evict old data. Check actual buffered intervals instead
    // of trusting a flag left over from a previous visit to this passage.
    const ranges=buffer.buffered;
    const next=parts.slice(index,index+ahead).find(part=>{
      const at=part===parts[index]?Math.min(t,part.end-.001):part.mid;
      for(let i=0;i<ranges.length;i++) {
        if (ranges.start(i)<=at+.0001 && at<ranges.end(i)) return false;
      }
      return true;
    });
    if (!next && index>=parts.length-2 && ranges.length &&
        ranges.end(ranges.length-1)>=duration-.05 && source.readyState==='open') {
      source.endOfStream();
    }
    if (loading && loading.part!==next) {
      loading.controller.abort();
      loading=null;
    }
    if (loading || !next) return;
    // On a streaming HTML response the player can already be audible while
    // the second fragment is still arriving. Its parser callback wakes us.
    if (next===parts[1] && !continuation) return;
    const job=loading={part:next,controller:new AbortController()};
    try {
      const local=next===parts[0] ? intro : next===parts[1] ? continuation : null;
      const bytes=local || await request(next.path,job.controller.signal);
      if (job!==loading || session.signal.aborted) return;
      loading=null;
      buffer.appendBuffer(bytes);
    } catch {
      if (!job.controller.signal.aborted) recover();
    }
  }

  source.addEventListener('sourceopen',()=>{
    URL.revokeObjectURL(objectURL);
    try {
      const text=document.getElementById('playlist').textContent;
      intro=inlineAudio('intro-aac');
      for (const [,seconds,path] of text.matchAll(/#EXTINF:([\d.]+),\s*((?:intro|part)\d+\.m4s)/g)) {
        duration+=Number(seconds);
        parts.push({end:duration,mid:duration-Number(seconds)/2,path});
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
  track.addEventListener('error',recover,options);
  for (const event of ['play','seeking','waiting','timeupdate']) {
    track.addEventListener(event,pump,options);
  }
  wake=pump;
  controls.bufferContinuation=()=>{
    continuation=inlineAudio('intro-next');
    pump();
  };
  track.src=objectURL;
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
