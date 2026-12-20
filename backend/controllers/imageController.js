const Image = require('../models/Image');

// Trust the file's first bytes, not the type the browser claims
const detectType = (data) => {
  if (data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (data.toString('latin1', 0, 4) === 'RIFF' && data.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
};

const uploadImage = async (req, res) => {
  const type = Buffer.isBuffer(req.body) && detectType(req.body);
  if (!type) return res.status(400).json({ message: 'Choose a JPG, PNG or WebP image' });
  const image = await Image.create({ owner: req.user._id, type, data: req.body });
  res.status(201).json({ _id: image._id });
};

const getImage = async (req, res) => {
  const image = await Image.findById(req.params.id);
  if (!image) return res.status(404).json({ message: 'Image not found' });
  res.set({
    'Content-Type': image.type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff'
  });
  res.send(image.data);
};

module.exports = { uploadImage, getImage };
