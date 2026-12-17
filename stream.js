// The same static, timestamped AAC segments feed the browser's native HLS
// player and the MediaSource player. No byte-range support is required.
const type='audio/mp4; codecs="mp4a.40.2"';
const directory='assets/song/';
const playlist=directory+'index.m3u8';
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

export function attachStream(track) {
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
  let buffer, loading;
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
    const ahead=track.paused ? (parts[index].end-t<.5?2:1) : 3;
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
    const job=loading={part:next,controller:new AbortController()};
    try {
      const bytes=await request(next.path,job.controller.signal);
      if (job!==loading || session.signal.aborted) return;
      loading=null;
      buffer.appendBuffer(bytes);
    } catch {
      if (!job.controller.signal.aborted) recover();
    }
  }

  source.addEventListener('sourceopen',async ()=>{
    URL.revokeObjectURL(objectURL);
    try {
      const [manifest,init]=await Promise.all([
        request('index.m3u8',session.signal),request('init.mp4',session.signal)
      ]);
      const text=new TextDecoder().decode(manifest);
      for (const [,seconds,path] of text.matchAll(/#EXTINF:([\d.]+),\s*(part\d+\.m4s)/g)) {
        duration+=Number(seconds);
        parts.push({end:duration,mid:duration-Number(seconds)/2,path});
      }
      if (!parts.length) throw Error('Missing segments');
      buffer=source.addSourceBuffer(type);
      source.duration=duration;
      buffer.addEventListener('error',recover,options);
      // Prime the first segment even when autoplay needs a gesture. While
      // paused, pump() stops as soon as the current position is buffered.
      buffer.addEventListener('updateend',pump,options);
      buffer.appendBuffer(init);
    } catch { recover(); }
  },{once:true});
  track.addEventListener('error',recover,options);
  for (const event of ['play','seeking','waiting','timeupdate']) {
    track.addEventListener(event,pump,options);
  }
  wake=pump;
  track.src=objectURL;
  return controls;
}
