document.addEventListener('DOMContentLoaded', function () {
  var n = document.querySelector('header.nav nav');
  if (!n || n.querySelector('a[href="/minigames"]')) return;
  var a = document.createElement('a');
  a.href = '/minigames';
  a.textContent = '미니게임';
  var news = n.querySelector('a[href="#news"]');
  if (news) n.insertBefore(a, news.nextSibling);
  else n.appendChild(a);
});
