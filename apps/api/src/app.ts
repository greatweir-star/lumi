import cors from "@fastify/cors";
import Fastify from "fastify";
import { registerAiNativeRoutes } from "./ai-native-routes";
import { registerDesignRoutes } from "./design-routes";
import { registerFlashRoutes } from "./flash-routes";
import { registerRuntimeFsRoutes } from "./runtime-fs-routes";
import { registerRoutes } from "./routes";

export async function buildApp(options: { logger?: boolean } = {}) {
  const app = Fastify({ logger: options.logger ?? false });
  await app.register(cors, { origin: true });
  await registerDesignRoutes(app);
  await registerAiNativeRoutes(app);
  await registerRuntimeFsRoutes(app);
  await registerFlashRoutes(app);
  await registerRoutes(app);
  return app;
}
