const express = require('express');
const logger = require('./logger');

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (request, response) => {
  response.json({ message: 'Our Social Media API is running' });
});

app.get('/health', (request, response) => {
  response.json({ status: 'ok' });
});

app.listen(port, () => {
  logger.info('Server started', { port });
});
