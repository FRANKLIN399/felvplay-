const express = require('express');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Sirve tu frontend (index.html, css, js)
app.use(express.static('public'));

// Ruta que usará tu frontend
app.get('/api/movies/popular', async (req, res) => {
  try {
    // Solo números enteros entre 1 y 500 (límite de TMDB)
    const page = Math.min(Math.max(parseInt(req.query.page, 10) || 1, 1), 500);

    const response = await fetch(
      `https://api.themoviedb.org/3/movie/popular?api_key=${process.env.TMDB_KEY}&language=es-ES&page=${page}`
    );

    if (!response.ok) {
      return res.status(response.status).json({
        error: 'Error al consultar TMDB'
      });
    }

    const data = await response.json();
    res.json(data);

  } catch (error) {
    console.error('Error:', error);
    res.status(500).json({
      error: 'Error interno del servidor'
    });
  }
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});