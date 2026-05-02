const express = require('express');
const cors = require('cors');
const app = express();

app.use(cors());
app.use(express.json());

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

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
