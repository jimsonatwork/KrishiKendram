import { BadRequestException, Body, Controller, Get, Param, Post, Req, ServiceUnavailableException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthorityTier, Prisma, UserRole } from '@prisma/client';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../../platform/audit/audit.service';
import { AiModelLinkRegistryService } from './ai-model-link-registry.service';

type ModelAdminRequest = { user?: { userId?: string; role?: UserRole }; ip?: string; headers?: Record<string, string | string[] | undefined> };

@Controller('admin/ai/models')
@UseGuards(JwtAuthGuard)
export class AiModelLinkController {
  constructor(private readonly models: AiModelLinkRegistryService, private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  @Get()
  async getModels(@Req() request: ModelAdminRequest) { await this.assertGodMode(request); return this.models.getStatus(); }

  @Post(':modelId/link')
  async link(@Req() request: ModelAdminRequest, @Param('modelId') modelId: string, @Body() body: { reason?: string }) {
    await this.assertGodMode(request);
    const reason = this.requireReason(body?.reason);
    return this.changeWithAudit(request, 'AI_MODEL_LINKED', modelId, reason, () => this.models.link(modelId));
  }

  @Post(':modelId/unlink')
  async unlink(@Req() request: ModelAdminRequest, @Param('modelId') modelId: string, @Body() body: { reason?: string }) {
    await this.assertGodMode(request);
    const reason = this.requireReason(body?.reason);
    return this.changeWithAudit(request, 'AI_MODEL_UNLINKED', modelId, reason, () => this.models.unlink(modelId));
  }

  @Post(':modelId/evaluate')
  async selectForEvaluation(@Req() request: ModelAdminRequest, @Param('modelId') modelId: string, @Body() body: { reason?: string }) {
    await this.assertGodMode(request);
    const reason = this.requireReason(body?.reason);
    return this.changeWithAudit(request, 'AI_MODEL_SELECTED_FOR_EVALUATION', modelId, reason, () => this.models.selectForEvaluation(modelId));
  }

  @Post(':modelId/activate')
  async activate(@Req() request: ModelAdminRequest, @Param('modelId') modelId: string, @Body() body: { reason?: string }) {
    await this.assertGodMode(request);
    const reason = this.requireReason(body?.reason);
    return this.changeWithAudit(request, 'AI_MODEL_ACTIVATED', modelId, reason, () => this.models.activate(modelId));
  }

  private async assertGodMode(request: ModelAdminRequest): Promise<void> {
    if (request.user?.role !== UserRole.SUPER_ADMIN || !request.user.userId) throw new UnauthorizedException('Protected system authority is required for AI model connection changes.');
    const user = await this.prisma.user.findUnique({ where: { id: request.user.userId }, select: { email: true, role: true, authorityTier: true } });
    if (user?.role !== UserRole.SUPER_ADMIN || user.authorityTier !== AuthorityTier.SYSTEM_GOD || user.email?.toLowerCase() !== 'jimson@jimson.jimson') {
      throw new UnauthorizedException('Only the protected system-authority identity can change AI model connections.');
    }
  }

  private requireReason(value?: string): string {
    const reason = value?.trim();
    if (!reason || reason.length < 8 || reason.length > 500) {
      throw new BadRequestException('A meaningful AI model registry change reason (8-500 characters) is required.');
    }
    return reason;
  }

  private async changeWithAudit(
    request: ModelAdminRequest,
    action: string,
    modelId: string,
    reason: string,
    change: () => Promise<{ version: number }> | { version: number },
  ) {
    const snapshot = this.models.snapshot();
    const result = await change();
    try {
      await this.auditChange(request, action, modelId, result, reason);
    } catch (error) {
      try {
        this.models.restoreSnapshot(snapshot, result.version);
      } catch {
        throw new ServiceUnavailableException('AI model registry change could not be audited and automatic rollback was blocked by a concurrent update. Reconcile the canonical model registry before further changes.');
      }
      throw error;
    }
    return result;
  }

  private async auditChange(request: ModelAdminRequest, action: string, modelId: string, result: unknown, reason: string): Promise<void> {
    await this.audit.create({ actorId: request.user?.userId ?? null, action, resourceType: 'AI_MODEL_LINK_REGISTRY', resourceId: modelId, description: action.replace(/_/g, ' ').toLowerCase(), metadata: { result, reason } as Prisma.InputJsonValue, ipAddress: request.ip ?? null, userAgent: String(request.headers?.['user-agent'] ?? '') || null });
  }
}
