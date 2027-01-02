import { config as loadDotenv } from 'dotenv';

loadDotenv();

export interface JellyfinE2eConfig {
  baseUrl: string;
  username: string;
  password: string;
}

export function loadJellyfinE2eConfig(): JellyfinE2eConfig {
  return {
    baseUrl: process.env.E2E_JELLYFIN_SERVER_ADDRESS ?? '',
    username: process.env.E2E_JELLYFIN_AUTHENTICATION_USERNAME ?? '',
    password: process.env.E2E_JELLYFIN_AUTHENTICATION_PASSWORD ?? '',
  };
}

export function isJellyfinE2eConfigured(
  config: JellyfinE2eConfig = loadJellyfinE2eConfig(),
): boolean {
  return Boolean(config.baseUrl && config.username && config.password);
}

export function jellyfinE2eConfigError(
  config: JellyfinE2eConfig = loadJellyfinE2eConfig(),
): string {
  const missing = [
    !config.baseUrl && 'E2E_JELLYFIN_SERVER_ADDRESS',
    !config.username && 'E2E_JELLYFIN_AUTHENTICATION_USERNAME',
    !config.password && 'E2E_JELLYFIN_AUTHENTICATION_PASSWORD',
  ].filter(Boolean);

  return `Real Jellyfin e2e tests were skipped. Missing environment variables: ${missing.join(
    ', ',
  )}. See test/README.md for setup instructions.`;
}
