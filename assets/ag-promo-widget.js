(function () {
  var ALERT_MSG = '2027년 1월 21일 스토어에서 다운로드 받으세요!';
  var STORAGE_KEY = 'ag_promo_popup_hide_date';

  // 1. 어비스 게이트 플레이 클릭 시 스토어 오픈 안내 경고창
  document.addEventListener('click', function (e) {
    var target = e.target && e.target.closest ? e.target.closest('[data-ag-play-alert]') : null;
    if (!target) return;
    e.preventDefault();
    e.stopPropagation();
    window.alert(ALERT_MSG);
  });

  // /ag 프로모션 페이지 자체에는 배너·팝업 노출 금지
  if (/^\/ag(\/|$)/i.test(window.location.pathname || '')) {
    return;
  }

  var script = document.currentScript || document.querySelector('script[data-ag-promo-widget]');
  var promoUrl = (script && script.getAttribute('data-promo-url')) || 'https://violenceroyale.com/ag';
  var promoTarget = (script && script.getAttribute('data-promo-target')) || '_blank';
  var theme = (script && script.getAttribute('data-theme')) || 'dark';
  var showBanner = !script || script.getAttribute('data-show-banner') !== '0';
  var showPopup = !!(script && script.getAttribute('data-show-popup') === '1');
  var popupImg = (script && script.getAttribute('data-popup-img')) || '/assets/img/ag-promo-popup.jpg';

  function getTodayKey() {
    var d = new Date();
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  function isPopupHiddenToday() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === getTodayKey();
    } catch (_) {
      return false;
    }
  }

  function hidePopupToday() {
    try {
      window.localStorage.setItem(STORAGE_KEY, getTodayKey());
    } catch (_) {}
  }

  function init() {
    if (!document.body) return;

    // 2. 상단 프로모션 바로가기 띠배너
    if (showBanner && !document.getElementById('agPromoBar')) {
      var bar = document.createElement('div');
      bar.id = 'agPromoBar';
      bar.className = 'ag-promo-bar';
      bar.setAttribute('data-ag-theme', theme);
      bar.setAttribute('role', 'region');
      bar.setAttribute('aria-label', '어비스 게이트 사전예약 프로모션 안내');

      var inner = document.createElement('div');
      inner.className = 'ag-promo-bar-in';

      var badge = document.createElement('span');
      badge.className = 'ag-promo-badge';
      badge.textContent = '사전예약 진행 중';

      var text = document.createElement('span');
      text.className = 'ag-promo-text';
      text.innerHTML = '어비스 게이트 · <strong>2027년 1월 21일 정식 오픈</strong>';

      var cta = document.createElement('a');
      cta.className = 'ag-promo-cta';
      cta.href = promoUrl;
      if (promoTarget === '_blank') {
        cta.target = '_blank';
        cta.rel = 'noopener noreferrer';
      }
      cta.textContent = '프로모션 페이지 바로가기 →';

      inner.appendChild(badge);
      inner.appendChild(text);
      inner.appendChild(cta);
      bar.appendChild(inner);
      document.body.insertBefore(bar, document.body.firstChild);
      document.body.classList.add('has-ag-promo-bar');

      var syncBarHeight = function () {
        var h = bar.offsetHeight || 44;
        document.documentElement.style.setProperty('--ag-bar-h', h + 'px');
      };
      syncBarHeight();
      window.addEventListener('resize', syncBarHeight, { passive: true });
      if (window.ResizeObserver) {
        try {
          new window.ResizeObserver(syncBarHeight).observe(bar);
        } catch (_) {}
      }
    }

    // 3. 프로모션 페이지 바로가기 레이어 팝업
    if (showPopup && !isPopupHiddenToday() && !document.getElementById('agPromoPopup')) {
      var backdrop = document.createElement('div');
      backdrop.id = 'agPromoPopup';
      backdrop.className = 'ag-popup-backdrop';
      backdrop.setAttribute('data-ag-theme', theme);
      backdrop.setAttribute('role', 'dialog');
      backdrop.setAttribute('aria-modal', 'true');
      backdrop.setAttribute('aria-labelledby', 'agPopupTitle');

      var card = document.createElement('div');
      card.className = 'ag-popup-card';

      var closeX = document.createElement('button');
      closeX.type = 'button';
      closeX.className = 'ag-popup-x';
      closeX.setAttribute('aria-label', '팝업 닫기');
      closeX.textContent = '✕';

      var visual = document.createElement('div');
      visual.className = 'ag-popup-visual';
      var img = document.createElement('img');
      img.src = popupImg;
      img.alt = '어비스 게이트 2027년 1월 21일 정식 오픈';
      visual.appendChild(img);

      var body = document.createElement('div');
      body.className = 'ag-popup-body';

      var eyebrow = document.createElement('span');
      eyebrow.className = 'ag-popup-eyebrow';
      eyebrow.textContent = 'Violence Royale : The Abyss Gate';

      var title = document.createElement('h2');
      title.id = 'agPopupTitle';
      title.className = 'ag-popup-title';
      title.textContent = '어비스 게이트';

      var dateEl = document.createElement('p');
      dateEl.className = 'ag-popup-date';
      dateEl.textContent = '2027년 1월 21일 정식 오픈';

      var desc = document.createElement('p');
      desc.className = 'ag-popup-desc';
      desc.textContent = '사전예약 참여하고 오픈 당일 보상 쿠폰을 받아보세요!';

      var ctaBtn = document.createElement('a');
      ctaBtn.className = 'ag-popup-cta';
      ctaBtn.href = promoUrl;
      if (promoTarget === '_blank') {
        ctaBtn.target = '_blank';
        ctaBtn.rel = 'noopener noreferrer';
      }
      ctaBtn.textContent = '프로모션 페이지 바로가기';

      body.appendChild(eyebrow);
      body.appendChild(title);
      body.appendChild(dateEl);
      body.appendChild(desc);
      body.appendChild(ctaBtn);

      var foot = document.createElement('div');
      foot.className = 'ag-popup-foot';

      var todayBtn = document.createElement('button');
      todayBtn.type = 'button';
      todayBtn.className = 'ag-popup-today';
      todayBtn.textContent = '오늘 하루 보지 않기';

      var closeTxt = document.createElement('button');
      closeTxt.type = 'button';
      closeTxt.className = 'ag-popup-close-txt';
      closeTxt.textContent = '닫기';

      foot.appendChild(todayBtn);
      foot.appendChild(closeTxt);

      card.appendChild(closeX);
      card.appendChild(visual);
      card.appendChild(body);
      card.appendChild(foot);
      backdrop.appendChild(card);
      document.body.appendChild(backdrop);

      var closePopup = function () {
        if (backdrop && backdrop.parentNode) {
          backdrop.parentNode.removeChild(backdrop);
        }
        document.removeEventListener('keydown', onKeyDown);
      };

      var onKeyDown = function (ev) {
        if (ev.key === 'Escape') closePopup();
      };

      closeX.addEventListener('click', closePopup);
      closeTxt.addEventListener('click', closePopup);
      todayBtn.addEventListener('click', function () {
        hidePopupToday();
        closePopup();
      });
      backdrop.addEventListener('click', function (ev) {
        if (ev.target === backdrop) closePopup();
      });
      document.addEventListener('keydown', onKeyDown);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
