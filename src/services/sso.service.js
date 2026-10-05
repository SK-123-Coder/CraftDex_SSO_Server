// src/services/sso.service.js

import Redis from "ioredis";
import crypto from "crypto";

export const redis = new Redis(process.env.REDIS_URL);

export function generateCode() {
    return crypto.randomBytes(32).toString("hex");
}