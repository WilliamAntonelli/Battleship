(function () {
  const socket = io();

  const user = JSON.parse(localStorage.getItem('bs-user') || '{}');
  if (!user.nickname) {
    window.location.href = '/';
    return;
  }

  const playersList = document.getElementById('playersList');
  const queueList = document.getElementById('queueList');
  const rankingList = document.getElementById('rankingList');
  const lobbyCount = document.getElementById('lobbyCount');
  const voteStatus = document.getElementById('voteStatus');
  const chatMessages = document.getElementById('chatMessages');
  const chatInput = document.getElementById('chatInput');
  const chatSend = document.getElementById('chatSend');
  const myBoardEl = document.getElementById('myBoard');
  const enemyBoardEl = document.getElementById('enemyBoard');
  const readyButton = document.getElementById('readyButton');
  const queueButton = document.getElementById('queueButton');
  const gameStatus = document.getElementById('gameStatus');
  const turnLabel = document.getElementById('turnLabel');
  const audioToggle = document.getElementById('audioToggle');

  const localVideo = document.getElementById('localVideo');
  const remoteVideo = document.getElementById('remoteVideo');
  const toggleLocalAudio = document.getElementById('toggleLocalAudio');
  const toggleRemoteAudio = document.getElementById('toggleRemoteAudio');

  const shipDock = document.getElementById('shipDock');
  const shipDockInfo = document.getElementById('shipDockInfo');

  const recordToggle = document.getElementById('recordToggle');
  const recordingsButton = document.getElementById('recordingsButton');
  const profileButton = document.getElementById('profileButton');

  const boardPlayer1Label = document.getElementById('boardPlayer1Label');
  const boardPlayer2Label = document.getElementById('boardPlayer2Label');
  const localNameLabel = document.getElementById('localNameLabel');
  const remoteNameLabel = document.getElementById('remoteNameLabel');

  const size = 10;

  const game = {
    roomId: null,
    isMyTurn: false,
    placing: true,
    myShips: new Set(),
    myShots: new Set(),
    enemyHits: new Set(),
    enemyShots: new Set(),
    finished: false,
    isPlayer: false,
    playerIndex: null, 
    player1Nickname: null,
    player2Nickname: null,
    player1Id: null,
    player2Id: null
  };

  const rtc = {
    pc: null,
    localStream: null,
    audioEnabled: true
  };

  const knownPlayers = new Map();
  const shipPlacements = new Map();
  const voteCounts = new Map();
  let draggingPiece = null;
  let opponentNickname = null;

  const recording = {
    mediaRecorder: null,
    chunks: [],
    stream: null,
    active: false
  };

  function key(x, y) {
    return x + ':' + y;
  }

  function avatarBadge(u) {
    if (!u || !u.avatar) return '😀';
    if (u.avatar.type === 'upload') return '🖼️';
    if (u.avatar.preset === 'avatar2') return '🌊';
    if (u.avatar.preset === 'avatar3') return '🎯';
    return '🚢';
  }

  function renderPlayers(list) {
    playersList.innerHTML = '';
    list.forEach(p => {
      knownPlayers.set(p.nickname, p);
      const li = document.createElement('li');
      li.dataset.nickname = p.nickname;

      const votesCount = voteCounts.get(p.nickname) || 0;
      const voteText = votesCount ? ` (${votesCount}/3)` : '';

      li.innerHTML =
        '<span>' + avatarBadge(p) + '</span>' +
        '<span class="name">' + p.nickname + '</span>' +
        '<span class="vote-counter">' + voteText + '</span>' +
        '<span class="meta">online</span>' +
        (p.nickname !== user.nickname ? '<button data-nick="' + p.nickname + '">votar</button>' : '');

      playersList.appendChild(li);
    });

    playersList.querySelectorAll('button[data-nick]').forEach(btn => {
      btn.addEventListener('click', () => {
        socket.emit('voteKick', { target: btn.dataset.nick });
      });
    });

    lobbyCount.textContent = list.length + ' jogadores no lobby';
  }

  function renderQueue(list) {
    queueList.innerHTML = '';
    list.forEach((p, index) => {
      const li = document.createElement('li');
      li.dataset.joinedAt = p.joinedAt;
      li.dataset.status = p.status || 'queue';
      li.dataset.position = index + 1;
      const posLabel = (index + 1) + '/10';

      li.innerHTML =
        '<span>' + avatarBadge(p) + '</span>' +
        '<span class="name">' + p.nickname + '</span>' +
        '<span class="meta" data-meta="">' + posLabel + '</span>';

      queueList.appendChild(li);
    });
    updateQueueTimes();
  }

  function updateQueueTimes() {
    const now = Date.now();
    Array.from(queueList.children).forEach(li => {
      const joined = Number(li.dataset.joinedAt);
      const status = li.dataset.status || 'queue';
      const pos = li.dataset.position || '';
      const metaSpan = li.querySelector('.meta');
      if (!metaSpan) return;

      if (status === 'playing') {
        metaSpan.textContent = pos + ' · jogando';
        return;
      }

      if (!joined) {
        metaSpan.textContent = pos;
        return;
      }

      const secs = Math.max(0, Math.round((now - joined) / 1000));
      metaSpan.textContent = pos + ' · esperando há ' + secs + 's';
    });
  }

  setInterval(updateQueueTimes, 1000);

  function renderRanking(data) {
    rankingList.innerHTML = '';
    data.forEach((p, idx) => {
      const li = document.createElement('li');
      const last = p.lastVictoryAt ? new Date(p.lastVictoryAt) : null;
      li.innerHTML =
        '<span>' + avatarBadge(p) + '</span>' +
        '<span>' + (idx + 1) + 'º</span>' +
        '<span class="name">' + p.nickname + '</span>' +
        '<span class="meta">' + p.victories + ' vitórias' +
        (last ? ' · ' + last.toLocaleString('pt-BR') : '') + '</span>';
      rankingList.appendChild(li);
    });
  }

  function appendChat(msg) {
    const player = knownPlayers.get(msg.nickname) || {};
    const el = document.createElement('div');
    el.innerHTML =
      '<span>' + avatarBadge(player) + '</span> ' +
      '<strong>' + msg.nickname + ':</strong> ' + msg.text;
    chatMessages.appendChild(el);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }

  chatSend.addEventListener('click', () => {
    const text = chatInput.value.trim();
    if (!text) return;
    socket.emit('chat', { text });
    chatInput.value = '';
  });

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      chatSend.click();
    }
  });

  queueButton.addEventListener('click', () => {
    socket.emit('toggleQueue');
  });

  function createBoards() {
    myBoardEl.innerHTML = '';
    enemyBoardEl.innerHTML = '';

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const myCell = document.createElement('div');
        myCell.className = 'board-cell';
        myCell.dataset.x = x;
        myCell.dataset.y = y;

        myCell.addEventListener('dragover', (e) => {
          if (!draggingPiece || !game.placing || !game.isPlayer) return;
          e.preventDefault();
        });

        myCell.addEventListener('drop', (e) => {
          if (!draggingPiece || !game.placing || !game.isPlayer) return;
          e.preventDefault();
          placeShipFromPiece(draggingPiece, x, y);
        });

        myBoardEl.appendChild(myCell);

        const enemyCell = document.createElement('div');
        enemyCell.className = 'board-cell';
        enemyCell.dataset.x = x;
        enemyCell.dataset.y = y;
        enemyCell.addEventListener('click', () => onEnemyCellClick(x, y));
        enemyBoardEl.appendChild(enemyCell);
      }
    }
  }

  function placeShipFromPiece(piece, startX, startY) {
    if (!game.isPlayer) return;

    const len = parseInt(piece.dataset.size, 10);
    const orientation = piece.dataset.orientation || 'horizontal';
    const cells = [];

    for (let i = 0; i < len; i++) {
      const x = orientation === 'horizontal' ? startX + i : startX;
      const y = orientation === 'horizontal' ? startY : startY + i;

      if (x < 0 || x >= size || y < 0 || y >= size) {
        gameStatus.textContent = 'Eu não deixo o navio sair do tabuleiro.';
        return;
      }
      const k = key(x, y);
      if (game.myShips.has(k)) {
        gameStatus.textContent = 'Aqui já tem parte de outro navio.';
        return;
      }
      cells.push({ x, y });
    }

    cells.forEach(({ x, y }) => {
      const idx = y * size + x;
      const cell = myBoardEl.children[idx];
      if (cell) cell.classList.add('ship');
      game.myShips.add(key(x, y));
    });

    shipPlacements.set(piece, cells);
    piece.classList.add('placed');
    piece.draggable = false;
  }

  function setupDock() {
    if (!shipDock) return;
    const pieces = Array.from(shipDock.querySelectorAll('.ship-piece'));

    pieces.forEach(piece => {
      piece.addEventListener('dragstart', () => {
        if (!game.isPlayer) return;
        if (piece.classList.contains('placed')) return;
        draggingPiece = piece;
      });

      piece.addEventListener('dragend', () => {
        draggingPiece = null;
      });

      piece.addEventListener('click', () => {
        if (!game.isPlayer) return;
        const cells = shipPlacements.get(piece);
        if (!cells) return;
        cells.forEach(({ x, y }) => {
          const idx = y * size + x;
          const cell = myBoardEl.children[idx];
          if (cell) cell.classList.remove('ship');
          game.myShips.delete(key(x, y));
        });
        shipPlacements.delete(piece);
        piece.classList.remove('placed');
        piece.draggable = true;
        gameStatus.textContent = 'Eu deixo reposicionar os navios antes de começar.';
      });

      piece.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (!game.isPlayer) return;
        if (piece.classList.contains('placed')) return;
        const current = piece.dataset.orientation || 'horizontal';
        const next = current === 'horizontal' ? 'vertical' : 'horizontal';
        piece.dataset.orientation = next;
        if (next === 'vertical') piece.classList.add('vertical');
        else piece.classList.remove('vertical');
      });
    });
  }

  readyButton.addEventListener('click', () => {
    if (!game.isPlayer) {
      gameStatus.textContent = 'Eu só marco pronto para quem está jogando esta partida.';
      return;
    }
    if (!game.roomId) {
      gameStatus.textContent = 'Eu só libero o pronto depois de entrar numa partida.';
      return;
    }
    if (!game.placing) {
      gameStatus.textContent = 'Eu já marquei este jogador como pronto.';
      return;
    }

    const pieces = shipDock ? Array.from(shipDock.querySelectorAll('.ship-piece')) : [];
    const placedCount = pieces.filter(p => shipPlacements.has(p)).length;

    if (placedCount !== pieces.length) {
      gameStatus.textContent = 'Eu preciso que todos os navios do dock sejam colocados no tabuleiro.';
      return;
    }

    const shipsArray = Array.from(game.myShips);
    game.placing = false;
    socket.emit('ready', { ships: shipsArray });
    gameStatus.textContent = 'Aguardando oponente ficar pronto.';
  });

  function markBoard(boardEl, x, y, type) {
    const idx = y * size + x;
    const cell = boardEl.children[idx];
    if (!cell) return;
    cell.classList.add(type);
  }

  function onEnemyCellClick(x, y) {
    if (!game.isPlayer) return;
    if (!game.roomId) return;
    if (game.placing) {
      gameStatus.textContent = 'Primeiro eu termino a fase de posicionamento.';
      return;
    }
    if (!game.isMyTurn || game.finished) return;
    const k = key(x, y);
    if (game.myShots.has(k)) return;
    game.myShots.add(k);
    socket.emit('attack', { x, y });
  }

  socket.on('connect', () => {
    socket.emit('joinLobby', { nickname: user.nickname, avatar: user.avatar });
  });

  socket.on('lobbyState', (state) => {
    renderPlayers(state.players);
    renderQueue(state.queue);
  });

  socket.on('chat', appendChat);

  socket.on('voteInfo', (msg) => {
    voteStatus.textContent = msg;
  });

  socket.on('voteUpdate', ({ targetNickname, count }) => {
    voteCounts.set(targetNickname, count);
    const li = playersList.querySelector('li[data-nickname="' + targetNickname + '"]');
    if (li) {
      const span = li.querySelector('.vote-counter');
      if (span) {
        span.textContent = count ? ' (' + count + '/3)' : '';
      }
    }
  });

  socket.on('matchFound', (data) => {
    game.roomId = data.roomId;
    game.placing = true;
    game.myShips.clear();
    game.myShots.clear();
    game.enemyHits.clear();
    game.enemyShots.clear();
    game.finished = false;
    game.isMyTurn = (data.firstTurn === socket.id);
    game.isPlayer = true;

    game.player1Nickname = data.players[0];
    game.player2Nickname = data.players[1];
    game.player1Id = data.playerIds ? data.playerIds[0] : null;
    game.player2Id = data.playerIds ? data.playerIds[1] : null;

    opponentNickname =
      user.nickname === game.player1Nickname
        ? game.player2Nickname
        : game.player1Nickname;

    shipPlacements.clear();
    if (shipDock) {
      shipDock.style.display = '';
      shipDockInfo.style.display = '';
      shipDock.querySelectorAll('.ship-piece').forEach(p => {
        p.classList.remove('placed', 'vertical');
        p.draggable = true;
        p.dataset.orientation = 'horizontal';
      });
    }

    if (user.nickname === game.player1Nickname) {
      game.playerIndex = 0;
      boardPlayer1Label.textContent = user.nickname;
      boardPlayer2Label.textContent = game.player2Nickname;
    } else {
      game.playerIndex = 1;
      boardPlayer1Label.textContent = game.player1Nickname;
      boardPlayer2Label.textContent = user.nickname;
    }

    localNameLabel.textContent = user.nickname;
    remoteNameLabel.textContent = opponentNickname || 'Oponente';

    createBoards();
    gameStatus.textContent = 'Partida criada. Cada jogador arrasta os navios para o tabuleiro e depois clica em pronto.';
    turnLabel.textContent = game.isMyTurn
      ? 'Minha vez (depois do posicionamento).'
      : 'Oponente começa depois da preparação.';
  });

  socket.on('matchView', (data) => {
    game.player1Nickname = data.players[0];
    game.player2Nickname = data.players[1];
    game.player1Id = data.playerIds ? data.playerIds[0] : null;
    game.player2Id = data.playerIds ? data.playerIds[1] : null;

    if (!game.isPlayer) {
      game.roomId = null;
      game.placing = false;
      game.finished = false;
      game.isMyTurn = false;

      boardPlayer1Label.textContent = game.player1Nickname;
      boardPlayer2Label.textContent = game.player2Nickname;

      localNameLabel.textContent = 'Assistindo';
      remoteNameLabel.textContent = game.player1Nickname + ' x ' + game.player2Nickname;

      if (shipDock) {
        shipDock.style.display = 'none';
        shipDockInfo.style.display = 'none';
      }

      createBoards();
      gameStatus.textContent = 'Estou mostrando a partida entre ' +
        game.player1Nickname + ' e ' + game.player2Nickname + '.';
      turnLabel.textContent = '';
    }
  });

  socket.on('gameReady', () => {
    gameStatus.textContent = 'Os dois tabuleiros estão prontos, a partida começou.';
  });

  socket.on('attackResult', (payload) => {
    const { x, y, hit, owner } = payload;

    if (game.isPlayer) {
      if (owner === socket.id) {
        markBoard(enemyBoardEl, x, y, hit ? 'hit' : 'miss');
        game.isMyTurn = false;
      } else {
        markBoard(myBoardEl, x, y, hit ? 'hit' : 'miss');
        game.isMyTurn = true;
      }
    } else {
      if (!game.player1Id || !game.player2Id) return;
      if (owner === game.player1Id) {
        markBoard(enemyBoardEl, x, y, hit ? 'hit' : 'miss');
      } else if (owner === game.player2Id) {
        markBoard(myBoardEl, x, y, hit ? 'hit' : 'miss');
      }
    }

    turnLabel.textContent = game.isPlayer
      ? (game.isMyTurn ? 'Minha vez de atacar.' : 'Oponente está jogando.')
      : '';
  });

  socket.on('gameOver', (payload) => {
    game.finished = true;

    const vencedor = payload.winnerNickname || 'alguém';
    const proximo = payload.nextOpponentNickname || null;

    let msg = 'Vitória de ' + vencedor + '.';
    if (proximo) {
      msg += ' Próximo confronto: ' + vencedor + ' x ' + proximo + '.';
    }

    gameStatus.textContent = msg;
    alert(msg);
  });

  socket.on('kicked', () => {
    alert('Eu trato este jogador como removido do lobby.');
    window.location.href = '/';
  });

  socket.on('queueStatus', (msg) => {
    gameStatus.textContent = msg;
  });

  fetch('/api/game/ranking')
    .then(r => r.json())
    .then(renderRanking)
    .catch(() => {});

  async function initMedia() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      rtc.localStream = stream;
      localVideo.srcObject = stream;
    } catch (err) {
      console.error('Erro ao pegar mídia', err);
    }
  }

  function createPeer() {
    if (rtc.pc) return;
    const pc = new RTCPeerConnection({
      iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
    });

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        socket.emit('signal', { candidate: event.candidate });
      }
    };

    pc.ontrack = (event) => {
      remoteVideo.srcObject = event.streams[0];
    };

    if (rtc.localStream) {
      rtc.localStream.getTracks().forEach(t => pc.addTrack(t, rtc.localStream));
    }

    rtc.pc = pc;
  }

  socket.on('signal', async (data) => {
    createPeer();
    const pc = rtc.pc;

    if (data.offer) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('signal', { answer });
    } else if (data.answer) {
      await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
    } else if (data.candidate) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      } catch (err) {
        console.error(err);
      }
    }
  });

  socket.on('startWebRTC', async (payload) => {
    await initMedia();
    createPeer();
    if (payload.initiator) {
      const offer = await rtc.pc.createOffer();
      await rtc.pc.setLocalDescription(offer);
      socket.emit('signal', { offer });
    }
  });

  toggleLocalAudio.addEventListener('click', () => {
    if (!rtc.localStream) return;
    rtc.audioEnabled = !rtc.audioEnabled;
    rtc.localStream.getAudioTracks().forEach(t => t.enabled = rtc.audioEnabled);
    toggleLocalAudio.querySelector('span').textContent = rtc.audioEnabled ? '🔊' : '🔇';
  });

  toggleRemoteAudio.addEventListener('click', () => {
    if (!remoteVideo) return;
    remoteVideo.muted = !remoteVideo.muted;
    toggleRemoteAudio.querySelector('span').textContent = remoteVideo.muted ? '🔇' : '🔊';
  });

  audioToggle.addEventListener('click', () => {
    const muted = localVideo.muted;
    localVideo.muted = !muted;
    audioToggle.querySelector('span').textContent = muted ? '🔊' : '🔇';
  });

  async function startRecording() {
    if (recording.active) return;
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true
      });

      const mr = new MediaRecorder(stream);
      recording.stream = stream;
      recording.mediaRecorder = mr;
      recording.chunks = [];
      recording.active = true;

      stream.getTracks().forEach(track => {
        track.addEventListener('ended', () => {
          if (recording.mediaRecorder && recording.mediaRecorder.state !== 'inactive') {
            recording.mediaRecorder.stop();
          }
        });
      });

      mr.ondataavailable = (e) => {
        if (e.data && e.data.size) {
          recording.chunks.push(e.data);
        }
      };

      mr.onstop = () => {
        finalizeRecording();
      };

      mr.onerror = (e) => {
        console.error('Erro no MediaRecorder', e.error || e);
        gameStatus.textContent = 'Deu erro na gravação.';
        recording.active = false;
        recordToggle.querySelector('span').textContent = '⏺';
        recordToggle.lastElementChild.textContent = 'gravar';
      };

      mr.start();
      recordToggle.querySelector('span').textContent = '⏹';
      recordToggle.lastElementChild.textContent = 'gravando';
      gameStatus.textContent = 'Eu comecei a gravar esta partida.';
    } catch (e) {
      console.error('Erro ao iniciar gravação', e);
      gameStatus.textContent = 'Não consegui iniciar a gravação.';
    }
  }

  function stopRecording() {
    if (!recording.active || !recording.mediaRecorder) return;
    if (recording.mediaRecorder.state !== 'inactive') {
      recording.mediaRecorder.stop();
    }
    recording.active = false;
    recordToggle.querySelector('span').textContent = '⏺';
    recordToggle.lastElementChild.textContent = 'gravar';
    gameStatus.textContent = 'Eu parei a gravação, estou salvando o arquivo.';
  }

  async function finalizeRecording() {
    try {
      if (recording.stream) {
        recording.stream.getTracks().forEach(t => t.stop());
      }

      const blob = new Blob(recording.chunks, { type: 'video/webm' });
      if (!blob.size) {
        recording.mediaRecorder = null;
        recording.stream = null;
        recording.chunks = [];
        recording.active = false;
        recordToggle.querySelector('span').textContent = '⏺';
        recordToggle.lastElementChild.textContent = 'gravar';
        return;
      }

      const form = new FormData();
      form.append('file', blob, 'battleship-' + Date.now() + '.webm');
      form.append('roomId', game.roomId || '');
      form.append('playerNickname', user.nickname || '');
      if (opponentNickname) {
        form.append('opponentNickname', opponentNickname);
      }

      const res = await fetch('/api/recordings', {
        method: 'POST',
        body: form
      });

      if (!res.ok) {
        gameStatus.textContent = 'Não consegui salvar a gravação.';
      } else {
        gameStatus.textContent = 'Eu salvei a gravação desta partida.';
      }
    } catch (e) {
      console.error('Erro ao finalizar gravação', e);
      gameStatus.textContent = 'Não consegui salvar a gravação.';
    } finally {
      recording.mediaRecorder = null;
      recording.stream = null;
      recording.chunks = [];
      recording.active = false;
      recordToggle.querySelector('span').textContent = '⏺';
      recordToggle.lastElementChild.textContent = 'gravar';
    }
  }

  if (recordToggle) {
    recordToggle.addEventListener('click', () => {
      if (!recording.active) startRecording();
      else stopRecording();
    });
  }

  if (recordingsButton) {
    recordingsButton.addEventListener('click', () => {
      window.location.href = '/recordings.html';
    });
  }

  if (profileButton) {
    profileButton.addEventListener('click', () => {
      window.location.href = '/profile.html';
    });
  }

  createBoards();
  setupDock();
  initMedia();
})();



