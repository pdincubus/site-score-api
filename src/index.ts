import { app } from './app.js';
import { env } from './config/env.js';

const host = env.isProduction ? undefined : '127.0.0.1';

app.listen({ port: env.port, host }, () => {
    console.log(`Server running on http://localhost:${env.port}`);
});