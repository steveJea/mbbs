/* 소식·개발자 노트 글 공유 바
   사용법: 글 안에 <div class="share-bar" data-share></div> 를 넣고
   </body> 앞에 <script src="/assets/share.js" defer><\/script> 를 넣으면 됩니다.
   data-share-title, data-share-url 속성으로 제목·주소를 직접 지정할 수도 있습니다. */
(function () {
  'use strict';

  function pageUrl(bar) {
    var custom = bar.getAttribute('data-share-url');
    if (custom) return custom;
    var c = document.querySelector('link[rel="canonical"]');
    if (c && c.href) return c.href;
    return location.origin + location.pathname;
  }

  function pageTitle(bar) {
    var custom = bar.getAttribute('data-share-title');
    if (custom) return custom;
    var h1 = document.querySelector('main h1') || document.querySelector('h1');
    var t = (h1 && h1.textContent.trim()) || document.title;
    return t;
  }

  function makeBtn(tag, cls, label) {
    var el = document.createElement(tag);
    el.className = 'share-btn ' + cls;
    el.textContent = label;
    return el;
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function build(bar) {
    if (bar.getAttribute('data-share-ready')) return;
    bar.setAttribute('data-share-ready', '1');
    var url = pageUrl(bar);
    var title = pageTitle(bar);

    var label = document.createElement('span');
    label.className = 'share-label';
    label.textContent = '공유하기';
    bar.appendChild(label);

    var x = makeBtn('a', 'share-x', 'X 공유');
    x.href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(url);
    x.target = '_blank';
    x.rel = 'noopener noreferrer';
    bar.appendChild(x);

    var fb = makeBtn('a', 'share-fb', '페이스북 공유');
    fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
    fb.target = '_blank';
    fb.rel = 'noopener noreferrer';
    bar.appendChild(fb);

    var copy = makeBtn('button', 'share-copy', '링크 복사');
    copy.type = 'button';
    var timer = null;
    copy.addEventListener('click', function () {
      copyText(url).then(function (ok) {
        copy.textContent = ok ? '복사됨!' : '복사 실패';
        copy.classList.toggle('is-done', ok);
        clearTimeout(timer);
        timer = setTimeout(function () {
          copy.textContent = '링크 복사';
          copy.classList.remove('is-done');
        }, 2000);
      });
    });
    bar.appendChild(copy);

    if (typeof navigator.share === 'function') {
      var native = makeBtn('button', 'share-native', '모바일 공유');
      native.type = 'button';
      native.addEventListener('click', function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
      bar.appendChild(native);
    }

    var status = document.createElement('span');
    status.className = 'share-status';
    status.setAttribute('aria-live', 'polite');
    bar.appendChild(status);
    copy.addEventListener('click', function () {
      setTimeout(function () { status.textContent = copy.textContent === '링크 복사' ? '' : copy.textContent; }, 50);
    });
  }

  function init() {
    var bars = document.querySelectorAll('.share-bar[data-share]');
    for (var i = 0; i < bars.length; i++) build(bars[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
