import mongoose from 'mongoose';
import { config } from './config.js';
import { createServer } from './app.js';

await mongoose.connect(config.mongoUri);
const { server, io } = createServer();
server.listen(config.port, () => console.log(`DueFlow running on http://localhost:${config.port}`));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    await io.close();
    await mongoose.disconnect();
    process.exit(0);
  });
}
