const mongoose = require('mongoose');

const AvatarSchema = new mongoose.Schema({
  type: { type: String, default: 'preset' },
  preset: { type: String, default: 'avatar1' },
  url: { type: String }
}, { _id: false });

const UserSchema = new mongoose.Schema({
  nickname: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  avatar: { type: AvatarSchema, default: () => ({}) },
  victories: { type: Number, default: 0 },
  lastVictoryAt: { type: Date },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', UserSchema);
