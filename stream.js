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
  const fallback=track.getAttribute('src');
  function replace(url) {
    const time=track.currentTime, resume=!track.paused;
    track.src=url;
    if (time) track.currentTime=time;
    if (resume) track.play().catch(()=>{});
  }
  if (!window.MediaSource?.isTypeSupported(type)) {
    if (track.canPlayType(hls)) {
      track.addEventListener('error',()=>replace(fallback),{once:true});
      track.src=playlist;
    }
    return;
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
    session.abort();
    loading?.controller.abort();
    URL.revokeObjectURL(objectURL);
    replace(fallback);
  }

  // Only one append can be in flight. On a jump, stop fetching obsolete
  // audio and request the destination before looking ahead again.
  async function pump() {
    if (!buffer || buffer.updating || session.signal.aborted) return;
    const t=track.currentTime;
    // Playlist timestamps round to microseconds. Include both sides when
    // seeking at a segment boundary, even when paused, to fill the decoder.
    const index=parts.findIndex(p=>p.end+.001>t);
    if (index<0) return;
    const ahead=track.paused ? (parts[index].end-t<.5?2:1) : 3;
    const next=parts.slice(index,index+ahead).find(p=>!p.appended);
    if (!next && index>=parts.length-2 && parts.at(-1).appended && source.readyState==='open') {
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
      next.appended=true;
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
        parts.push({end:duration,path,appended:false});
      }
      if (!parts.length) throw Error('Missing segments');
      buffer=source.addSourceBuffer(type);
      source.duration=duration;
      buffer.addEventListener('error',recover,options);
      buffer.addEventListener('updateend',()=>{
        if (!track.paused || track.seeking) pump();
      },options);
      buffer.appendBuffer(init);
    } catch { recover(); }
  },{once:true});
  track.addEventListener('error',recover,options);
  for (const event of ['play','seeking','waiting','timeupdate']) {
    track.addEventListener(event,pump,options);
  }
  track.src=objectURL;
}
