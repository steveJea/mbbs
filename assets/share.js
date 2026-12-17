/* 소식·개발자 노트 글 공유 바 (아이콘 버튼)
   사용법: 글 안에 <div class="share-bar" data-share></div> 를 넣고
   </body> 앞에 <script src="/assets/share.js" defer></script> 를 넣으면 됩니다.
   data-share-title, data-share-url 속성으로 제목·주소를 직접 지정할 수도 있습니다. */
(function () {
  'use strict';

  var ICONS = {
    x: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.41c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.267h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>',
    link: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.59 13.51 6.83 3.98M15.41 6.51l-6.82 3.98"/></svg>'
  };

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
    return (h1 && h1.textContent.trim()) || document.title;
  }

  function makeBtn(tag, cls, icon, label) {
    var el = document.createElement(tag);
    el.className = 'share-btn ' + cls;
    el.innerHTML = ICONS[icon];
    el.setAttribute('aria-label', label);
    el.setAttribute('title', label);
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
    label.textContent = '공유';
    bar.appendChild(label);

    var x = makeBtn('a', 'share-x', 'x', 'X에 공유');
    x.href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(title) + '&url=' + encodeURIComponent(url);
    x.target = '_blank';
    x.rel = 'noopener noreferrer';
    bar.appendChild(x);

    var fb = makeBtn('a', 'share-fb', 'facebook', '페이스북에 공유');
    fb.href = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url);
    fb.target = '_blank';
    fb.rel = 'noopener noreferrer';
    bar.appendChild(fb);

    var copy = makeBtn('button', 'share-copy', 'link', '링크 복사');
    copy.type = 'button';
    var feedback = document.createElement('span');
    feedback.className = 'share-feedback';
    feedback.setAttribute('aria-hidden', 'true');
    var status = document.createElement('span');
    status.className = 'share-status';
    status.setAttribute('aria-live', 'polite');
    var timer = null;
    copy.addEventListener('click', function () {
      copyText(url).then(function (ok) {
        var msg = ok ? '복사됨!' : '복사 실패';
        copy.innerHTML = ok ? ICONS.check : ICONS.link;
        copy.classList.toggle('is-done', ok);
        copy.classList.toggle('is-fail', !ok);
        feedback.textContent = msg;
        feedback.classList.add('is-show');
        status.textContent = ok ? '링크가 복사되었습니다.' : '링크를 복사하지 못했습니다.';
        clearTimeout(timer);
        timer = setTimeout(function () {
          copy.innerHTML = ICONS.link;
          copy.classList.remove('is-done', 'is-fail');
          feedback.classList.remove('is-show');
          feedback.textContent = '';
          status.textContent = '';
        }, 2000);
      });
    });
    bar.appendChild(copy);
    bar.appendChild(feedback);

    if (typeof navigator.share === 'function') {
      var native = makeBtn('button', 'share-native', 'share', '공유하기');
      native.type = 'button';
      native.addEventListener('click', function () {
        navigator.share({ title: title, url: url }).catch(function () {});
      });
      bar.appendChild(native);
    }

    bar.appendChild(status);
  }

  function init() {
    var bars = document.querySelectorAll('.share-bar[data-share]');
    for (var i = 0; i < bars.length; i++) build(bars[i]);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
