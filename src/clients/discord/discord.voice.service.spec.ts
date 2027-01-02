import { EventEmitter } from 'events';

import {
  AudioPlayerStatus,
  createAudioPlayer,
  getVoiceConnection,
  joinVoiceChannel,
} from '@discordjs/voice';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import type { AudioResource } from '@discordjs/voice';
import { GuildMember } from 'discord.js';

import { PlaybackService } from '../../playback/playback.service';
import { JellyfinStreamBuilderService } from '../jellyfin/jellyfin.stream.builder.service';
import { JellyfinWebSocketManagerService } from '../jellyfin/jellyfin.websocket.manager.service';
import { JellyfinWebSocketService } from '../jellyfin/jellyfin.websocket.service';
import { DiscordVoiceService } from './discord.voice.service';

vi.mock('@discordjs/voice', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@discordjs/voice')>();

  return {
    ...actual,
    createAudioPlayer: vi.fn(),
    getVoiceConnection: vi.fn(),
    joinVoiceChannel: vi.fn(),
  };
});

describe('DiscordVoiceService', () => {
  let moduleRef: TestingModule | undefined;
  let service: DiscordVoiceService;
  let eventEmitter: EventEmitter2;
  let voiceConnection: EventEmitter & {
    subscribe: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  };
  let audioPlayer: EventEmitter & {
    play: ReturnType<typeof vi.fn>;
    pause: ReturnType<typeof vi.fn>;
    unpause: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    checkPlayable: ReturnType<typeof vi.fn>;
    state: { status: AudioPlayerStatus };
  };
  let playlist: {
    clear: ReturnType<typeof vi.fn>;
    getActiveTrack: ReturnType<typeof vi.fn>;
  };
  let webSocketManager: { initializeAndConnect: ReturnType<typeof vi.fn> };
  let track: { playing: boolean };

  const createMember = (inVoiceChannel = true): GuildMember => {
    const guild = {
      id: 'guild-1',
      voiceAdapterCreator: vi.fn(),
      channels: { fetch: vi.fn() },
    };
    const channel = {
      id: 'channel-1',
      name: 'Voice channel',
      bitrate: 64_000,
      guildId: 'guild-1',
      guild,
    };

    return {
      guild,
      voice: { channel: inVoiceChannel ? channel : null },
      user: { username: 'test-user' },
    } as unknown as GuildMember;
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    voiceConnection = Object.assign(new EventEmitter(), {
      subscribe: vi.fn(),
      disconnect: vi.fn(),
    });
    audioPlayer = Object.assign(new EventEmitter(), {
      play: vi.fn(),
      pause: vi.fn(),
      unpause: vi.fn(),
      stop: vi.fn().mockReturnValue(true),
      checkPlayable: vi.fn().mockReturnValue(true),
      state: { status: AudioPlayerStatus.Playing },
    });
    track = { playing: true };
    playlist = {
      clear: vi.fn(),
      getActiveTrack: vi.fn().mockReturnValue(track),
    };
    webSocketManager = { initializeAndConnect: vi.fn() };
    eventEmitter = new EventEmitter2();

    vi.mocked(joinVoiceChannel).mockReturnValue(voiceConnection as never);
    vi.mocked(getVoiceConnection).mockReturnValue(voiceConnection as never);
    vi.mocked(createAudioPlayer).mockReturnValue(audioPlayer as never);

    moduleRef = await Test.createTestingModule({
      providers: [
        DiscordVoiceService,
        {
          provide: PlaybackService,
          useValue: {
            getPlaylistOrDefault: vi.fn().mockReturnValue(playlist),
            getVolume: vi.fn().mockReturnValue(0.8),
          },
        },
        {
          provide: JellyfinWebSocketService,
          useValue: {},
        },
        {
          provide: JellyfinWebSocketManagerService,
          useValue: webSocketManager,
        },
        {
          provide: JellyfinStreamBuilderService,
          useValue: {},
        },
        {
          provide: EventEmitter2,
          useValue: eventEmitter,
        },
      ],
    }).compile();

    service = moduleRef.get(DiscordVoiceService);
  });

  afterEach(async () => {
    service.onModuleDestroy();
    await moduleRef?.close();
    moduleRef = undefined;
  });

  it('does not join when the member is not in a voice channel', () => {
    const result = service.tryJoinChannelAndEstablishVoiceConnection(
      createMember(false),
    );

    expect(result.success).toBe(false);
    expect(joinVoiceChannel).not.toHaveBeenCalled();
    expect(webSocketManager.initializeAndConnect).not.toHaveBeenCalled();
  });

  it('joins a guild voice channel and initializes its media socket', () => {
    const member = createMember();
    const result = service.tryJoinChannelAndEstablishVoiceConnection(member);

    expect(result.success).toBe(true);
    expect(joinVoiceChannel).toHaveBeenCalledWith({
      channelId: 'channel-1',
      adapterCreator: member.guild.voiceAdapterCreator,
      guildId: 'guild-1',
    });
    expect(webSocketManager.initializeAndConnect).toHaveBeenCalledWith(
      'guild-1',
    );
    expect(service.getVoiceConnection('guild-1')).toBe(voiceConnection);
    expect(service.getVoiceChannelInfo('guild-1')).toMatchObject({
      channelId: 'channel-1',
      bitrate: 64_000,
    });
  });

  it('pauses and unpauses the guild audio player', () => {
    service.tryJoinChannelAndEstablishVoiceConnection(createMember());

    service.pause('guild-1');
    expect(audioPlayer.pause).toHaveBeenCalledOnce();
    expect(track.playing).toBe(false);

    service.unpause('guild-1');
    expect(audioPlayer.unpause).toHaveBeenCalledOnce();
    expect(track.playing).toBe(true);
  });

  it('applies playback volume to the active audio resource', () => {
    service.tryJoinChannelAndEstablishVoiceConnection(createMember());
    const setVolume = vi.fn();
    const resource = {
      volume: { setVolume, volume: 1 },
      playbackDuration: 0,
      readable: true,
    } as unknown as AudioResource;

    service.playResource(
      resource,
      'track',
      'http://127.0.0.1/track',
      'guild-1',
    );
    expect(audioPlayer.play).toHaveBeenCalledWith(resource);
    expect(setVolume).toHaveBeenCalledWith(0.8);

    service.changeCurrentResourceVolume(0.5, 'guild-1');
    expect(setVolume).toHaveBeenLastCalledWith(0.5);
  });
});
