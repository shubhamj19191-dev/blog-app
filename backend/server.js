const express = require('express');
const cors = require('cors');
require('dotenv').config();
const connectDB = require('./config/db');
const { loadUser } = require('./middleware/auth');
const adminRoutes = require('./routes/adminRoutes');
const authRoutes = require('./routes/authRoutes');
const imageRoutes = require('./routes/imageRoutes');
const postRoutes = require('./routes/postRoutes');

const app = express();

connectDB();

app.use(cors({ exposedHeaders: ['X-Total-Count'] }));
app.use(express.json({ limit: '300kb' }));

app.get('/', (req, res) => res.send('Blog API is running'));
app.use('/api', loadUser);
app.use('/api/admin', adminRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/posts', postRoutes);

// Express 5 sends errors from async routes here
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.name === 'CastError') return res.status(404).json({ message: 'Not found' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'That is too large to upload' });
  if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ message: 'Bad request' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
