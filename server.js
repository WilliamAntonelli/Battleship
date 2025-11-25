require('dotenv').config();
const path = require('path');
const http = require('http');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const gameRoutes = require('./routes/gameRoutes');
const recordingRoutes = require('./routes/recordingRoutes');
const profileRoutes = require('./routes/profileRoutes');
const Game = require('./models/Game');
const User = require('./models/User');

connectDB();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(cookieParser());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/game', gameRoutes);
app.use('/api/recordings', recordingRoutes);
app.use('/api/profile', profileRoutes);

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});


const lobbyState = {
  players: new Map(), 
  queue: [],          
  currentMatch: null  
};

// votos de ban
const votes = new Map(); 

function broadcastLobby() {
  const players = Array.from(lobbyState.players.values());

  const queue = lobbyState.queue.map((q, index) => ({
    socketId: q.socketId,
    nickname: q.nickname,
    avatar: q.avatar,
    joinedAt: q.joinedAt,
    status: q.status || 'queue',
    position: index + 1
  }));

  io.emit('lobbyState', { players, queue });
}

async function startMatchFromQueue() {
  if (lobbyState.currentMatch) return;
  if (lobbyState.queue.length < 2) return;

  const p1 = lobbyState.queue[0];
  const p2 = lobbyState.queue[1];

  const s1 = io.sockets.sockets.get(p1.socketId);
  const s2 = io.sockets.sockets.get(p2.socketId);

  if (!s1 || !s2) {
    lobbyState.queue = lobbyState.queue.filter(
      q => io.sockets.sockets.has(q.socketId)
    );
    broadcastLobby();
    return startMatchFromQueue();
  }

  p1.status = 'playing';
  p2.status = 'playing';

  const roomId =
    'room-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);

  const game = await Game.create({
    roomId,
    players: [p1.socketId, p2.socketId],
    boards: [],
    status: 'placing'
  });

  lobbyState.currentMatch = {
    roomId,
    gameId: game._id,
    player1Id: p1.socketId,
    player2Id: p2.socketId
  };

  s1.join(roomId);
  s2.join(roomId);
  s1.data.roomId = roomId;
  s2.data.roomId = roomId;

  const firstTurn = game.players[0];

  s1.emit('matchFound', {
    roomId,
    firstTurn,
    players: [p1.nickname, p2.nickname],
    playerIds: [p1.socketId, p2.socketId]
  });
  s2.emit('matchFound', {
    roomId,
    firstTurn,
    players: [p1.nickname, p2.nickname],
    playerIds: [p1.socketId, p2.socketId]
  });

  io.emit('matchView', {
    roomId,
    players: [p1.nickname, p2.nickname],
    playerIds: [p1.socketId, p2.socketId]
  });

  broadcastLobby();
}

async function checkMatches() {
  if (!lobbyState.currentMatch) {
    await startMatchFromQueue();
  }
}

io.on('connection', socket => {
  console.log('Novo cliente conectado', socket.id);

  socket.on('joinLobby', payload => {
    lobbyState.players.set(socket.id, {
      socketId: socket.id,
      nickname: payload.nickname,
      avatar: payload.avatar
    });
    socket.data.nickname = payload.nickname;
    socket.data.avatar = payload.avatar;
    broadcastLobby();
  });

  socket.on('disconnect', () => {
    const nick = socket.data.nickname;

    lobbyState.players.delete(socket.id);

    const idx = lobbyState.queue.findIndex(q => q.socketId === socket.id);
    if (idx >= 0) {
      lobbyState.queue.splice(idx, 1);
    }

    if (
      lobbyState.currentMatch &&
      (lobbyState.currentMatch.player1Id === socket.id ||
        lobbyState.currentMatch.player2Id === socket.id)
    ) {
      const otherId =
        lobbyState.currentMatch.player1Id === socket.id
          ? lobbyState.currentMatch.player2Id
          : lobbyState.currentMatch.player1Id;

      const otherInQueue = lobbyState.queue.find(q => q.socketId === otherId);
      if (otherInQueue) {
        otherInQueue.status = 'queue';
      }

      lobbyState.currentMatch = null;
      checkMatches();
    }

    if (nick) {
      votes.delete(nick);
    }

    broadcastLobby();
  });

  socket.on('chat', msg => {
    const nickname = socket.data.nickname || 'Anônimo';
    io.emit('chat', {
      nickname,
      avatar: socket.data.avatar,
      text: msg.text
    });
  });

  socket.on('toggleQueue', () => {
    const existingIndex = lobbyState.queue.findIndex(
      q => q.socketId === socket.id
    );

    if (existingIndex >= 0) {
      const entry = lobbyState.queue[existingIndex];
      if (entry.status === 'playing') {
        socket.emit('queueStatus', 'Eu não tiro da fila enquanto estou jogando.');
      } else {
        lobbyState.queue.splice(existingIndex, 1);
        socket.emit('queueStatus', 'Saí da fila.');
      }
    } else {
      if (lobbyState.queue.length >= 10) {
        socket.emit('queueStatus', 'Fila cheia (10 jogadores).');
      } else {
        lobbyState.queue.push({
          socketId: socket.id,
          nickname: socket.data.nickname,
          avatar: socket.data.avatar,
          joinedAt: Date.now(),
          status: 'queue'
        });
        socket.emit('queueStatus', 'Entrei na fila.');
      }
    }

    broadcastLobby();
    checkMatches();
  });

  socket.on('voteKick', ({ target }) => {
    const voterNick = socket.data.nickname;
    if (!target || !voterNick || target === voterNick) return;

    if (!votes.has(target)) votes.set(target, new Set());
    const set = votes.get(target);
    set.add(voterNick);

    const count = set.size;
    io.emit('voteUpdate', { targetNickname: target, count });

    if (count >= 3) {
      const targetSocket = Array.from(io.sockets.sockets.values()).find(
        s => s.data && s.data.nickname === target
      );
      if (targetSocket) {
        targetSocket.emit('kicked');
        targetSocket.disconnect(true);
      }
      votes.delete(target);
      io.emit('voteUpdate', { targetNickname: target, count: 0 });
    }
  });

  socket.on('ready', async ({ ships }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const game = await Game.findOne({ roomId });
    if (!game) return;

    if (!Array.isArray(ships) || ships.length === 0) return;

    const fullBoard = ships.map(s => {
      const [x, y] = s.split(':').map(Number);
      return { x, y };
    });

    let board = {
      owner: socket.id,
      ships: fullBoard,
      hits: [],
      misses: []
    };

    let idx = game.boards.findIndex(b => b.owner === socket.id);
    if (idx >= 0) game.boards[idx] = board;
    else game.boards.push(board);

    await game.save();

    if (game.boards.length === 2) {
      game.status = 'playing';
      await game.save();

      io.emit('gameReady', { roomId });

      if (lobbyState.currentMatch && lobbyState.currentMatch.roomId === roomId) {
        io.to(roomId).emit('startWebRTC', {
          initiator: game.players[0] === socket.id
        });
      }
    }
  });

  socket.on('attack', async ({ x, y }) => {
    const roomId = socket.data.roomId;
    if (!roomId) return;

    const game = await Game.findOne({ roomId });
    if (!game || game.status !== 'playing') return;

    const attacker = socket.id;
    const attackerIndex = game.players.indexOf(attacker);
    if (attackerIndex === -1) return;

    const defenderId = game.players[1 - attackerIndex];
    const defenderBoard = game.boards.find(b => b.owner === defenderId);
    if (!defenderBoard) return;

    const alreadyHit = defenderBoard.hits.some(c => c.x === x && c.y === y);
    const alreadyMiss = defenderBoard.misses.some(c => c.x === x && c.y === y);
    if (alreadyHit || alreadyMiss) return;

    const hit = defenderBoard.ships.some(c => c.x === x && c.y === y);

    if (hit) defenderBoard.hits.push({ x, y });
    else defenderBoard.misses.push({ x, y });

    await game.save();

    io.emit('attackResult', {
      x,
      y,
      hit,
      owner: attacker
    });

    if (defenderBoard.hits.length >= defenderBoard.ships.length) {
      game.status = 'finished';
      game.winner = attacker;
      await game.save();

      const winner = attacker;
      const loser = defenderId;

      const winnerPlayer = lobbyState.players.get(winner);
      const loserPlayer = lobbyState.players.get(loser);

      if (winnerPlayer) {
        User.findOneAndUpdate(
          { nickname: winnerPlayer.nickname },
          { $inc: { victories: 1 }, $set: { lastVictoryAt: new Date() } }
        ).exec();
      }

      let nextOpponentNickname = null;

      const q = lobbyState.queue;

      const idxWinner = q.findIndex(p => p.socketId === winner);
      const idxLoser = q.findIndex(p => p.socketId === loser);

      if (idxLoser !== -1) {
        const [loserEntry] = q.splice(idxLoser, 1);
        if (loserEntry) {
          loserEntry.status = 'queue';
          loserEntry.joinedAt = Date.now();
          q.push(loserEntry);
        }
      }

      if (idxWinner !== -1 && q[0] && q[0].socketId === winner) {
        q[0].status = 'playing';
        if (q[1]) {
          nextOpponentNickname = q[1].nickname;
          q[1].status = 'playing';
        }
      }

      lobbyState.currentMatch = null;

      const winnerNickname = winnerPlayer ? winnerPlayer.nickname : 'desconhecido';
      const loserNickname = loserPlayer ? loserPlayer.nickname : 'desconhecido';

      io.emit('gameOver', {
        winner,
        winnerNickname,
        loserNickname,
        nextOpponentNickname
      });

      broadcastLobby();
      checkMatches();
    }
  });

  socket.on('signal', payload => {
    const roomId = socket.data.roomId;
    if (roomId) socket.to(roomId).emit('signal', payload);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Servidor HTTP na porta ' + PORT);
});



