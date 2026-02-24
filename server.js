const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'arcade.html')));
app.get('/snake', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'snake.html')));
app.get('/jumpy-frog', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'jumpy-frog.html')));

app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`Arcade running at http://localhost:${PORT}`);
});
