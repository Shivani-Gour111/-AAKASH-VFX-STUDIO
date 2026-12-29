(function () {
  const API_ORIGIN = 'http://localhost:5500';
  const LOGIN_PAGE = 'Login_page.html';
  const LOGOUT_CODES = ['SESSION_REPLACED', 'TOKEN_INVALID'];
  function goToLogin() {
    window.location.href = new URL(LOGIN_PAGE, window.location.href.replace(/\/Addmin\/.*$/, '/')).href;
  }

  let loggingOut = false;
  function forceLogout(message) {
    if (loggingOut) return;
    loggingOut = true;
    localStorage.removeItem('studentToken');
    localStorage.removeItem('loggedInUser');
    alert(message || 'Dobara login karein.');
    goToLogin();
  }

  // --- Purane login wale students (jinke paas token nahi hai) ek baar dobara login karein ---
  const hasUser = !!localStorage.getItem('loggedInUser');
  const hasAnyToken =
    localStorage.getItem('studentToken') ||
    localStorage.getItem('previewToken') ||
    localStorage.getItem('adminToken');
  if (hasUser && !hasAnyToken) {
    forceLogout('Security update ho gaya hai. Kripya ek baar dobara login karein.');
    return;
  }

  // --- fetch ko wrap karo ---
  const originalFetch = window.fetch.bind(window);

  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || String(input);
    const isApi = url.indexOf(API_ORIGIN) === 0;
    let usedStudentToken = false;

    if (isApi && typeof input === 'string') {
      const token = localStorage.getItem('studentToken');
      const headers = new Headers((init && init.headers) || undefined);
      // Jis request me page ne khud Authorization diya hai (jaise preview), use mat chhedo
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', 'Bearer ' + token);
        usedStudentToken = true;
      }
      init = Object.assign({}, init, { headers: headers });
    }

    return originalFetch(input, init).then(function (res) {
      if (isApi && usedStudentToken && res.status === 401) {
        res.clone().json().then(function (d) {
          if (d && LOGOUT_CODES.indexOf(d.code) !== -1) forceLogout(d.message);
        }).catch(function () {});
      }
      return res;
    });
  };
})();
