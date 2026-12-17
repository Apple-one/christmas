import { setupMusic } from './music.js?v=8';

let noticeTimer;
export function notify(message) {
  const el=document.getElementById('notice');
  el.textContent=message;
  el.classList.add('visible');
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>el.classList.remove('visible'),2200);
}

// Bind the controls to the player that was started with the document.
export const updateMusic=setupMusic(notify);
