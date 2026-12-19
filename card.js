// Only the URL fragment contains the card. No server-side storage or analytics.
const $ = id => document.getElementById(id);
const encode = data => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))))
  .replaceAll('+','-').replaceAll('/','_').replaceAll('=','');

function readCard() {
  const hash=location.hash;
  if (!hash.startsWith('#gift=') || hash.length>2400) return;
  try {
    const raw=atob(hash.slice(6).replaceAll('-','+').replaceAll('_','/'));
    const card=JSON.parse(new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0))));
    if (!card || !Number.isInteger(card.theme) || card.theme<0 || card.theme>3) return;
    for (const name of ['to','message','from']) {
      if (typeof card[name]!=='string' || card[name].length>(name==='message'?140:22)) return;
    }
    if (card.message.trim()) return card;
  } catch {
    // A truncated share link should still open the tree.
  }
}

export function setupCard(tree, onOpen, notify) {
  const dialog=$('letter'), form=dialog.querySelector('form'), card=dialog.querySelector('article');
  const title=$('letter-title');
  const copy=$('copy');
  const show = (view) => {
    copy.hidden=true;
    form.hidden=view;
    card.hidden=!view;
    title.textContent=view ? '一封圣诞来信' : '写一张圣诞贺卡';
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop=0;
  };
  $('write').onclick=()=>show(false);
  $('close').onclick=()=>dialog.close();
  $('unbox').onclick=()=>{
    dialog.close();
    onOpen();
  };
  dialog.onclick=e=>{
    if (e.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left || e.clientX>r.right || e.clientY<r.top || e.clientY>r.bottom) dialog.close();
  };
  form.oninput=()=>{
    copy.hidden=true;
    $('message').setCustomValidity('');
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const message=$('message').value.trim();
    if (!message) {
      $('message').setCustomValidity('写一句祝福吧');
      $('message').reportValidity();
      return;
    }
    const url=new URL(location.pathname,location.origin);
    url.hash='gift='+encode({
      to:$('to').value.trim(), message, from:$('from').value.trim(), theme:tree.theme
    });
    try {
      await navigator.clipboard.writeText(url.href);
      dialog.close();
      notify('贺卡链接已复制');
    } catch {
      copy.hidden=false;
      const field=copy.querySelector('input');
      field.value=url.href;
      field.focus();
      field.select();
    }
  };
  function receive() {
    const data=readCard();
    if (!data) return;
    tree.theme=data.theme;
    card.querySelector('.to').textContent=data.to ? '圣诞快乐！ '+data.to+'，' : '';
    card.querySelector('.message').textContent=data.message;
    card.querySelector('.from').textContent=data.from ? '—— '+data.from : '';
    show(true);
  }
  receive();
  window.addEventListener('hashchange',receive);
}
