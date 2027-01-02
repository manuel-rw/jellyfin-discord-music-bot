import { EmbedBuilder, resolveColor } from 'discord.js';

import { ErrorJellyfinColor, DefaultJellyfinColor } from '../../types/colors';
import { Constants } from '../../utils/constants';
import { buildErrorMessage, buildMessage } from './discord.message.builder';

describe('discord message builder', () => {
  it('builds an embed with the default author, color, and description', () => {
    const embed = buildMessage({
      title: 'Now playing',
      description: 'A track',
      authorUrl: 'https://example.com',
    });

    expect(embed).toMatchObject({
      color: resolveColor(DefaultJellyfinColor),
      description: 'A track',
      author: {
        name: 'Now playing',
        url: 'https://example.com',
      },
    });
  });

  it('applies a custom embed mixin', () => {
    const embed = buildMessage({
      title: 'Playlist',
      mixin: (builder: EmbedBuilder) =>
        builder.setFooter({ text: 'Custom footer' }),
    });

    expect(embed.footer).toEqual({ text: 'Custom footer' });
  });

  it('builds an error embed with error styling and report link', () => {
    const embed = buildErrorMessage({
      title: 'Unable to play',
      description: 'Try again',
    });

    expect(embed).toMatchObject({
      color: resolveColor(ErrorJellyfinColor),
      description: 'Try again',
      footer: {
        text: `Report this issue: ${Constants.Links.ReportIssue}`,
      },
    });
    expect(embed.author?.name).toBe('Unable to play');
  });
});
