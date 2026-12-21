import { Hono } from 'hono';

export interface Env {
  SYNCORE_KV: KVNamespace;
  GROQ_MODEL: string;
  AI_DAILY_LIMIT: string;
  CONNECT_HOURLY_LIMIT: string;
}

const app = new Hono<{ Bindings: Env }>();

app.use('*', async (c, next) => {
  await next();
  c.header('Cache-Control', 'no-store');
});

app.get('/health', (c) =>
  c.json({
    success: true,
    data: { status: 'ok', version: '0.1.0' },
    error: null,
  }),
);

export default app;
