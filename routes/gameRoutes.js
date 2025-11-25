const express = require('express');
const router = express.Router();
const gameController = require('../controllers/gameController');

router.get('/ranking', gameController.getRanking);
router.get('/lobby', gameController.getLobbySnapshot);

module.exports = router;
