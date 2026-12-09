import { buildApp } from './app.js';

const config = {
    port: Number(process.env.PORT),
    jwtSecret: process.env.JWT_SECRET,
    authLogin: process.env.AUTH_LOGIN,
    authPassword: process.env.AUTH_PASSWORD,
    externalApiUrl: process.env.EXTERNAL_API_URL,
};

if (!config.jwtSecret || !config.authLogin || !config.authPassword || !config.externalApiUrl) {
    console.error('Missing required environment variables in .env');
    process.exit(1);
}

const app = buildApp(config);

try {
    await app.listen({ port: config.port, host: '0.0.0.0' });
}
catch (err) {
    app.log.error(err);
    process.exit(1);
}