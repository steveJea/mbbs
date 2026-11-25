setTimeout(function () {
  var el = document.getElementById('cb-main');
  if (el && el.dataset.ready !== '1') el.textContent = '게시판 스크립트를 불러오지 못했어요. 새로고침해 주세요.';
}, 8000);
