// src/server.js
import "dotenv/config";

import express from "express";
import cors from "cors";
import ssoRoutes from "./src/routes/sso.routes.js";

const app = express();

app.use(cors({
    origin: [
        ...process.env.AUTH_FRONTEND_URL.split(','),
        ...process.env.APP1_URL.split(','),
        ...process.env.APP2_URL.split(',')
    ],
    credentials: true
}));

app.use(express.json());

app.use("/api/sso", ssoRoutes);

app.get("/", (req, res) => {
    res.send("Hello from CraftDex SSO server");
});

app.get("/health", (req, res) => {
    res.json({
        status: "ok"
    });
});

app.listen(process.env.PORT, () => {
    console.log(
        `Auth backend running at http://localhost:${process.env.PORT}`
    );
});