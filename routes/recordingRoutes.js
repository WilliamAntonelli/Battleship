const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Recording = require('../models/Recording');

const uploadDir = path.join(__dirname, '..', 'recordings');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const upload = multer({
  dest: uploadDir
});

// Limites
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024; // 1GB
const MAX_AGE_MS = 15 * 24 * 60 * 60 * 1000; // 15 dias

// ======== FUNÇÃO DE LIMPEZA ========
async function cleanupOldRecordings() {
  const now = Date.now();
  const all = await Recording.find().sort({ createdAt: 1 }).exec();

  // Remove gravações muito antigas
  for (let rec of all) {
    if (rec.createdAt && (now - rec.createdAt.getTime() > MAX_AGE_MS)) {
      try {
        if (fs.existsSync(rec.path)) fs.unlinkSync(rec.path);
      } catch (e) {}
      await Recording.deleteOne({ _id: rec._id });
    }
  }

  // Recalcula espaço total
  const remaining = await Recording.find().sort({ createdAt: 1 }).exec();
  let total = remaining.reduce((sum, r) => sum + (r.size || 0), 0);

  // Apaga as mais antigas até ficar menor que 1GB
  for (let rec of remaining) {
    if (total <= MAX_TOTAL_BYTES) break;
    try {
      if (fs.existsSync(rec.path)) fs.unlinkSync(rec.path);
    } catch (e) {}
    total -= rec.size || 0;
    await Recording.deleteOne({ _id: rec._id });
  }
}

router.post('/', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Sem arquivo enviado' });
    }

    console.log('POST /api/recordings BODY:', req.body);
    console.log('POST /api/recordings FILE:', {
      path: req.file.path,
      size: req.file.size,
      originalname: req.file.originalname
    });

    const { roomId, playerNickname, opponentNickname } = req.body;

    const players = [];
    if (playerNickname) players.push(playerNickname);
    if (opponentNickname && opponentNickname !== playerNickname) {
      players.push(opponentNickname);
    }

    const rec = await Recording.create({
      filename: req.file.filename,
      originalName: req.file.originalname || 'video.webm',
      path: req.file.path,
      size: req.file.size,
      roomId: roomId || null,
      players
    });

    console.log('Gravação criada com id:', rec._id.toString());

    await cleanupOldRecordings();

    res.json({ id: rec._id, message: 'Gravação salva com sucesso' });
  } catch (e) {
    console.error('Erro ao salvar gravação:', e);
    res.status(500).json({ message: 'Erro interno ao salvar gravação' });
  }
});

router.get('/', async (req, res) => {
  try {
    console.log('GET /api/recordings - listando gravações');

    const list = await Recording.find({})
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    console.log('GET /api/recordings ->', list.length, 'itens');

    res.json(
      list.map(r => ({
        id: r._id,
        originalName: r.originalName,
        players: r.players,
        createdAt: r.createdAt
      }))
    );
  } catch (e) {
    console.error('Erro ao listar gravações:', e);
    res.status(500).json({ message: 'Erro interno ao listar gravações' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const rec = await Recording.findById(req.params.id).exec();
    if (!rec) return res.status(404).send('Não encontrado');

    console.log('STREAM /api/recordings/' + req.params.id + ' ->', rec.path);

    res.setHeader('Content-Type', 'video/webm');
    fs.createReadStream(rec.path).pipe(res);
  } catch (e) {
    console.error('Erro ao carregar gravação:', e);
    res.status(500).send('Erro interno ao carregar gravação');
  }
});

module.exports = router;



