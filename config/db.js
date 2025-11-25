const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/battleship';
    await mongoose.connect(uri, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    console.log('MongoDB conectado.');
  } catch (err) {
    console.error('Erro ao conectar no MongoDB', err);
    process.exit(1);
  }
};

module.exports = connectDB;
