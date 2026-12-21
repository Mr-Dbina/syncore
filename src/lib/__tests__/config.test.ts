const REQUIRED = {
  EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
  EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'demo.firebaseapp.com',
  EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'demo',
  EXPO_PUBLIC_FIREBASE_APP_ID: 'app',
  EXPO_PUBLIC_WORKER_URL: 'https://worker.example/',
};

const ORIGINAL = { ...process.env };

function loadConfig(env: Record<string, string | undefined>) {
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('EXPO_PUBLIC_')) delete process.env[key];
  }
  Object.assign(process.env, env);
  let loaded: typeof import('../config').config | undefined;
  jest.isolateModules(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- isolateModules needs a fresh synchronous load
    loaded = require('../config').config;
  });
  return loaded!;
}

afterAll(() => {
  process.env = ORIGINAL;
});

describe('config', () => {
  it('loads with only the required variables and strips the Worker URL trailing slash', () => {
    const config = loadConfig(REQUIRED);
    expect(config.workerUrl).toBe('https://worker.example');
    expect(config.googleWebClientId).toBeUndefined();
    expect(config.googleExpoClientId).toBeUndefined();
  });

  it.each(Object.keys(REQUIRED))('fails fast naming %s when it is empty', (name) => {
    expect(() => loadConfig({ ...REQUIRED, [name]: '  ' })).toThrow(`Missing required environment variable: ${name}`);
  });

  it('keeps optional Google client IDs when set', () => {
    const config = loadConfig({ ...REQUIRED, EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: 'web-id' });
    expect(config.googleWebClientId).toBe('web-id');
  });
});
