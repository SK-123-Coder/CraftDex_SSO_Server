// src/routes/sso.routes.js

import express from "express";
import crypto from "crypto";
import { supabaseAdmin } from "../config/supabase.js";
import { redis, generateCode } from "../services/sso.service.js";

const router = express.Router();

const CODE_TTL = 60; // 60 seconds

const allowedApps = {
    app1: process.env.APP1_URL,
    app2: process.env.APP2_URL,
};


// ============================================================
// POST /api/sso/authorize
// ============================================================

router.post("/authorize", async (req, res) => {

    try {

        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith("Bearer ")) {
            return res.status(401).json({
                error: "Missing authentication token"
            });
        }

        const accessToken = authHeader.replace("Bearer ", "");

        // Verify Supabase user
        const {
            data: { user },
            error
        } = await supabaseAdmin.auth.getUser(accessToken);

        if (error || !user) {
            return res.status(401).json({
                error: "Invalid authentication"
            });
        }

        const { app, refresh_token } = req.body;

        if (!app || !allowedApps[app]) {
            return res.status(400).json({
                error: "Invalid application"
            });
        }

        /*
         * IMPORTANT:
         * We temporarily associate the SSO code with the
         * authenticated user's Supabase session.
         */

        const code = generateCode();

        await redis.set(
            `sso:${code}`,
            JSON.stringify({
                user_id: user.id,
                access_token: accessToken,
                refresh_token,
                app
            }),
            "EX",
            CODE_TTL
        );

        return res.json({
            code,
            expires_in: CODE_TTL
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            error: "Failed to create SSO authorization"
        });
    }
});


// ============================================================
// POST /api/sso/exchange
// ============================================================

router.post("/exchange", async (req, res) => {

    try {

        const { code, app } = req.body;

        if (!code || !app) {
            return res.status(400).json({
                error: "Code and app are required"
            });
        }

        const key = `sso:${code}`;

        const storedData = await redis.get(key);

        if (!storedData) {
            return res.status(401).json({
                error: "Invalid or expired code"
            });
        }

        const sessionData = JSON.parse(storedData);

        // Make code ONE-TIME
        await redis.del(key);

        // Make sure code belongs to requested app
        if (sessionData.app !== app) {
            return res.status(403).json({
                error: "Code was not issued for this application"
            });
        }

        return res.json({
            access_token: sessionData.access_token,
            refresh_token: sessionData.refresh_token
        });

    } catch (error) {

        console.error(error);

        return res.status(500).json({
            error: "Failed to exchange SSO code"
        });
    }
});

export default router;