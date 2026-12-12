// runs before first paint: apply the remembered theme so there is no flash (kept as a file so the page can use a strict Content-Security-Policy)
window.__t0=performance.now();try{var k=JSON.parse(localStorage.getItem('sti_look')||'null');if(k){var h=document.documentElement;h.dataset.accent=k.a;h.dataset.scheme=k.s;h.dataset.black=k.b||''}}catch(e){}
