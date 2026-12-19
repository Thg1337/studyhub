(function () {
  var light = false;
  try { light = localStorage.getItem('theme') === 'light'; } catch (e) {}
  document.documentElement.classList.toggle('dark', !light);
  if (light) document.querySelector('meta[name="theme-color"]').content = '#f8f6ef';
})();
