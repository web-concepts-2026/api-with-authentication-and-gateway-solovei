import crypto from 'node:crypto';

export function signToken(payload, secret) {
    const header = {
        alg: 'HS256',
        typ: 'JWT',
    };

    const encodedHeader = Buffer.from(JSON.stringify(header)).toString('base64url');
    const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
        .createHmac('sha256', secret)
        .update(`${encodedHeader}.${encodedPayload}`)
        .digest('base64url');

    return `${encodedHeader}.${encodedPayload}.${signature}`;
}

export function verifyToken(token, secret, nowInSeconds) {
    if (typeof token !== 'string') {
        return { valid: false, error: 'Token must be a string' };
    }

    const parts = token.split('.');
    if (parts.length !== 3 || parts.some((part) => !part)) {
        return { valid: false, error: 'Malformed token' };
    }

    const [encodedHeader, encodedPayload, signature] = parts;
    const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${encodedHeader}.${encodedPayload}`)
        .digest('base64url');

    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSignature);

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) return { valid: false, error: 'Invalid signature' };

    let payload;
    try {
        payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
    } catch {
        return { valid: false, error: 'Invalid payload JSON' };
    }

    if (!payload || typeof payload !== 'object' || typeof payload.exp !== 'number') return { valid: false, error: 'Invalid payload' };

    if (nowInSeconds >= payload.exp) return { valid: false, error: 'Token expired' };

    return { valid: true, payload };
};