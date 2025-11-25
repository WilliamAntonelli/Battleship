const mongoose = require('mongoose');

const recordingSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true
    },
    originalName: {
      type: String,
      default: 'video.webm'
    },
    path: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      default: 0
    },
    roomId: {
      type: String,
      default: null
    },
    players: {
      type: [String],
      default: []
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('Recording', recordingSchema);
