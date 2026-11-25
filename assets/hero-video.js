(function () {
  var v = document.getElementById('heroVideo');
  if (!v) return;
  var portrait = window.matchMedia('(orientation: portrait), (max-aspect-ratio: 4/5)').matches;
  v.poster = portrait ? 'assets/img/hero-poster-portrait.webp' : 'assets/img/hero-poster-landscape.webp';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var save = navigator.connection && navigator.connection.saveData;
  if (reduce || save) return;
  var src = document.createElement('source');
  src.src = portrait ? 'assets/video/hero-portrait.mp4' : 'assets/video/hero-landscape.mp4';
  src.type = 'video/mp4';
  v.appendChild(src);
  v.preload = 'metadata';
  var play = v.play();
  if (play && play.catch) play.catch(function () {});
})();
