const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

app.use(cors());
app.use(express.json());

// Health check (no auth required — used by Railway)
app.get('/api/health', (req, res) => res.json({ status: 'ok', ts: Date.now() }));

// Auth routes (public: register, login, invite accept)
app.use('/api/auth', require('./routes/auth'));
app.use('/api/invite', require('./routes/auth'));

// Resource routes (auth applied inside each router)
app.use('/api/tournaments', require('./routes/tournaments'));
app.use('/api/tournaments', require('./routes/institutions'));
app.use('/api/tournaments', require('./routes/teams'));
app.use('/api/tournaments', require('./routes/speakers'));
app.use('/api/tournaments', require('./routes/adjudicators'));
app.use('/api/tournaments', require('./routes/venues'));
app.use('/api/tournaments', require('./routes/rounds'));
app.use('/api/tournaments', require('./routes/draws'));
app.use('/api/tournaments', require('./routes/adjAllocation'));
app.use('/api/tournaments', require('./routes/ballots'));
app.use('/api/tournaments', require('./routes/standings'));
app.use('/api/tournaments', require('./routes/breaks'));
app.use('/api/tournaments', require('./routes/checkins'));
app.use('/api/tournaments', require('./routes/feedback'));

// Serve React build in production
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '..', 'client', 'dist');
  app.use(express.static(clientDist));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
