import { Test } from '@nestjs/testing';

import { PlaybackService } from '../../playback/playback.service';
import { DiscordEventSubscriberService } from './discord.event-subscriber.service';
import { DiscordVoiceService } from './discord.voice.service';

describe('DiscordEventSubscriberService', () => {
  it('updates both the voice resource and playback volume', async () => {
    const discordVoiceService = {
      changeCurrentResourceVolume: vi.fn(),
    };
    const playbackService = {
      setVolume: vi.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        DiscordEventSubscriberService,
        {
          provide: DiscordVoiceService,
          useValue: discordVoiceService,
        },
        {
          provide: PlaybackService,
          useValue: playbackService,
        },
      ],
    }).compile();

    const service = moduleRef.get(DiscordEventSubscriberService);
    service['onChangeVolume']({ volume: 0.35 });

    expect(
      discordVoiceService.changeCurrentResourceVolume,
    ).toHaveBeenCalledWith(0.35);
    expect(playbackService.setVolume).toHaveBeenCalledWith(0.35);

    await moduleRef.close();
  });
});
