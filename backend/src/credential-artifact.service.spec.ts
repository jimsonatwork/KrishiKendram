import { ForbiddenException } from '@nestjs/common';
import { CredentialArtifactService } from './credential-artifact.service';

describe('CredentialArtifactService immutable settings', () => {
  let service: CredentialArtifactService;

  beforeEach(() => {
    service = new CredentialArtifactService();
  });

  it('returns the canonical credential artifact settings for a no-op update', async () => {
    await expect(service.updateSettings({ createPatternFile: false, createPasswordFile: true }))
      .resolves.toMatchObject({ canonical: true, createPatternFile: false, createPasswordFile: true });
  });

  it('rejects attempts to enable pattern artifacts or disable canonical password artifacts', async () => {
    await expect(service.updateSettings({ createPatternFile: true })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.updateSettings({ createPasswordFile: false })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
