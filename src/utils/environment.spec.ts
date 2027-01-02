import { vi } from 'vitest';

vi.stubEnv('DISCORD_CLIENT_TOKEN', 'token');
vi.stubEnv('JELLYFIN_SERVER_ADDRESS', 'http://localhost:8096');
vi.stubEnv('JELLYFIN_AUTHENTICATION_USERNAME', 'user');
vi.stubEnv('JELLYFIN_AUTHENTICATION_PASSWORD', 'pass');

const { environmentVariablesSchema } = await import('./environment');

describe('environmentVariablesSchema', () => {
  const base = {
    DISCORD_CLIENT_TOKEN: 'token',
  };

  const jellyfinVars = {
    JELLYFIN_SERVER_ADDRESS: 'http://localhost:8096',
    JELLYFIN_AUTHENTICATION_USERNAME: 'user',
    JELLYFIN_AUTHENTICATION_PASSWORD: 'pass',
  };

  const embyVars = {
    EMBY_SERVER_ADDRESS: 'http://localhost:8096',
    EMBY_AUTHENTICATION_USERNAME: 'user',
    EMBY_AUTHENTICATION_PASSWORD: 'pass',
  };

  it('accepts a complete Jellyfin configuration', () => {
    const result = environmentVariablesSchema.safeParse({
      ...base,
      ...jellyfinVars,
    });
    expect(result.success).toBe(true);
  });

  it('accepts a complete Emby configuration', () => {
    const result = environmentVariablesSchema.safeParse({
      ...base,
      ...embyVars,
    });
    expect(result.success).toBe(true);
  });

  it('rejects when both Jellyfin and Emby are configured', () => {
    const result = environmentVariablesSchema.safeParse({
      ...base,
      ...jellyfinVars,
      ...embyVars,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.message).toContain(
        'Exactly one media server must be configured',
      );
    }
  });

  it('rejects when neither Jellyfin nor Emby is configured', () => {
    const result = environmentVariablesSchema.safeParse(base);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.message).toContain(
        'Exactly one media server must be configured',
      );
    }
  });

  it('rejects a partial Jellyfin configuration', () => {
    const result = environmentVariablesSchema.safeParse({
      ...base,
      JELLYFIN_SERVER_ADDRESS: 'http://localhost:8096',
    });
    expect(result.success).toBe(false);
  });

  it('rejects a partial Emby configuration', () => {
    const result = environmentVariablesSchema.safeParse({
      ...base,
      EMBY_SERVER_ADDRESS: 'http://localhost:8096',
    });
    expect(result.success).toBe(false);
  });
});
