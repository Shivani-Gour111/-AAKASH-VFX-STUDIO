

(function () {
  const API = 'http://localhost:5500';

  function ping() {
    const token = localStorage.getItem('studentToken');
    if (!token || document.hidden) return;   
    fetch(API + '/api/heartbeat', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + token }
    }).catch(() => {});
  }
  ping();                                     
  setInterval(ping, 60000);              
  document.addEventListener('visibilitychange', () => { if (!document.hidden) ping(); });
})();
