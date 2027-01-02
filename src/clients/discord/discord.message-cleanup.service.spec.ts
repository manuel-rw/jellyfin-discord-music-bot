import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { Client } from 'discord.js';

import { DiscordMessageCleanupService } from './discord.message-cleanup.service';

describe('DiscordMessageCleanupService', () => {
  let moduleRef: TestingModule | undefined;
  let service: DiscordMessageCleanupService;
  let deleteMessage: ReturnType<typeof vi.fn>;
  let fetchChannel: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.useFakeTimers();
    deleteMessage = vi.fn(() => Promise.resolve());
    fetchChannel = vi.fn().mockResolvedValue({
      isTextBased: () => true,
      messages: { delete: deleteMessage },
    });

    moduleRef = await Test.createTestingModule({
      providers: [
        DiscordMessageCleanupService,
        {
          provide: '__inject_discord_client__',
          useValue: { channels: { fetch: fetchChannel } } as unknown as Client,
        },
        {
          provide: ConfigService,
          useValue: new ConfigService({
            AUTO_DELETE_BOT_MESSAGES_SECONDS: 1,
          }),
        },
      ],
    }).compile();

    service = moduleRef.get(DiscordMessageCleanupService);
  });

  afterEach(async () => {
    await moduleRef?.close();
    moduleRef = undefined;
    vi.useRealTimers();
  });

  it('deletes a message using the configured delay', async () => {
    service.scheduleDeletion('channel-1', 'message-1');

    await vi.advanceTimersByTimeAsync(1000);

    expect(fetchChannel).toHaveBeenCalledWith('channel-1');
    expect(deleteMessage).toHaveBeenCalledWith('message-1');
  });

  it('does not schedule deletion when the delay is disabled', () => {
    service.scheduleDeletion('channel-1', 'message-1', 0);

    expect(vi.getTimerCount()).toBe(0);
    expect(fetchChannel).not.toHaveBeenCalled();
  });

  it('cancels pending deletions on module destroy', async () => {
    service.scheduleDeletion('channel-1', 'message-1');

    await moduleRef?.close();
    moduleRef = undefined;
    await vi.advanceTimersByTimeAsync(1000);

    expect(fetchChannel).not.toHaveBeenCalled();
  });
});
