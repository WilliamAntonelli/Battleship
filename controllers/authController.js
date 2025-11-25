const bcrypt = require('bcrypt');
const User = require('../models/User');

const createAvatarFromBody = (body) => {
  if (body.avatarType === 'upload' && body.avatarUrl) {
    return { type: 'upload', url: body.avatarUrl };
  }
  const preset = body.avatarPreset || 'avatar1';
  return { type: 'preset', preset };
};

exports.register = async (req, res) => {
  try {
    const { nickname, password } = req.body;

    if (!nickname || !password) {
      return res.status(400).json({ message: 'Dados incompletos.' });
    }

    const existing = await User.findOne({ nickname });
    if (existing) {
      return res.status(409).json({ message: 'Nickname em uso.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const avatar = createAvatarFromBody(req.body);

    const user = await User.create({ nickname, passwordHash, avatar });
    res.status(201).json({
      id: user._id,
      nickname: user.nickname,
      avatar: user.avatar,
      victories: user.victories,
      lastVictoryAt: user.lastVictoryAt
    });
  } catch (err) {
    console.error('Erro no registro', err);
    res.status(500).json({ message: 'Erro interno.' });
  }
};

exports.login = async (req, res) => {
  try {
    const { nickname, password } = req.body;

    const user = await User.findOne({ nickname });
    if (!user) {
      return res.status(401).json({ message: 'Credenciais inválidas.' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ message: 'Credenciais inválidas.' });
    }

    res.json({
      id: user._id,
      nickname: user.nickname,
      avatar: user.avatar,
      victories: user.victories,
      lastVictoryAt: user.lastVictoryAt
    });
  } catch (err) {
    console.error('Erro no login', err);
    res.status(500).json({ message: 'Erro interno.' });
  }
};

exports.updateProfile = async (req, res) => {
  try {
    const { userId } = req.params;
    const { password, avatarType, avatarPreset, avatarUrl } = req.body;

    const updates = {};
    if (password) {
      updates.passwordHash = await bcrypt.hash(password, 10);
    }
    if (avatarType || avatarPreset || avatarUrl) {
      updates.avatar = {
        type: avatarType || 'preset',
        preset: avatarPreset || 'avatar1',
        url: avatarUrl || undefined
      };
    }

    const user = await User.findByIdAndUpdate(userId, updates, { new: true });
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado.' });
    }

    res.json({
      id: user._id,
      nickname: user.nickname,
      avatar: user.avatar,
      victories: user.victories,
      lastVictoryAt: user.lastVictoryAt
    });
  } catch (err) {
    console.error('Erro ao editar perfil', err);
    res.status(500).json({ message: 'Erro interno.' });
  }
};
