import { ConfigService } from '@nestjs/config';
import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { ChannelLockGuard } from './channel-lock.guard';

describe('ChannelLockGuard', () => {
  const createContext = (channelId?: string): ExecutionContext =>
    ({
      getArgByIndex: () =>
        channelId === undefined ? undefined : { channelId },
    }) as unknown as ExecutionContext;

  const createGuard = async (lockedChannelIds: string[]) => {
    const moduleRef = await Test.createTestingModule({
      providers: [
        ChannelLockGuard,
        {
          provide: ConfigService,
          useValue: new ConfigService({ LOCKED_CHANNEL_IDS: lockedChannelIds }),
        },
      ],
    }).compile();

    return moduleRef.get(ChannelLockGuard);
  };

  it('allows interactions when no channels are locked', async () => {
    const guard = await createGuard([]);

    expect(guard.canActivate(createContext('channel-1'))).toBe(true);
  });

  it('allows interactions without a channel id', async () => {
    const guard = await createGuard(['channel-1']);

    expect(guard.canActivate(createContext())).toBe(true);
  });

  it('uses the configured channel allowlist', async () => {
    const guard = await createGuard(['channel-1']);

    expect(guard.canActivate(createContext('channel-1'))).toBe(true);
    expect(guard.canActivate(createContext('channel-2'))).toBe(false);
  });
});
