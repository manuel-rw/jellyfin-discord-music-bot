import {
  DiscordModuleOption,
  DiscordOptionsFactory,
} from '@discord-nestjs/core';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GatewayIntentBits } from 'discord.js';

@Injectable()
export class DiscordConfigService implements DiscordOptionsFactory {
  constructor(private readonly configService: ConfigService) {}

  createDiscordOptions(): DiscordModuleOption {
    // Get shard info from environment variables set by ShardingManager
    // (it sets SHARDS, not SHARD_ID, in the worker environment)
    const shardId = this.configService.get<string>('SHARDS');
    const totalShards = this.configService.get<string>('SHARD_COUNT');

    // Configure sharding options for the Discord client
    const shardOptions: Record<string, number> = {};

    if (shardId !== undefined && totalShards !== undefined) {
      const parsedShardId = Number(shardId);
      const parsedTotalShards = Number(totalShards);

      if (
        Number.isInteger(parsedShardId) &&
        parsedShardId >= 0 &&
        Number.isInteger(parsedTotalShards) &&
        parsedTotalShards > 0
      ) {
        shardOptions.shards = parsedShardId;
        shardOptions.shardCount = parsedTotalShards;
      }
    }

    return {
      token: this.configService.get<string>('DISCORD_CLIENT_TOKEN') ?? '',
      discordClientOptions: {
        intents: [
          GatewayIntentBits.Guilds,
          GatewayIntentBits.GuildMessages,
          GatewayIntentBits.MessageContent,
          GatewayIntentBits.GuildIntegrations,
          GatewayIntentBits.GuildVoiceStates,
        ],
        ...shardOptions,
      },
    };
  }
}
