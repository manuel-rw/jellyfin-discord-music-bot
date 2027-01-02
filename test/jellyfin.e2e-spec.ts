import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models';
import { getSearchApi } from '@jellyfin/sdk/lib/utils/api/search-api';
import { getSystemApi } from '@jellyfin/sdk/lib/utils/api/system-api';

import { JellyfinSearchService } from '../src/clients/jellyfin/search/jellyfin.search.service';
import type { JellyfinPlayStateService } from '../src/clients/jellyfin/jellyfinPlayStateService';
import { JellyfinService } from '../src/clients/jellyfin/jellyfin.service';
import {
  jellyfinE2eConfigError,
  isJellyfinE2eConfigured,
  loadJellyfinE2eConfig,
} from './helpers/e2e/jellyfin-e2e-env';

const config = loadJellyfinE2eConfig();
const enabled = isJellyfinE2eConfigured(config);

describe.runIf(enabled)('Real Jellyfin e2e', () => {
  let service: JellyfinService | undefined;

  const getService = (): JellyfinService => {
    if (!service) {
      throw new Error('Jellyfin service was not initialized');
    }
    return service;
  };

  const waitForConnection = async () => {
    await vi.waitFor(
      () => {
        expect(getService().isConnected()).toBe(true);
      },
      { timeout: 30_000, interval: 250 },
    );
  };

  beforeAll(() => {
    vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
    vi.stubEnv('JELLYFIN_SERVER_ADDRESS', config.baseUrl);
    vi.stubEnv('JELLYFIN_AUTHENTICATION_USERNAME', config.username);
    vi.stubEnv('JELLYFIN_AUTHENTICATION_PASSWORD', config.password);

    const playState = {
      initializePlayState: vi.fn(() => Promise.resolve()),
    } as unknown as JellyfinPlayStateService;

    service = new JellyfinService(playState);
    service.init();
    service.authenticate();
  });

  afterAll(async () => {
    if (service) {
      await service.destroy().catch(() => undefined);
    }
    vi.unstubAllEnvs();
  });

  it('authenticates and returns real server information', async () => {
    await waitForConnection();

    expect(getService().getUserId()).toBeTruthy();
    const response = await getSystemApi(getService().getApi()).getSystemInfo();

    expect(response.status).toBe(200);
    expect(response.data.Version).toBeTruthy();
  });

  it('searches the real library through the production search service', async () => {
    await waitForConnection();

    const searchService = new JellyfinSearchService(getService());
    const results = await searchService.searchItem('%', 5, [
      BaseItemKind.Audio,
    ]);

    expect(Array.isArray(results)).toBe(true);

    const response = await getSearchApi(getService().getApi()).getSearchHints({
      searchTerm: '%',
      includeItemTypes: [BaseItemKind.Audio],
      limit: 5,
    });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.data.SearchHints)).toBe(true);
  });
});

if (!enabled) {
  describe('Real Jellyfin e2e', () => {
    it('skipped (not configured)', () => {
      // eslint-disable-next-line no-console
      console.warn(jellyfinE2eConfigError(config));
    });
  });
}
