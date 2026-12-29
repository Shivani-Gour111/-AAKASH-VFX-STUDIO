document.addEventListener('DOMContentLoaded', () => {
    const loginBtn = document.getElementById('loginBtn');
    const user = JSON.parse(localStorage.getItem('loggedInUser'));

    if (user && loginBtn) {
        const firstLetter = user.fullname.charAt(0).toUpperCase();
        loginBtn.outerHTML = `
            <a href="my_profile.html" style="text-decoration:none;">
                <div style="
                    width:40px;
                    height:40px;
                    background:#7c5cff;
                    color:white;
                    border-radius:50%;
                    display:flex;
                    align-items:center;
                    justify-content:center;
                    font-weight:bold;
                    font-size:16px;
                    cursor:pointer;">
                    ${firstLetter}
                </div>
            </a>
        `;
    }
});