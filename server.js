const { config } = require('./src/config');
const { createApp } = require('./src/app');

const { server } = createApp({ dbPath: config.DB_PATH, seed: true });

server.listen(config.PORT, process.env.HOST || '0.0.0.0', () => {
  console.log(`EduPath platformasi ${process.env.HOST || '0.0.0.0'}:${config.PORT} manzilida ishga tushdi.`);
});
