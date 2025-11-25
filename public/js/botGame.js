(function () {
  const size = 10;
  const shipSpecs = [4, 3, 3, 2, 2, 2];

  const playerBoardEl = document.getElementById('playerBoard');
  const botBoardEl = document.getElementById('botBoard');
  const logList = document.getElementById('logList') || null;
  const botStatus = document.getElementById('botStatus');
  const playerInfo = document.getElementById('playerInfo');
  const turnInfo = document.getElementById('turnInfo') || null;
  const scoreInfo = document.getElementById('scoreInfo') || null;

  const user = JSON.parse(localStorage.getItem('bs-user') || '{}');
  if (playerInfo && user.nickname) {
    playerInfo.textContent = user.nickname;
  }

  const state = {
    playerShips: new Set(),
    botShips: new Set(),
    playerHits: new Set(),
    botHits: new Set(),
    playerTurn: true,
    finished: false
  };

  function key(x, y) {
    return x + ':' + y;
  }

  function randomInt(max) {
    return Math.floor(Math.random() * max);
  }

  function canPlaceShip(cellSet, shipCells) {
    for (const c of shipCells) {
      if (c.x < 0 || c.x >= size || c.y < 0 || c.y >= size) return false;
      if (cellSet.has(key(c.x, c.y))) return false;
    }
    return true;
  }

  function placeShips(set) {
    const occupied = new Set();
    for (const len of shipSpecs) {
      let placed = false;
      let attempts = 0;
      while (!placed && attempts < 200) {
        attempts++;
        const horizontal = Math.random() < 0.5;
        const startX = randomInt(size);
        const startY = randomInt(size);

        const shipCells = [];
        for (let i = 0; i < len; i++) {
          const x = horizontal ? startX + i : startX;
          const y = horizontal ? startY : startY + i;
          shipCells.push({ x, y });
        }

        if (!canPlaceShip(occupied, shipCells)) continue;

        for (const c of shipCells) {
          occupied.add(key(c.x, c.y));
          set.add(key(c.x, c.y));
        }

        placed = true;
      }
    }
  }

  function createBoard(el, isBot) {
    el.innerHTML = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const cell = document.createElement('div');
        cell.className = 'board-cell';

        if (!isBot && state.playerShips.has(key(x, y))) {
          cell.classList.add('ship');
        }

        if (isBot) {
          cell.addEventListener('click', () => onBotCellClick(x, y, cell));
        }

        el.appendChild(cell);
      }
    }
  }

  function appendLog(text) {
    if (!logList) return;
    const li = document.createElement('li');
    li.textContent = text;
    logList.prepend(li);
  }

  function refreshInfo() {
    if (turnInfo) {
      turnInfo.textContent = state.finished
        ? 'Partida encerrada.'
        : state.playerTurn ? 'Minha vez de atacar.' : 'Bot está jogando.';
    }

    if (scoreInfo) {
      scoreInfo.textContent =
        'Eu ' + state.playerHits.size + ' × ' + state.botHits.size + ' Bot';
    }
  }

  function handleShot(targetShips, targetHits, x, y) {
    const k = key(x, y);
    if (targetHits.has(k)) return null;
    targetHits.add(k);
    return { hit: targetShips.has(k), k };
  }

  function markCell(el, x, y, hit) {
    const idx = y * size + x;
    const cell = el.children[idx];
    if (cell) cell.classList.add(hit ? 'hit' : 'miss');
  }

  function checkEnd() {
    if (state.playerHits.size >= state.botShips.size) {
      state.finished = true;
      if (botStatus) botStatus.textContent = 'Eu afundei todos os navios do bot.';
      appendLog('Vitória contra o bot.');
    } else if (state.botHits.size >= state.playerShips.size) {
      state.finished = true;
      if (botStatus) botStatus.textContent = 'O bot venceu desta vez.';
      appendLog('Derrota para o bot.');
    }
  }

  function botMove() {
    if (state.finished) return;
    let x, y, k;
    do {
      x = randomInt(size);
      y = randomInt(size);
      k = key(x, y);
    } while (state.botHits.has(k));

    const result = handleShot(state.playerShips, state.botHits, x, y);
    if (!result) return;

    markCell(playerBoardEl, x, y, result.hit);
    appendLog(
      'Bot atira em ' +
        (x + 1) +
        ',' +
        (y + 1) +
        (result.hit ? ' e acerta.' : ' e erra.')
    );

    checkEnd();
    if (!state.finished) state.playerTurn = true;
    refreshInfo();
  }

  function onBotCellClick(x, y, cell) {
    if (state.finished) return;
    if (!state.playerTurn) return;
    if (cell.classList.contains('hit') || cell.classList.contains('miss')) return;

    const result = handleShot(state.botShips, state.playerHits, x, y);
    if (!result) return;

    markCell(botBoardEl, x, y, result.hit);
    appendLog(
      'Eu atiro em ' +
        (x + 1) +
        ',' +
        (y + 1) +
        (result.hit ? ' e acerto.' : ' e erro.')
    );

    checkEnd();
    state.playerTurn = false;
    refreshInfo();

    if (!state.finished) setTimeout(botMove, 700);
  }

  placeShips(state.playerShips);
  placeShips(state.botShips);

  createBoard(playerBoardEl, false);
  createBoard(botBoardEl, true);

  if (botStatus) {
    botStatus.textContent = 'Navios: 1×4, 2×3, 3×2. Boa sorte!';
  }
  refreshInfo();
})();


