(function () {
  var v = document.getElementById('heroVideo');
  if (!v) return;
  var portrait = window.matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)').matches;
  v.poster = portrait ? 'assets/img/hero-poster-portrait.webp' : 'assets/img/hero-poster-landscape.webp';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var save = navigator.connection && navigator.connection.saveData;
  if (reduce || save) return;
  var file = portrait ? 'assets/video/hero-portrait.mp4' : 'assets/video/hero-landscape.mp4';
  v.src = file;
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.preload = 'auto';
  var tryPlay = function () {
    var p = v.play();
    if (p && p.catch) p.catch(function () {});
  };
  v.addEventListener('ended', function () {
    v.currentTime = 0;
    tryPlay();
  });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && v.paused && v.src) tryPlay();
  });
  v.load();
  tryPlay();
})();
