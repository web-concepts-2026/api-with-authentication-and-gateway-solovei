import path from 'node:path';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { signToken, verifyToken } from './jwt.js';

export function buildApp(config) {
    const fastify = Fastify({ logger: true });

    fastify.register(fastifyStatic, {
        root: path.join(import.meta.dirname, '../public'),
    });

    fastify.post('/auth', async (req, reply) => {
        const { login, password } = req.body ?? {};

        if (typeof login !== 'string' || typeof password !== 'string' || login !== config.authLogin || password !== config.authPassword) {
            return reply.code(401).send({ error: 'Invalid login or password' });
        }

        const nowInSeconds = Math.floor(Date.now() / 1000);
        const exp = nowInSeconds + 15 * 60; // 15m
        const token = signToken({ login, nowInSeconds, exp }, config.jwtSecret);

        return reply.send({ token });
    });

    // /api/* scope
    fastify.register(
        async function apiRoutes(api) {
            api.addHook('onRequest', async (req, reply) => {
                const authHeader = req.headers.authorization;

                if (!authHeader || !authHeader.startsWith('Bearer ')) return reply.code(401).send({ error: 'Missing or invalid auth header' });

                const token = authHeader.slice(7);
                const nowInSeconds = Math.floor(Date.now() / 1000);
                const result = verifyToken(token, config.jwtSecret, nowInSeconds);

                if (!result.valid) return reply.code(401).send({ error: result.error });

                req.user = result.payload;
            });

            api.get('/products', async (req, reply) => {
                const upstreamUrl = new URL(`${config.externalApiUrl}/products`);
                
                // get only 'page', 'limit', 'search' if exist, ignore other parameters
                for (const key of ['page', 'limit', 'search']) {
                    if (req.query[key] !== undefined) upstreamUrl.searchParams.set(key, req.query[key]);
                }

                try {
                    const upstreamResponse = await fetch(upstreamUrl);

                    if (!upstreamResponse.ok) return reply.code(502).send({ error: `Upstream API returned ${upstreamResponse.status}` });

                    const data = await upstreamResponse.json();
                    return reply.send(data);
                }
                catch (e) {
                    req.log.error(e);
                    return reply.code(502).send({ error: 'Failed to reach external API' });
                }
            });
        },
        { prefix: '/api' }
    );

    return fastify;
}