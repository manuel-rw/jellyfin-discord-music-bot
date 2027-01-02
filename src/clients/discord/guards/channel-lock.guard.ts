import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interaction } from 'discord.js';

@Injectable()
export class ChannelLockGuard implements CanActivate {
  constructor(private readonly configService: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const lockedChannelIds =
      this.configService.get<string[]>('LOCKED_CHANNEL_IDS') ?? [];

    if (lockedChannelIds.length === 0) {
      return true;
    }

    const interaction = context.getArgByIndex(0) as Interaction | undefined;

    if (!interaction || !interaction.channelId) {
      return true;
    }

    return lockedChannelIds.includes(interaction.channelId);
  }
}
