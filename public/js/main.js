(function () {
  const socket = io();
  const registerForm = document.getElementById('registerForm');
  const loginForm = document.getElementById('loginForm');
  const registerStatus = document.getElementById('registerStatus');
  const loginStatus = document.getElementById('loginStatus');
  const avatarUpload = document.getElementById('avatarUpload');
  const slidesButton = document.getElementById('slidesButton');
  const botButton = document.getElementById('botButton');

  let uploadDataUrl = null;

  if (avatarUpload) {
    avatarUpload.addEventListener('change', () => {
      const file = avatarUpload.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = e => {
        uploadDataUrl = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function getSelectedPreset() {
    const radios = document.querySelectorAll('input[name="avatarPreset"]');
    for (const r of radios) {
      if (r.checked) return r.value;
    }
    return 'avatar1';
  }

  if (registerForm) {
    registerForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      registerStatus.textContent = 'Registrando jogador...';
      registerStatus.classList.remove('error');
      try {
        const body = {
          nickname: registerForm.nickname.value.trim(),
          password: registerForm.password.value,
          avatarPreset: getSelectedPreset()
        };
        if (uploadDataUrl) {
          body.avatarType = 'upload';
          body.avatarUrl = uploadDataUrl;
        }
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) {
          registerStatus.textContent = data.message || 'Erro ao registrar.';
          registerStatus.classList.add('error');
          return;
        }
        localStorage.setItem('bs-user', JSON.stringify(data));
        registerStatus.textContent = 'Cadastro pronto, já posso entrar no lobby.';
      } catch (err) {
        registerStatus.textContent = 'Falha na comunicação com o servidor.';
        registerStatus.classList.add('error');
      }
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      loginStatus.textContent = 'Verificando credenciais...';
      loginStatus.classList.remove('error');
      try {
        const body = {
          nickname: loginForm.nickname.value.trim(),
          password: loginForm.password.value
        };
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const data = await res.json();
        if (!res.ok) {
          loginStatus.textContent = data.message || 'Login não autorizado.';
          loginStatus.classList.add('error');
          return;
        }
        localStorage.setItem('bs-user', JSON.stringify(data));
        window.location.href = '/lobby.html';
      } catch (err) {
        loginStatus.textContent = 'Falha na comunicação com o servidor.';
        loginStatus.classList.add('error');
      }
    });
  }

  if (slidesButton) {
    slidesButton.addEventListener('click', () => {
      window.location.href = '/slides.html';
    });
  }

  if (botButton) {
    botButton.addEventListener('click', () => {
      const user = localStorage.getItem('bs-user');
      if (!user) {
        loginStatus.textContent = 'Eu peço para o jogador se cadastrar antes de ir para o bot.';
        loginStatus.classList.add('error');
        return;
      }
      window.location.href = '/game.html';
    });
  }
})();
