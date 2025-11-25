const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');

router.post('/avatar', async (req, res) => {
  try {
    const { nickname, avatar } = req.body;

    if (!nickname || !avatar) {
      return res.status(400).json({ message: 'Dados insuficientes' });
    }

    const user = await User.findOneAndUpdate(
      { nickname },
      { avatar },
      { new: true }
    ).lean();

    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    res.json({ ok: true });
  } catch (e) {
    console.error('Erro ao atualizar avatar:', e);
    res.status(500).json({ message: 'Erro interno ao atualizar avatar' });
  }
});

router.post('/password', async (req, res) => {
  try {
    const { nickname, currentPassword, newPassword } = req.body;

    if (!nickname || !currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Dados insuficientes' });
    }

    const user = await User.findOne({ nickname }).exec();
    if (!user) {
      return res.status(404).json({ message: 'Usuário não encontrado' });
    }

    const ok = await bcrypt.compare(currentPassword, user.password);
    if (!ok) {
      return res.status(400).json({ message: 'Senha atual incorreta' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    user.password = hash;
    await user.save();

    res.json({ ok: true });
  } catch (e) {
    console.error('Erro ao atualizar senha:', e);
    res.status(500).json({ message: 'Erro interno ao atualizar senha' });
  }
});

module.exports = router;
