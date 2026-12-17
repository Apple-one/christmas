import { setupMusic } from './music.js?v=7';

let noticeTimer;
export function notify(message) {
  const el=document.getElementById('notice');
  el.textContent=message;
  el.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.classList.remove('visible'),2200);
}

// This entry runs independently of the graphics modules. Importing it in
// main.js reuses the same player, even if the scene takes longer to load.
export const updateMusic=setupMusic(notify);
