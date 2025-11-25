(function () {
  const recsList = document.getElementById('recsList');
  const recsCount = document.getElementById('recsCount');
  const replayVideo = document.getElementById('replayVideo');
  const replayInfo = document.getElementById('replayInfo');

  function renderList(items) {
    console.log('renderList() recebeu', items);

    recsList.innerHTML = '';

    if (!items || !items.length) {
      const li = document.createElement('li');
      li.textContent = 'Nenhuma gravação disponível.';
      recsList.appendChild(li);
      recsCount.textContent = '0 replays';
      if (replayVideo) {
        replayVideo.removeAttribute('src');
        replayVideo.load();
      }
      if (replayInfo) replayInfo.textContent = '';
      return;
    }

    recsCount.textContent = items.length + ' replays';

    items.forEach(rec => {
      const li = document.createElement('li');
      const date = rec.createdAt ? new Date(rec.createdAt) : null;
      const players = (rec.players && rec.players.length)
        ? rec.players.join(' x ')
        : (rec.originalName || 'partida');

      li.innerHTML =
        '<span class="name">' + players + '</span>' +
        '<span class="meta">' + (date ? date.toLocaleString('pt-BR') : '') + '</span>';

      li.style.cursor = 'pointer';

      li.addEventListener('click', () => {
        const url = '/api/recordings/' + rec.id;
        console.log('Reproduzindo gravação', rec.id, 'URL', url);

        if (replayVideo) {
          replayVideo.src = url;
          replayVideo.load();
          replayVideo.play().catch(() => {});
        }

        if (replayInfo) {
          const when = date ? date.toLocaleString('pt-BR') : '(sem data)';
          replayInfo.textContent =
            'Reprodução de ' + players + ' em ' + when;
        }
      });

      recsList.appendChild(li);
    });
  }

  console.log('Carregando lista de gravações...');

  fetch('/api/recordings')
    .then(async (r) => {
      console.log('GET /api/recordings status:', r.status);
      const text = await r.text();
      console.log('Resposta bruta de /api/recordings:', text);

      let data;
      try {
        data = JSON.parse(text);
      } catch (err) {
        console.error('Erro ao parsear JSON de /api/recordings:', err);
        throw err;
      }
      return data;
    })
    .then(renderList)
    .catch((err) => {
      console.error('Erro ao buscar gravações:', err);
      recsList.innerHTML = '';
      const li = document.createElement('li');
      li.textContent = 'Não consegui carregar as gravações.';
      recsList.appendChild(li);
      recsCount.textContent = '';
      if (replayInfo) {
        replayInfo.textContent = 'Erro ao carregar lista de replays. Veja o console do navegador.';
      }
    });
})();

