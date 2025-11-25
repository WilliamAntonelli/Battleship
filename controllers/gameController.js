const User = require('../models/User');
const Game = require('../models/Game');

exports.getRanking = async (req, res) => {
  try {
    const players = await User.find({ victories: { $gt: 0 } })
      .sort({ victories: -1, lastVictoryAt: -1 })
      .limit(50)
      .lean();

    res.json(players.map(p => ({
      id: p._id,
      nickname: p.nickname,
      avatar: p.avatar,
      victories: p.victories,
      lastVictoryAt: p.lastVictoryAt
    })));
  } catch (err) {
    console.error('Erro ao buscar ranking', err);
    res.status(500).json({ message: 'Erro interno.' });
  }
};

exports.getLobbySnapshot = async (req, res) => {
  try {
    const games = await Game.find({ status: { $in: ['waiting', 'playing'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    res.json(games);
  } catch (err) {
    console.error('Erro ao buscar lobby', err);
    res.status(500).json({ message: 'Erro interno.' });
  }
};
