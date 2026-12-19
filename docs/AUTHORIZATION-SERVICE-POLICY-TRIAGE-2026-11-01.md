# Service-policy triage - 2026-11-01

Controller-to-service mapping generated for 139 write handlers. This is a structural triage artifact; manual review of the service body and negative tests remain required.

| Controller | Handler | Service method | Service file | Policy markers | Matches |
|---|---|---|---|---|---:|
| ai/conversation/conversation.controller.ts | respond | conversations.getConversation | ai/conversation/conversation.service.ts | OWNER | 1 |
| ai/conversation/conversation.controller.ts | create | conversations.createConversation | ai/conversation/conversation.service.ts | OWNER | 1 |
| ai/conversation/conversation.controller.ts | appendUserMessage | conversations.getConversation | ai/conversation/conversation.service.ts | OWNER | 1 |
| ai/conversation/conversation.controller.ts | createFactCandidate | factDrafts.createDraft | ai/conversation/fact-draft.service.ts | ROLE,OWNER | 1 |
| ai/conversation/conversation.controller.ts | confirmFactCandidate | factDrafts.confirmDraft | ai/conversation/fact-draft.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| ai/conversation/conversation.controller.ts | applyFactCandidate | factDrafts.applyConfirmedDraft | ai/conversation/fact-draft.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| ai/conversation/conversation.controller.ts | rejectFactCandidate | factDrafts.rejectDraft | ai/conversation/fact-draft.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| ai/registry/ai-model-link.controller.ts | link | models.link | ai/registry/ai-model-link-registry.service.ts | REVIEW | 1 |
| ai/registry/ai-model-link.controller.ts | unlink | models.unlink | ai/registry/ai-model-link-registry.service.ts | REVIEW | 1 |
| ai/registry/ai-model-link.controller.ts | selectForEvaluation | models.selectForEvaluation | ai/registry/ai-model-link-registry.service.ts | REVIEW | 1 |
| ai/registry/ai-model-link.controller.ts | activate | models.activate | ai/registry/ai-model-link-registry.service.ts | REVIEW | 1 |
| auth/auth.controller.ts | register | authService.register | auth/auth.service.ts | AUDIT,TX | 2 |
| auth/auth.controller.ts | login | authService.login | auth/auth.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| auth/auth.controller.ts | refresh | authService.refresh | auth/auth.service.ts | ROLE,AUDIT,TX | 1 |
| auth/auth.controller.ts | logout | authService.logout | auth/auth.service.ts | OWNER,AUDIT,TX | 1 |
| crops/crops.controller.ts | create | cropsService.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| crops/crops.controller.ts | update | cropsService.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| crops/crops.controller.ts | restore | cropsService.restore | users/users.service.ts | ROLE,OWNER,TX | 4 |
| crops/crops.controller.ts | archive | cropsService.archive | livestock/livestock.service.ts | ROLE,OWNER,AUDIT,TX | 5 |
| farms/farms.controller.ts | create | farmsService.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| farms/farms.controller.ts | update | farmsService.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| farms/farms.controller.ts | transferFarm | farmsService.transferFarm | farms/farms.service.ts | ROLE,OWNER | 2 |
| farms/farms.controller.ts | addAsset | farmsService.addAsset | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| farms/farms.controller.ts | transferAsset | farmsService.transferFarmAsset | farms/farms.service.ts | ROLE,OWNER | 2 |
| farms/farms.controller.ts | assignAssetCustodian | farmsService.assignFarmAssetCustodian | farms/farms.service.ts | ROLE,OWNER | 1 |
| farms/farms.controller.ts | returnAssetCustody | farmsService.returnFarmAssetCustody | farms/farms.service.ts | ROLE,OWNER | 1 |
| farms/farms.controller.ts | leaseAsset | farmsService.leaseFarmAsset | farms/farms.service.ts | ROLE,OWNER | 1 |
| farms/farms.controller.ts | endAssetLease | farmsService.endFarmAssetLease | farms/farms.service.ts | ROLE,OWNER | 1 |
| farms/farms.controller.ts | mergeAssets | farmsService.mergeFarmAssets | farms/farm-resource-lineage.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 2 |
| farms/farms.controller.ts | splitAsset | farmsService.splitFarmAsset | farms/farm-resource-lineage.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 2 |
| farms/farms.controller.ts | updateAsset | farmsService.updateAsset | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| farms/farms.controller.ts | removeAsset | farmsService.removeAsset | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| farms/farms.controller.ts | restoreAsset | farmsService.restoreAsset | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| farms/farms.controller.ts | addRecord | farmsService.addRecord | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| farms/farms.controller.ts | restore | farmsService.restore | users/users.service.ts | ROLE,OWNER,TX | 4 |
| farms/farms.controller.ts | remove | farmsService.remove | farms/farms.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| finance/finance.controller.ts | create | finance.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| finance/finance.controller.ts | update | finance.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| finance/finance.controller.ts | archive | finance.archive | livestock/livestock.service.ts | ROLE,OWNER,AUDIT,TX | 5 |
| intake/intake.controller.ts | translate | translationService.translate | intake/intake-translation.service.ts | OWNER | 1 |
| intake/intake.controller.ts | create | intakeService.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| inventory/inventory.controller.ts | create | inventory.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| inventory/inventory.controller.ts | update | inventory.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| inventory/inventory.controller.ts | archive | inventory.archive | livestock/livestock.service.ts | ROLE,OWNER,AUDIT,TX | 5 |
| inventory/inventory.controller.ts | recordTransaction | inventory.recordTransaction | inventory/inventory.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| livestock/livestock-records.controller.ts | create | records.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| livestock/livestock.controller.ts | create | service.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| livestock/livestock.controller.ts | update | service.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| livestock/livestock.controller.ts | archive | service.archive | livestock/livestock.service.ts | ROLE,OWNER,AUDIT,TX | 5 |
| livestock/livestock.controller.ts | restore | service.restore | users/users.service.ts | ROLE,OWNER,TX | 4 |
| marketplace/marketplace.controller.ts | uploadMarketplaceImage | marketplace.saveMediaUpload | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | uploadMarketplaceVideo | marketplace.saveMediaUpload | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | saveBuyerProfile | marketplace.saveBuyerProfile | marketplace/marketplace.service.ts | OWNER,AUDIT | 1 |
| marketplace/marketplace.controller.ts | revokeBuyerProfileCrossModuleConsent | marketplace.revokeBuyerProfileCrossModuleConsent | marketplace/marketplace.service.ts | OWNER | 1 |
| marketplace/marketplace.controller.ts | recordListingView | marketplace.recordListingView | marketplace/marketplace.service.ts | REVIEW | 1 |
| marketplace/marketplace.controller.ts | updateFeatureFlag | marketplace.updateFeatureFlag | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createTaxProfile | marketplace.createTaxProfile | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | approveTaxProfile | marketplace.approveTaxProfile | marketplace/marketplace.service.ts | ROLE,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | retireTaxProfile | marketplace.retireTaxProfile | marketplace/marketplace.service.ts | ROLE,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | updateCommercePolicy | marketplace.updateCommercePolicy | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | quoteOrder | marketplace.quoteOrder | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER | 1 |
| marketplace/marketplace.controller.ts | createListingQuestion | marketplace.createListingQuestion | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | answerListingQuestion | marketplace.answerListingQuestion | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | updateSellerProfileVisibilityPolicy | marketplace.updateSellerProfileVisibilityPolicy | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT | 1 |
| marketplace/marketplace.controller.ts | updateMySellerProfile | marketplace.updateSellerProfile | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | addFavorite | marketplace.addFavorite | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | removeFavorite | marketplace.removeFavorite | marketplace/marketplace.service.ts | OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | sendMessage | marketplace.sendMessage | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | markMessageRead | marketplace.markMessageRead | marketplace/marketplace.service.ts | OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createRFQ | marketplace.createRFQ | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | respondToRFQ | marketplace.respondToRFQ | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | decideRFQResponse | marketplace.decideRFQResponse | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | cancelRFQ | marketplace.cancelRFQ | marketplace/marketplace.service.ts | OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createPayoutHold | marketplace.createPayoutHold | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | releasePayoutHold | marketplace.releasePayoutHold | marketplace/marketplace.service.ts | ROLE,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | runMarketplaceReconciliation | marketplace.runMarketplaceReconciliation | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createTrustCase | marketplace.createTrustCase | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | resolveTrustCase | marketplace.resolveTrustCase | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | revokeRestriction | marketplace.revokeRestriction | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | respondToReview | marketplace.respondToReview | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | moderateReview | marketplace.moderateReview | marketplace/marketplace.service.ts | ROLE,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createReview | marketplace.createReview | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createOrder | marketplace.createOrder | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createSandboxPaymentIntent | marketplace.createSandboxPaymentIntent | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createSandboxChargeback | marketplace.createSandboxChargeback | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | submitSandboxChargebackEvidence | marketplace.submitSandboxChargebackEvidence | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | createSandboxRefundRequest | marketplace.createSandboxRefundRequest | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | handleSandboxChargebackWebhook | marketplace.handleSandboxChargebackWebhook | marketplace/marketplace.service.ts | AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | handleSandboxRefundWebhook | marketplace.handleSandboxRefundWebhook | marketplace/marketplace.service.ts | AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | handleSandboxPaymentWebhook | marketplace.handleSandboxPaymentWebhook | marketplace/marketplace.service.ts | AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | updateDelivery | marketplace.updateDelivery | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | confirmDelivery | marketplace.confirmDelivery | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | counterOffer | marketplace.counterOffer | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | confirmOrderPrice | marketplace.confirmOrderPrice | marketplace/marketplace.service.ts | AUTHZ,ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | acceptOrder | marketplace.acceptOrder | marketplace/marketplace.service.ts | ROLE,OWNER | 1 |
| marketplace/marketplace.controller.ts | rejectOrder | marketplace.rejectOrder | marketplace/marketplace.service.ts | ROLE,OWNER | 1 |
| marketplace/marketplace.controller.ts | cancelOrder | marketplace.cancelOrder | marketplace/marketplace.service.ts | ROLE,OWNER | 1 |
| marketplace/marketplace.controller.ts | completeOrder | marketplace.completeOrder | marketplace/marketplace.service.ts | ROLE,OWNER | 1 |
| marketplace/marketplace.controller.ts | create | marketplace.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| marketplace/marketplace.controller.ts | update | marketplace.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| marketplace/marketplace.controller.ts | publish | marketplace.publish | marketplace/marketplace.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| marketplace/marketplace.controller.ts | archive | marketplace.archive | livestock/livestock.service.ts | ROLE,OWNER,AUDIT,TX | 5 |
| notifications/messaging-integrations.controller.ts | connectArattai | messaging.connectArattai | notifications/messaging-integration.service.ts | OWNER | 1 |
| notifications/messaging-integrations.controller.ts | disconnect | messaging.disconnect | notifications/messaging-integration.service.ts | OWNER | 1 |
| notifications/messaging-integrations.controller.ts | recordConsent | messaging.recordPromotionalConsent | notifications/messaging-integration.service.ts | OWNER | 1 |
| notifications/messaging-integrations.controller.ts | revokeConsent | messaging.revokeConsent | notifications/messaging-integration.service.ts | OWNER | 1 |
| notifications/messaging-integrations.controller.ts | testPromotion | messaging.sendTestPromotion | notifications/messaging-integration.service.ts | OWNER | 1 |
| notifications/messaging-integrations.controller.ts | sendTransactional | messaging.sendTransactionalMessage | notifications/messaging-integration.service.ts | OWNER,TX | 1 |
| notifications/messaging-integrations.controller.ts | sendPromotion | messaging.sendPromotionalMessage | notifications/messaging-integration.service.ts | OWNER,TX | 1 |
| notifications/notifications.controller.ts | markRead | notifications.markRead | notifications/notifications.service.ts | OWNER | 1 |
| notifications/notifications.controller.ts | markAllRead | notifications.markAllRead | notifications/notifications.service.ts | OWNER | 1 |
| platform/authorization/permission-admin.controller.ts | setAccessMatrixSettings | prisma.$transaction | NOT_FOUND | REVIEW | 0 |
| platform/authorization/permission-admin.controller.ts | reconcileRegistryPermissions | permissions.getRegistryReconciliation | platform/authorization/permission.service.ts | REVIEW | 1 |
| platform/god-mode/god-mode.controller.ts | rollbackAiConfiguration | audit.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| platform/god-mode/god-mode.controller.ts | updateAiConfiguration | audit.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| platform/god-mode/god-mode.controller.ts | updateValidationPolicy | configuration.updateValidationPolicy | platform/god-mode/god-configuration.service.ts | AUDIT,TX | 1 |
| platform/god-mode/god-mode.controller.ts | rotateDatabaseCredential | databaseCredentials.rotatePassword | platform/god-mode/god-database-credential.service.ts | AUDIT | 1 |
| platform/god-mode/god-mode.controller.ts | updateRolePermission | registry.getModule | ai/registry/ai-registry.service.ts | REVIEW | 2 |
| platform/god-mode/god-mode.controller.ts | updateCapabilityPolicy | registry.get | platform/registry/registry.service.ts | REVIEW | 2 |
| platform/god-mode/god-mode.controller.ts | updateModuleLifecycle | lifecycle.updateLifecycle | platform/registry/module-lifecycle.service.ts | AUDIT,TX | 1 |
| platform/god-mode/god-mode.controller.ts | rollbackModuleLifecycle | lifecycle.rollbackLifecycle | platform/registry/module-lifecycle.service.ts | REVIEW | 1 |
| platform/god-mode/god-mode.controller.ts | requestConfigurationApproval | configuration.requestApproval | platform/god-mode/god-configuration.service.ts | AUDIT,TX | 1 |
| platform/god-mode/god-mode.controller.ts | configurationRollback | configuration.rollback | platform/god-mode/god-configuration.service.ts | AUDIT,TX | 1 |
| platform/god-mode/god-mode.controller.ts | configurationUpdate | configuration.update | users/users.service.ts | ROLE,OWNER,TX | 8 |
| platform/registry/registry.controller.ts | updateCredentialArtifactSettings | credentialArtifacts.updateSettings | credential-artifact.service.ts | REVIEW | 1 |
| platform/relationships/transfer-request.controller.ts | create | transfers.create | users/users.service.ts | ROLE,AUDIT,TX | 11 |
| platform/relationships/transfer-request.controller.ts | accept | transfers.accept | platform/relationships/transfer-request.service.ts | REVIEW | 1 |
| platform/relationships/transfer-request.controller.ts | reject | transfers.reject | platform/relationships/transfer-request.service.ts | OWNER,AUDIT,TX | 1 |
| platform/relationships/transfer-request.controller.ts | cancel | transfers.cancel | platform/relationships/transfer-request.service.ts | ROLE,OWNER,AUDIT,TX | 1 |
| platform/relationships/transfer-request.controller.ts | approve | transfers.approve | platform/relationships/transfer-request.service.ts | ROLE,AUDIT,TX | 1 |
| platform/super-admin/super-admin-control.controller.ts | rollbackModuleLifecycle | lifecycle.getHistory | users/users.service.ts | OWNER | 2 |
| platform/super-admin/super-admin-control.controller.ts | updateModuleLifecycle | lifecycle.updateLifecycle | platform/registry/module-lifecycle.service.ts | AUDIT,TX | 1 |
| platform/super-admin/super-admin-control.controller.ts | decideGovernanceApproval | godConfiguration.decideApproval | platform/god-mode/god-configuration.service.ts | ROLE,AUDIT,TX | 1 |
| platform/super-admin/super-admin-control.controller.ts | setRolePermissions | prisma.$transaction | NOT_FOUND | REVIEW | 0 |
| users/users.controller.ts | create | authorizationService.assertCan | platform/authorization/authorization.service.ts | AUTHZ,OWNER | 1 |
| users/users.controller.ts | update | authorizationService.assertCan | platform/authorization/authorization.service.ts | AUTHZ,OWNER | 1 |
| users/users.controller.ts | restoreVersion | authorizationService.assertCan | platform/authorization/authorization.service.ts | AUTHZ,OWNER | 1 |
| users/users.controller.ts | restore | authorizationService.assertCan | platform/authorization/authorization.service.ts | AUTHZ,OWNER | 1 |
| users/users.controller.ts | bulkDelete | authorizationService.assertCan | platform/authorization/authorization.service.ts | AUTHZ,OWNER | 1 |

## Live Registry and stale permission verification — 2026-11-15 01:35 IST

- Authenticated live DB role-boundary E2E passed 6/6.
- Registry resource reconciliation: 189 declared / 189 covered, 0 missing, 6 stale persisted permission rows.
- Role-grant reconciliation: 758 declared / 758 covered, 0 missing, 0 stale.
- All six stale rows are `farms/farmRecord` UPDATE/DELETE across GLOBAL, FARM and OWN. Registry declares only READ and CREATE for this append-only resource. Stale rows have no access grants; historic role assignments are retained.
- PermissionService filters resource permissions against Registry capability declarations before AuthorizationService evaluates them. Live authorization checks confirmed UPDATE/DELETE denied for Admin, administrative Super Admin and Farmer.
- Keep the stale rows preserved; no cleanup/deletion. Revisit only with a separate audit/retention decision.
