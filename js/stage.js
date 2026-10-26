/* ============================================================
   舞台縮放：把 1920×1080 的舞台等比縮放到視窗大小，多出來的地方留黑邊。
   在 <head> 裡載入，畫面第一次出現時就已經縮放好
   ============================================================ */
function fitStage() {
  const scale = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  document.documentElement.style.setProperty('--stage-scale', scale);
}
window.addEventListener('resize', fitStage);
fitStage();
