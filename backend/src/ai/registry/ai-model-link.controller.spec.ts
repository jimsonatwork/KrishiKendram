import { AuthorityTier, UserRole } from '@prisma/client';
import { ServiceUnavailableException } from '@nestjs/common';
import { AiModelLinkController } from './ai-model-link.controller';

describe('AiModelLinkController', () => {
  const snapshot = { registryId: 'KK-AI-REGISTRY-001', version: 1, activeModelId: 'qwen3:1.7b' };
  let controller: AiModelLinkController;
  let models: any;
  let prisma: any;
  let audit: any;
  const request = {
    user: { userId: 'god-1', role: UserRole.SUPER_ADMIN },
    ip: '127.0.0.1',
    headers: { 'user-agent': 'god-mode-test' },
  } as any;

  beforeEach(() => {
    models = {
      snapshot: jest.fn().mockReturnValue(snapshot),
      restoreSnapshot: jest.fn(),
      link: jest.fn().mockReturnValue({ registryId: 'KK-AI-REGISTRY-001', version: 2, modelId: 'qwen3.5:0.8b', linked: true }),
      unlink: jest.fn(),
      selectForEvaluation: jest.fn(),
      activate: jest.fn(),
    };
    prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          email: 'jimson@jimson.jimson',
          role: UserRole.SUPER_ADMIN,
          authorityTier: AuthorityTier.SYSTEM_GOD,
        }),
      },
    };
    audit = { create: jest.fn().mockRejectedValue(new Error('audit unavailable')) };
    controller = new AiModelLinkController(models, prisma, audit);
  });

  it('restores the prior model-link registry when the audit event cannot be written', async () => {
    await expect(controller.link(request, 'qwen3.5:0.8b', { reason: 'Link approved local model for controlled evaluation' })).rejects.toThrow('audit unavailable');
    expect(models.snapshot).toHaveBeenCalledTimes(1);
    expect(models.link).toHaveBeenCalledWith('qwen3.5:0.8b');
    expect(models.restoreSnapshot).toHaveBeenCalledWith(snapshot, 2);
    expect(audit.create).toHaveBeenCalledWith(expect.objectContaining({
      actorId: 'god-1',
      action: 'AI_MODEL_LINKED',
      ipAddress: '127.0.0.1',
      userAgent: 'god-mode-test',
      metadata: expect.objectContaining({ reason: 'Link approved local model for controlled evaluation' }),
    }));
  });

  it('fails closed when a concurrent model-link update prevents audit rollback', async () => {
    models.restoreSnapshot.mockImplementation(() => { throw new Error('newer version exists'); });
    await expect(controller.link(request, 'qwen3.5:0.8b', { reason: 'Link approved local model for controlled evaluation' }))
      .rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it('requires a meaningful reason before any model-link mutation', async () => {
    await expect(controller.link(request, 'qwen3.5:0.8b', { reason: 'short' }))
      .rejects.toThrow('meaningful AI model registry change reason');
    expect(models.link).not.toHaveBeenCalled();
    expect(audit.create).not.toHaveBeenCalled();
  });

  it('does not write a model-link change for a non-God actor', async () => {
    prisma.user.findUnique.mockResolvedValueOnce({
      email: 'admin@example.test',
      role: UserRole.SUPER_ADMIN,
      authorityTier: AuthorityTier.ADMINISTRATIVE,
    });
    await expect(controller.link(request, 'qwen3.5:0.8b', { reason: 'Link approved local model for controlled evaluation' })).rejects.toThrow('protected system-authority identity');
    expect(models.link).not.toHaveBeenCalled();
    expect(audit.create).not.toHaveBeenCalled();
  });
});
