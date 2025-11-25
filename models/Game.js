const mongoose = require('mongoose');

const CellSchema = new mongoose.Schema({
  x: Number,
  y: Number
}, { _id: false });

const BoardSchema = new mongoose.Schema({
  owner: String,
  ships: [CellSchema],
  hits: [CellSchema],
  misses: [CellSchema]
}, { _id: false });

const GameSchema = new mongoose.Schema({
  roomId: { type: String, index: true },
  players: [String],
  boards: [BoardSchema],
  winner: String,
  status: { type: String, default: 'waiting' },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Game', GameSchema);
