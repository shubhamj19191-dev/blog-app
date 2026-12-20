const mongoose = require('mongoose');

// One document per login. Only a hash of the token is stored, so a leaked database can't log anyone in.
const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true, unique: true },
  user:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  expiresAt: { type: Date, required: true, expires: 0 } // MongoDB removes expired sessions itself
});

module.exports = mongoose.model('Session', sessionSchema);
