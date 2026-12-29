document.addEventListener('DOMContentLoaded', function () {
  const phone = '917567192213';

  const message = 'Hi, I have a question about Aakash VFX Studio';
  const icons = document.createElement('link');
  icons.rel = 'stylesheet';
  icons.href = 'https://cdnjs.cloudflare.com/ajanx/libs/font-awesome/6.5.1/css/all.min.css';
  document.head.appendChild(icons);
  const style = document.createElement('style');
  style.textContent = `
    .wa-btn {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background-color: #25D366;
      color: #fff;
      font-size: 32px;
      width: 60px;
      height: 60px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 2px 2px 10px rgba(0, 0, 0, 0.4);
      z-index: 9999;
      text-decoration: none;
    }
  `;
  document.head.appendChild(style);

  const btn = document.createElement('a');
  btn.className = 'wa-btn';
  btn.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
  btn.target = '_blank';
  btn.rel = 'noopener';
  btn.setAttribute('aria-label', 'Chat on WhatsApp');
  btn.innerHTML = '<i class="fa-brands fa-whatsapp"></i>';

 
  document.body.appendChild(btn);

});