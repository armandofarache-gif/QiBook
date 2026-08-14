import { loadAppConfig } from './app-config';

describe('loadAppConfig', () => {
  it('applies safe defaults when env is empty', () => {
    const config = loadAppConfig({} as NodeJS.ProcessEnv);
    expect(config.env).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.apiBaseUrl).toBe('http://localhost:3000');
    expect(config.defaultTimezone).toBe('Asia/Jerusalem');
  });

  it('reads values from the environment', () => {
    const config = loadAppConfig({
      APP_ENV: 'staging',
      PORT: '8080',
      API_BASE_URL: 'https://api.example.test',
      DEFAULT_TIMEZONE: 'Asia/Jerusalem',
    } as NodeJS.ProcessEnv);
    expect(config.env).toBe('staging');
    expect(config.port).toBe(8080);
    expect(config.apiBaseUrl).toBe('https://api.example.test');
  });

  it('rejects an invalid port', () => {
    expect(() => loadAppConfig({ PORT: 'not-a-port' } as NodeJS.ProcessEnv)).toThrow();
    expect(() => loadAppConfig({ PORT: '70000' } as NodeJS.ProcessEnv)).toThrow();
  });
});
