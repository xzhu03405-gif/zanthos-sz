/* Early, dependency-free startup state; data requests remain independent. */
(()=>{
 const root=document.documentElement;
 // ★★ 2026-12-06 15:46 用户令：
 //   「服务器端依然有开屏动画，客户端开屏后加载过慢」
 //   口径：开屏动画**只给客户端**（Electron / zanthosClient.nativeStartup）；
 //        服务器端（浏览器访问运营站）一律不播，直接进应用。
 //   判定与 index.html 里 native-client 的判定同一套，避免两处不一致。
 const isNative=(()=>{try{return !!(window.zanthosClient&&window.zanthosClient.nativeStartup)||/Electron/i.test(navigator.userAgent);}catch(e){return false;}})();
 let seen=false;try{seen=!!sessionStorage.getItem('zhishen-intro-v1');}catch{}
 const skip=!isNative||seen||matchMedia('(prefers-reduced-motion: reduce)').matches;
 root.dataset.launchHost=isNative?'client':'server';
 root.dataset.launchPhase=skip?'done':'pending';
 let fallback;
 const finished=()=>{clearTimeout(fallback);root.dataset.launchPhase='done';};
 document.addEventListener('zhishen:launch-started',()=>{clearTimeout(fallback);root.dataset.launchPhase='playing';});
 document.addEventListener('zhishen:launch-finished',finished);
 // If the intro module itself fails to load, release the real recovery screen.
 if(root.dataset.launchPhase==='pending')fallback=setTimeout(()=>{finished();document.dispatchEvent(new Event('zhishen:launch-finished'));},7000);
})();
