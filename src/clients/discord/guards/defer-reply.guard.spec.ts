import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CommandInteraction } from 'discord.js';

import { DeferReplyGuard } from './defer-reply.guard';

describe('DeferReplyGuard', () => {
  const createContext = (interaction: unknown): ExecutionContext =>
    ({
      getArgByIndex: () => interaction,
    }) as unknown as ExecutionContext;

  const createInteraction = (
    overrides: Record<string, unknown> = {},
  ): CommandInteraction =>
    ({
      isCommand: () => true,
      deferred: false,
      replied: false,
      deferReply: vi.fn(() => Promise.resolve()),
      ...overrides,
    }) as unknown as CommandInteraction;

  let guard: DeferReplyGuard;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      providers: [DeferReplyGuard],
    }).compile();
    guard = moduleRef.get(DeferReplyGuard);
  });

  it('defers a new command interaction', async () => {
    const interaction = createInteraction();

    await expect(guard.canActivate(createContext(interaction))).resolves.toBe(
      true,
    );
    expect(interaction.deferReply).toHaveBeenCalledOnce();
  });

  it('does not defer a non-command interaction', async () => {
    const interaction = createInteraction({ isCommand: () => false });

    await expect(guard.canActivate(createContext(interaction))).resolves.toBe(
      true,
    );
    expect(interaction.deferReply).not.toHaveBeenCalled();
  });

  it('does not defer an already acknowledged interaction', async () => {
    const interaction = createInteraction({ deferred: true });

    await expect(guard.canActivate(createContext(interaction))).resolves.toBe(
      true,
    );
    expect(interaction.deferReply).not.toHaveBeenCalled();
  });

  it('continues when Discord rejects the defer request', async () => {
    const interaction = createInteraction({
      deferReply: vi.fn().mockRejectedValue(new Error('already acknowledged')),
    });

    await expect(guard.canActivate(createContext(interaction))).resolves.toBe(
      true,
    );
  });
});
