import { buildApp } from "./app";

const port = Number(process.env.LUMIFORGE_API_PORT ?? 8787);
const host = process.env.LUMIFORGE_API_HOST ?? "0.0.0.0";

async function main() {
  const app = await buildApp({ logger: true });

  try {
    await app.listen({ port, host });
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void main();
