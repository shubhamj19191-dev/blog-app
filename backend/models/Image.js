const mongoose = require('mongoose');

// Images live in MongoDB because most free hosts delete files saved on the server's disk
const imageSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type:  { type: String, required: true },
    data:  { type: Buffer, required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Image', imageSchema);
