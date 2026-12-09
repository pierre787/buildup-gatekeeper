import express, { type Express } from "express";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import { sameOrigin } from "./lib/gatekeeper/session";
import { createAuthRouter, type IdentityVerifier } from "./routes/gatekeeper-auth";
import registryRouter from "./routes/gatekeeper-registry";
import usersRouter from "./routes/gatekeeper-users";
import edgeRouter from "./routes/gatekeeper-edge";
import { gatekeeperErrors } from "./middlewares/gatekeeper-errors";

export function createApp(verifyIdentity?: IdentityVerifier): Express {
const app: Express = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(express.json({ limit: "64kb" }));
app.use(cookieParser());
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});
app.use("/api", sameOrigin);
app.use("/api", createAuthRouter(verifyIdentity));
app.use("/api", registryRouter);
app.use("/api", usersRouter);
app.use("/api", edgeRouter);

app.use("/api", router);
app.use("/api", (_req, res) => { res.status(404).json({ error: "UNKNOWN_ENDPOINT", message: "This API endpoint is not implemented." }); });
app.use(gatekeeperErrors);
return app;
}

export default createApp();
