(function () {
  const user = JSON.parse(localStorage.getItem('bs-user') || '{}');
  const nickDisplay = document.getElementById('nickDisplay');
  const avatarStatus = document.getElementById('avatarStatus');
  const passwordStatus = document.getElementById('passwordStatus');
  const avatarUpload = document.getElementById('avatarUpload');
  const saveAvatar = document.getElementById('saveAvatar');
  const changePassword = document.getElementById('changePassword');
  const currentPassword = document.getElementById('currentPassword');
  const newPassword = document.getElementById('newPassword');

  if (!user.nickname) {
    window.location.href = '/';
    return;
  }

  nickDisplay.textContent = 'Nickname: ' + user.nickname;

  if (user.avatar && user.avatar.preset) {
    const val = user.avatar.preset;
    const radio = document.querySelector('input[name="avatarPreset"][value="' + val + '"]');
    if (radio) radio.checked = true;
  }

  let uploadDataUrl = null;

  avatarUpload.addEventListener('change', () => {
    const file = avatarUpload.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      uploadDataUrl = reader.result;
      avatarStatus.textContent = 'Eu vou usar esta imagem como avatar.';
    };
    reader.readAsDataURL(file);
  });

  saveAvatar.addEventListener('click', () => {
    const presetRadio = document.querySelector('input[name="avatarPreset"]:checked');
    const preset = presetRadio ? presetRadio.value : 'avatar1';

    let avatar;
    if (uploadDataUrl) {
      avatar = {
        type: 'upload',
        preset,
        dataUrl: uploadDataUrl
      };
    } else {
      avatar = {
        type: 'preset',
        preset
      };
    }

    fetch('/api/profile/avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: user.nickname,
        avatar
      })
    })
      .then(r => r.json())
      .then(() => {
        user.avatar = avatar;
        localStorage.setItem('bs-user', JSON.stringify(user));
        avatarStatus.textContent = 'Avatar atualizado.';
      })
      .catch(() => {
        avatarStatus.textContent = 'Não consegui atualizar o avatar.';
      });
  });

  changePassword.addEventListener('click', () => {
    const cur = currentPassword.value.trim();
    const nov = newPassword.value.trim();

    if (!cur || !nov) {
      passwordStatus.textContent = 'Eu preciso da senha atual e da nova senha.';
      return;
    }

    fetch('/api/profile/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nickname: user.nickname,
        currentPassword: cur,
        newPassword: nov
      })
    })
      .then(r => r.json())
      .then(data => {
        if (!data || !data.ok) {
          passwordStatus.textContent = data && data.message
            ? data.message
            : 'Não consegui trocar a senha.';
          return;
        }
        passwordStatus.textContent = 'Senha atualizada com sucesso.';
        currentPassword.value = '';
        newPassword.value = '';
      })
      .catch(() => {
        passwordStatus.textContent = 'Não consegui trocar a senha.';
      });
  });
})();
