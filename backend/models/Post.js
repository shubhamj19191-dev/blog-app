const mongoose = require('mongoose');

const postSchema = new mongoose.Schema(
  {
    title:    { type: String, required: true, trim: true, maxlength: 150 },
    author:   { type: String, required: true, trim: true },
    owner:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // missing on posts made before login existed
    content:  { type: String, required: true, maxlength: 50000 },
    tags:     { type: [String], index: true },
    image:    { type: mongoose.Schema.Types.ObjectId, ref: 'Image' },
    likes:    { type: Number, default: 0 },
    likedBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    comments: { type: Number, default: 0 },
    views:    { type: Number, default: 0 },
    editedAt: Date
  },
  { timestamps: true }
);

postSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Post', postSchema);
