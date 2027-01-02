import { ConfigModule } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { GatewayIntentBits } from 'discord.js';

import { DiscordConfigService } from './discord.config.service';

describe('DiscordConfigService', () => {
  let moduleRef: TestingModule | undefined;

  const createService = async (values: Record<string, string>) => {
    moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          skipProcessEnv: true,
          load: [() => values],
        }),
      ],
      providers: [DiscordConfigService],
    }).compile();

    return moduleRef.get(DiscordConfigService);
  };

  afterEach(async () => {
    await moduleRef?.close();
    moduleRef = undefined;
  });

  it('creates Discord options with the required intents', async () => {
    const service = await createService({ DISCORD_CLIENT_TOKEN: 'token' });

    expect(service.createDiscordOptions()).toMatchObject({
      token: 'token',
      discordClientOptions: {
        intents: [
          GatewayIntentBits.Guilds,
          GatewayIntentBits.GuildMessages,
          GatewayIntentBits.MessageContent,
          GatewayIntentBits.GuildIntegrations,
          GatewayIntentBits.GuildVoiceStates,
        ],
      },
    });
  });

  it('adds valid sharding options', async () => {
    const service = await createService({
      DISCORD_CLIENT_TOKEN: 'token',
      SHARDS: '1',
      SHARD_COUNT: '4',
    });

    expect(service.createDiscordOptions().discordClientOptions).toMatchObject({
      shards: 1,
      shardCount: 4,
    });
  });

  it('ignores invalid sharding options', async () => {
    const service = await createService({
      DISCORD_CLIENT_TOKEN: 'token',
      SHARDS: 'not-a-number',
      SHARD_COUNT: '4',
    });

    expect(
      service.createDiscordOptions().discordClientOptions,
    ).not.toHaveProperty('shards');
    expect(
      service.createDiscordOptions().discordClientOptions,
    ).not.toHaveProperty('shardCount');
  });
});
