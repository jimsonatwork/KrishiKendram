# Write-handler authorization checklist - 2026-11-01

Generated structural checklist: 139 POST/PATCH/PUT/DELETE route declarations across 19 controllers.
Markers are triage hints only; service-level policy and negative-test review remains required.

| Controller | Line | Method | Handler | Structural markers | Service call |
|---|---:|---|---|---|---|
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 66 | Post | respond | OWNER | conversations.getConversation |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 360 | Post | create | OWNER | conversations.createConversation |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 380 | Post | appendUserMessage | OWNER | conversations.getConversation |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 427 | Post | createFactCandidate | OWNER | factDrafts.createDraft |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 472 | Post | confirmFactCandidate | OWNER | factDrafts.confirmDraft |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 490 | Post | applyFactCandidate | OWNER | factDrafts.applyConfirmedDraft |
| /home/jj/Dev/KrishiKendram/backend/src/ai/conversation/conversation.controller.ts | 508 | Post | rejectFactCandidate | OWNER | factDrafts.rejectDraft |
| /home/jj/Dev/KrishiKendram/backend/src/ai/registry/ai-model-link.controller.ts | 18 | Post | link | ROLE | models.link |
| /home/jj/Dev/KrishiKendram/backend/src/ai/registry/ai-model-link.controller.ts | 25 | Post | unlink | ROLE | models.unlink |
| /home/jj/Dev/KrishiKendram/backend/src/ai/registry/ai-model-link.controller.ts | 32 | Post | selectForEvaluation | ROLE | models.selectForEvaluation |
| /home/jj/Dev/KrishiKendram/backend/src/ai/registry/ai-model-link.controller.ts | 39 | Post | activate | ROLE,OWNER | models.activate |
| /home/jj/Dev/KrishiKendram/backend/src/auth/auth.controller.ts | 25 | Post | register | PUBLIC_THROTTLED_5_PER_MIN | authService.register |
| /home/jj/Dev/KrishiKendram/backend/src/auth/auth.controller.ts | 32 | Post | login | PUBLIC_THROTTLED_10_PER_MIN | authService.login |
| /home/jj/Dev/KrishiKendram/backend/src/auth/auth.controller.ts | 39 | Post | refresh | PUBLIC_THROTTLED_20_PER_MIN | authService.refresh |
| /home/jj/Dev/KrishiKendram/backend/src/auth/auth.controller.ts | 46 | Post | logout | OWNER | authService.logout |
| /home/jj/Dev/KrishiKendram/backend/src/crops/crops.controller.ts | 27 | Post | create | OWNER | cropsService.create |
| /home/jj/Dev/KrishiKendram/backend/src/crops/crops.controller.ts | 83 | Patch | update | OWNER | cropsService.update |
| /home/jj/Dev/KrishiKendram/backend/src/crops/crops.controller.ts | 97 | Post | restore | OWNER | cropsService.restore |
| /home/jj/Dev/KrishiKendram/backend/src/crops/crops.controller.ts | 109 | Delete | archive | OWNER | cropsService.archive |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 35 | Post | create | OWNER | farmsService.create |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 79 | Patch | update | OWNER | farmsService.update |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 117 | Post | transferFarm | OWNER | farmsService.transferFarm |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 157 | Post | addAsset | OWNER | farmsService.addAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 199 | Post | transferAsset | OWNER | farmsService.transferFarmAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 215 | Post | assignAssetCustodian | OWNER | farmsService.assignFarmAssetCustodian |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 231 | Post | returnAssetCustody | OWNER | farmsService.returnFarmAssetCustody |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 247 | Post | leaseAsset | OWNER | farmsService.leaseFarmAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 263 | Post | endAssetLease | OWNER | farmsService.endFarmAssetLease |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 293 | Post | mergeAssets | OWNER | farmsService.mergeFarmAssets |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 307 | Post | splitAsset | OWNER | farmsService.splitFarmAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 323 | Patch | updateAsset | OWNER | farmsService.updateAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 339 | Delete | removeAsset | OWNER | farmsService.removeAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 353 | Post | restoreAsset | OWNER | farmsService.restoreAsset |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 367 | Post | addRecord | OWNER | farmsService.addRecord |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 381 | Post | restore | OWNER | farmsService.restore |
| /home/jj/Dev/KrishiKendram/backend/src/farms/farms.controller.ts | 393 | Delete | remove | OWNER | farmsService.remove |
| /home/jj/Dev/KrishiKendram/backend/src/finance/finance.controller.ts | 12 | Post | create | OWNER | finance.create |
| /home/jj/Dev/KrishiKendram/backend/src/finance/finance.controller.ts | 13 | Patch | update | OWNER | finance.update |
| /home/jj/Dev/KrishiKendram/backend/src/finance/finance.controller.ts | 14 | Delete | archive | OWNER | finance.archive |
| /home/jj/Dev/KrishiKendram/backend/src/intake/intake.controller.ts | 24 | Post | translate | OWNER | translationService.translate |
| /home/jj/Dev/KrishiKendram/backend/src/intake/intake.controller.ts | 29 | Post | create | OWNER | intakeService.create |
| /home/jj/Dev/KrishiKendram/backend/src/inventory/inventory.controller.ts | 13 | Post | create | OWNER | inventory.create |
| /home/jj/Dev/KrishiKendram/backend/src/inventory/inventory.controller.ts | 15 | Patch | update | OWNER | inventory.update |
| /home/jj/Dev/KrishiKendram/backend/src/inventory/inventory.controller.ts | 16 | Delete | archive | OWNER | inventory.archive |
| /home/jj/Dev/KrishiKendram/backend/src/inventory/inventory.controller.ts | 17 | Post | recordTransaction | OWNER | inventory.recordTransaction |
| /home/jj/Dev/KrishiKendram/backend/src/livestock/livestock-records.controller.ts | 11 | Post | create | OWNER | records.create |
| /home/jj/Dev/KrishiKendram/backend/src/livestock/livestock.controller.ts | 15 | Post | create | OWNER | service.create |
| /home/jj/Dev/KrishiKendram/backend/src/livestock/livestock.controller.ts | 40 | Patch | update | OWNER | service.update |
| /home/jj/Dev/KrishiKendram/backend/src/livestock/livestock.controller.ts | 45 | Delete | archive | OWNER | service.archive |
| /home/jj/Dev/KrishiKendram/backend/src/livestock/livestock.controller.ts | 50 | Post | restore | OWNER | service.restore |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 43 | Post | uploadMarketplaceImage | OWNER | marketplace.saveMediaUpload |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 48 | Post | uploadMarketplaceVideo | OWNER | marketplace.saveMediaUpload |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 55 | Patch | saveBuyerProfile | OWNER,JWT | marketplace.saveBuyerProfile |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 56 | Post | revokeBuyerProfileCrossModuleConsent | OWNER,JWT | marketplace.revokeBuyerProfileCrossModuleConsent |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 58 | Post | recordListingView | PUBLIC_THROTTLED_60_PER_MIN_SESSION_HASHED | marketplace.recordListingView |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 64 | Patch | updateFeatureFlag | OWNER,JWT | marketplace.updateFeatureFlag |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 66 | Post | createTaxProfile | OWNER,JWT | marketplace.createTaxProfile |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 67 | Patch | approveTaxProfile | OWNER,JWT | marketplace.approveTaxProfile |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 68 | Patch | retireTaxProfile | OWNER,JWT | marketplace.retireTaxProfile |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 69 | Patch | updateCommercePolicy | OWNER,JWT | marketplace.updateCommercePolicy |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 70 | Post | quoteOrder | OWNER,JWT | marketplace.quoteOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 76 | Post | createListingQuestion | OWNER,JWT | marketplace.createListingQuestion |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 77 | Patch | answerListingQuestion | OWNER,JWT | marketplace.answerListingQuestion |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 82 | Patch | updateSellerProfileVisibilityPolicy | OWNER,JWT | marketplace.updateSellerProfileVisibilityPolicy |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 84 | Patch | updateMySellerProfile | OWNER,JWT | marketplace.updateSellerProfile |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 87 | Post | addFavorite | OWNER,JWT | marketplace.addFavorite |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 88 | Delete | removeFavorite | OWNER,JWT | marketplace.removeFavorite |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 90 | Post | sendMessage | OWNER,JWT | marketplace.sendMessage |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 91 | Patch | markMessageRead | OWNER,JWT | marketplace.markMessageRead |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 94 | Post | createRFQ | OWNER,JWT | marketplace.createRFQ |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 95 | Post | respondToRFQ | OWNER,JWT | marketplace.respondToRFQ |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 96 | Patch | decideRFQResponse | OWNER,JWT | marketplace.decideRFQResponse |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 97 | Patch | cancelRFQ | OWNER,JWT | marketplace.cancelRFQ |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 100 | Post | createPayoutHold | OWNER,JWT | marketplace.createPayoutHold |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 101 | Patch | releasePayoutHold | OWNER,JWT | marketplace.releasePayoutHold |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 102 | Post | runMarketplaceReconciliation | OWNER,JWT | marketplace.runMarketplaceReconciliation |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 105 | Post | createTrustCase | OWNER,JWT | marketplace.createTrustCase |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 106 | Patch | resolveTrustCase | OWNER,JWT | marketplace.resolveTrustCase |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 108 | Patch | revokeRestriction | OWNER,JWT | marketplace.revokeRestriction |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 110 | Patch | respondToReview | OWNER,JWT | marketplace.respondToReview |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 111 | Patch | moderateReview | OWNER,JWT | marketplace.moderateReview |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 113 | Post | createReview | OWNER,JWT | marketplace.createReview |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 114 | Post | createOrder | OWNER,JWT | marketplace.createOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 115 | Post | createSandboxPaymentIntent | OWNER,JWT | marketplace.createSandboxPaymentIntent |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 116 | Post | createSandboxChargeback | OWNER,JWT | marketplace.createSandboxChargeback |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 117 | Patch | submitSandboxChargebackEvidence | OWNER,JWT | marketplace.submitSandboxChargebackEvidence |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 118 | Post | createSandboxRefundRequest | OWNER,JWT | marketplace.createSandboxRefundRequest |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 119 | Post | handleSandboxChargebackWebhook | PUBLIC_THROTTLED_300_PER_MIN_HMAC | marketplace.handleSandboxChargebackWebhook |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 120 | Post | handleSandboxRefundWebhook | PUBLIC_THROTTLED_300_PER_MIN_HMAC | marketplace.handleSandboxRefundWebhook |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 121 | Post | handleSandboxPaymentWebhook | PUBLIC_THROTTLED_300_PER_MIN_HMAC | marketplace.handleSandboxPaymentWebhook |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 122 | Patch | updateDelivery | OWNER,JWT | marketplace.updateDelivery |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 123 | Post | confirmDelivery | OWNER,JWT | marketplace.confirmDelivery |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 124 | Post | counterOffer | OWNER,JWT | marketplace.counterOffer |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 125 | Post | confirmOrderPrice | OWNER,JWT | marketplace.confirmOrderPrice |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 126 | Post | acceptOrder | OWNER,JWT | marketplace.acceptOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 127 | Post | rejectOrder | OWNER,JWT | marketplace.rejectOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 128 | Post | cancelOrder | OWNER,JWT | marketplace.cancelOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 129 | Post | completeOrder | OWNER,JWT | marketplace.completeOrder |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 130 | Post | create | OWNER,JWT | marketplace.create |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 131 | Patch | update | OWNER,JWT | marketplace.update |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 132 | Post | publish | OWNER,JWT | marketplace.publish |
| /home/jj/Dev/KrishiKendram/backend/src/marketplace/marketplace.controller.ts | 133 | Delete | archive | OWNER,JWT | marketplace.archive |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 11 | Post | connectArattai | OWNER | messaging.connectArattai |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 12 | Delete | disconnect | OWNER | messaging.disconnect |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 14 | Post | recordConsent | OWNER | messaging.recordPromotionalConsent |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 15 | Delete | revokeConsent | OWNER | messaging.revokeConsent |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 16 | Post | testPromotion | OWNER | messaging.sendTestPromotion |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 17 | Post | sendTransactional | OWNER | messaging.sendTransactionalMessage |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/messaging-integrations.controller.ts | 18 | Post | sendPromotion | OWNER | messaging.sendPromotionalMessage |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/notifications.controller.ts | 12 | Patch | markRead | OWNER | notifications.markRead |
| /home/jj/Dev/KrishiKendram/backend/src/notifications/notifications.controller.ts | 13 | Post | markAllRead | OWNER | notifications.markAllRead |
| /home/jj/Dev/KrishiKendram/backend/src/platform/authorization/permission-admin.controller.ts | 45 | Patch | setAccessMatrixSettings | AUTHZ,ROLE,OWNER | prisma.$transaction |
| /home/jj/Dev/KrishiKendram/backend/src/platform/authorization/permission-admin.controller.ts | 116 | Post | reconcileRegistryPermissions | AUTHZ,ROLE,OWNER | permissions.getRegistryReconciliation |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 93 | Post | rollbackAiConfiguration | ROLE,OWNER | audit.create |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 123 | Patch | updateAiConfiguration | ROLE,OWNER | audit.create |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 175 | Patch | updateValidationPolicy | ROLE,OWNER | configuration.updateValidationPolicy |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 193 | Post | rotateDatabaseCredential | ROLE,OWNER | databaseCredentials.rotatePassword |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 223 | Patch | updateRolePermission | ROLE,OWNER | registry.getModule |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 313 | Patch | updateCapabilityPolicy | ROLE,OWNER | registry.get |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 384 | Patch | updateModuleLifecycle | ROLE,OWNER | lifecycle.updateLifecycle |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 402 | Post | rollbackModuleLifecycle | ROLE,OWNER | lifecycle.rollbackLifecycle |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 447 | Post | requestConfigurationApproval | ROLE,OWNER | configuration.requestApproval |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 484 | Post | configurationRollback | ROLE,OWNER | configuration.rollback |
| /home/jj/Dev/KrishiKendram/backend/src/platform/god-mode/god-mode.controller.ts | 501 | Patch | configurationUpdate | ROLE,OWNER | configuration.update |
| /home/jj/Dev/KrishiKendram/backend/src/platform/registry/registry.controller.ts | 66 | Patch | updateCredentialArtifactSettings | ROLE | credentialArtifacts.updateSettings |
| /home/jj/Dev/KrishiKendram/backend/src/platform/relationships/transfer-request.controller.ts | 15 | Post | create | OWNER | transfers.create |
| /home/jj/Dev/KrishiKendram/backend/src/platform/relationships/transfer-request.controller.ts | 50 | Post | accept | OWNER | transfers.accept |
| /home/jj/Dev/KrishiKendram/backend/src/platform/relationships/transfer-request.controller.ts | 55 | Post | reject | OWNER | transfers.reject |
| /home/jj/Dev/KrishiKendram/backend/src/platform/relationships/transfer-request.controller.ts | 60 | Post | cancel | OWNER | transfers.cancel |
| /home/jj/Dev/KrishiKendram/backend/src/platform/relationships/transfer-request.controller.ts | 65 | Post | approve | OWNER | transfers.approve |
| /home/jj/Dev/KrishiKendram/backend/src/platform/super-admin/super-admin-control.controller.ts | 90 | Post | rollbackModuleLifecycle | AUTHZ,ROLE,OWNER | lifecycle.getHistory |
| /home/jj/Dev/KrishiKendram/backend/src/platform/super-admin/super-admin-control.controller.ts | 122 | Patch | updateModuleLifecycle | AUTHZ,ROLE,OWNER | lifecycle.updateLifecycle |
| /home/jj/Dev/KrishiKendram/backend/src/platform/super-admin/super-admin-control.controller.ts | 153 | Post | decideGovernanceApproval | ROLE,OWNER | godConfiguration.decideApproval |
| /home/jj/Dev/KrishiKendram/backend/src/platform/super-admin/super-admin-control.controller.ts | 283 | Patch | setRolePermissions | ROLE,OWNER | prisma.$transaction |
| /home/jj/Dev/KrishiKendram/backend/src/users/users.controller.ts | 248 | Post | create | AUTHZ,OWNER | authorizationService.assertCan |
| /home/jj/Dev/KrishiKendram/backend/src/users/users.controller.ts | 268 | Patch | update | AUTHZ,OWNER | authorizationService.assertCan |
| /home/jj/Dev/KrishiKendram/backend/src/users/users.controller.ts | 308 | Post | restoreVersion | AUTHZ,OWNER | authorizationService.assertCan |
| /home/jj/Dev/KrishiKendram/backend/src/users/users.controller.ts | 333 | Post | restore | AUTHZ,OWNER | authorizationService.assertCan |
| /home/jj/Dev/KrishiKendram/backend/src/users/users.controller.ts | 353 | Delete | bulkDelete | AUTHZ,OWNER | authorizationService.assertCan |


## Public write-route review - 2026-11-01

All seven public write routes are now individually accounted for:
- Auth register/login/refresh: ThrottlerGuard with named auth limits of 5, 10 and 20 requests per minute respectively.
- Marketplace listing-view event: ThrottlerGuard at 60/minute, requires a bounded anonymous session key, stores only SHA-256 session hash, checks listing is published, deduplicates per session/hour, and is feature-flag controlled.
- Marketplace sandbox payment/refund/chargeback webhooks: ThrottlerGuard at 300/minute and HMAC-SHA256 signature verification over raw request body with timingSafeEqual. These handlers remain simulation-only; they do not move money.
- MarketplaceModule imports a dedicated named marketplace throttler. No public exception is left unclassified.

## Manual semantic review progress — 2026-11-01 07:30 IST

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| AI model-link registry | 4 | Exact canonical God identity; reason required; approved local catalogue only; local Ollama reachability/install checks; evaluation-only models cannot activate; audit failure compensates only against the written version; async activation/evaluation now reject stale registry versions after runtime probes. | 2 suites / 14 tests passed. | REVIEWED |
| Resource transfer requests | 5 | JWT-authenticated actor; source-owner/admin create boundary; destination-only accept/reject; source-only cancel; admin-only approve; active destination; expiry/effective-time and current-owner checks; atomic status claim, relationship/movement/lineage and audit; approval reason required (8–500). | 1 suite / 20 tests passed. | REVIEWED |

This is a manual semantic review of 9 of the 132 JWT-protected write handlers, not a completion claim for the full authorization inventory. Remaining handlers require the same controller-to-service inspection and negative-case evidence.

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| Messaging integrations | 7 | JWT actor is the owner boundary for provider connections and consent. Provider tokens are AES-256-GCM encrypted and never returned. Consent is purpose-scoped, explicit, encrypted and hashed. Transactional/promotional sends require active matching-purpose consent. Connect/disconnect/consent mutations and send request/outcome events are actor-attributed and audited; provider calls have a 15-second timeout. Revocation/disconnect remain available when Notifications is disabled. | 2 suites / 12 tests passed. | REVIEWED |

Total manual semantic review: 16/132 authenticated write handlers. The other 116 remain open. Notifications read-receipt handlers are not included in this count.

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| Platform Permissions / God Mode / Super Admin | 17 | JWT active-account validation; Admin/Super Admin/God boundaries; exact God root checks; reason-required changes; Registry-declared capability validation; two-person configuration approval; version-bound rollback; transactional actor audit; module lifecycle/dependency transition checks; stale grants preserved. | 4 suites / 31 tests passed. | REVIEWED |

Manual semantic review total: 33/132 authenticated write handlers. Remaining 99 are open. This does not close the authorized Admin UI reconciliation or authenticated real-role acceptance gates.

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| AI conversation and fact drafts | 7 | Conversation owner is checked before model/provider context is built; module context is authorized before protected module data is loaded; module services retain owner-scoped READ checks. Fact drafts require user-authored evidence, registered module/entity/field, field-level authorization, central validation and explicit confirmation. Confirm/apply/reject bind to a timing-safe preview hash, recheck current authorization and state, and audit transitions. Apply locks target rows, rejects stale values and writes through normal module services in one transaction. | 3 suites / 63 tests passed. | REVIEWED |

Manual semantic review total: 55/132 authenticated write handlers. Remaining 77 remain open.

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| Marketplace listing/media and tax/commerce governance | 10 | Image/video uploads require JWT, CREATE authorization, feature/restriction checks, content-signature validation and audit; listing create/update/publish/archive use central field validation, linked-resource ownership and transactional audit with soft archive; tax profiles separate Admin draft creation from Super Admin approval/retirement with qualified references; commerce policy is role-gated and now requires an 8–500 character reason recorded in audit. | 6 suites / 113 tests passed. | REVIEWED |

Manual semantic review total: 55/132 authenticated write handlers. Remaining 77 remain open. Marketplace commerce-policy and tax-profile endpoints currently have no frontend caller found; Admin UI integration remains due.


## Farm and ownership-transfer semantic review tranche — 2026-11-01 08:01 IST

- Reviewed 13 authenticated write handlers in the Farm/FarmAsset domain: transferFarm, addAsset, transferAsset, assignAssetCustodian, returnAssetCustody, leaseAsset, endAssetLease, mergeAssets, splitAsset, updateAsset, removeAsset, restoreAsset and addRecord.
- Checked owner/temporal relationship authorization, parent-farm active-state checks, destination-account status, date ordering, quantity constraints, transaction boundaries, evidence/movement/lineage persistence and actor-attributed audit/provenance.
- Found and corrected a provenance defect: FarmResourceLifecycleService previously recorded the source owner as the actor even when an administrator initiated the transfer. The actual actor now flows through the lifecycle and canonical ResourceRelationshipService; evidence, destination relationship, movement and audit record the actor separately from source/destination ownership. Transfer-request acceptance also passes the actual accepting actor.
- Added fail-closed service validation for invalid lease effective dates, invalid transfer-request effective/expiry dates and non-positive/non-finite split quantities.
- Focused Farm/relationship regression: 7 suites / 104 tests passed. Backend Nest production build exit 0. git diff --check clean.
- Cumulative manual semantic review at this tranche: 63/132 authenticated write handlers (47.7% of the handler inventory); 69 remain. Farm create/update/archive/restore base handlers and all remaining controller groups are not included in this tranche. This is not a Gate 1 or module completion percentage.

| Controller group | Write handlers reviewed | Service-policy findings | Regression evidence | Review state |
|---|---:|---|---|---|
| Users lifecycle | 5 | Create always defaults to FARMER; generic UPDATE cannot assign roles unless actor is an active Super Admin; changes to Super Admin accounts require active Super Admin; canonical God account requires exact canonical actor across update/restore/history restore/soft delete; PENDING_DELETE/DELETED cannot be set through normal update; bulk deletion is reversible soft delete and invalidates refresh tokens. | 2 suites / 37 tests passed. | REVIEWED |

Cumulative manual semantic review after the Users tranche: 68/132 authenticated write handlers (51.5%); 64 remain open.


## Crop module semantic review tranche — 2026-11-01 08:12 IST

- Reviewed the four authenticated Crop write handlers: create, update, archive and restore. The review covered parent Farm state, current temporal ownership, authorization-before-protected-payload/Registry access, lifecycle transition policy, archive/restore relationship history and transactional audit.
- Found and closed a cross-parent mutation gap: UpdateCropDto inherited farmId from CreateCropDto, and CropsService.update spread the DTO into Prisma update data. Ordinary Crop update could therefore attempt to re-parent a Crop without a transfer workflow. UpdateCropDto now omits farmId and the service rejects a supplied farmId after authorization.
- Completed the Crop Registry field contract for variety, sowingDate, harvestDate, area, unit and notes, in addition to existing name/season/status. Crop create/update now normalize and validate writable fields through the central Registry. Harvest cannot precede sowing.
- Crop + Registry focused regression: 3 suites / 83 tests passed. User lifecycle regression: 1 suite / 20 tests passed. Backend Nest production build exit 0. git diff --check clean.
- Cumulative manual semantic review: 72/132 authenticated write handlers (54.5% of the handler inventory); 60 remain. This is not a Gate 1 or whole-module completion percentage. Real-role Crop/Farm acceptance remains due.


## Livestock and operational-record semantic review tranche — 2026-11-01 08:23 IST

- Reviewed five authenticated write handlers: Livestock create/update/archive/restore and LivestockRecord create. Checked Farm parent state, current temporal livestock owner, authorization before record payload access, append-only record creation, transaction/audit/notification coupling and ownership-preserving archive/restore.
- Closed parent-boundary ambiguity: UpdateLivestockDto no longer exposes farmId and the service rejects attempted re-parenting through ordinary update.
- Acquisition timestamps, LivestockRecordType, recordedAt and nextDueAt now have central Registry definitions. Persisted record type uses the Registry-normalized value; timestamps are Registry-validated Date values; follow-up due dates cannot precede the recorded event. Record descriptions are required/non-empty and quantities respect the DTO's positive minimum. Livestock create defaults for count/status are validated through the Registry.
- Archived-livestock listing now queries only records belonging to the caller's farm or historical ownership candidates before resolving the latest owner, rather than loading every user's archived livestock and filtering afterward.
- Focused Livestock + Registry regression: 4 suites / 80 tests passed. Backend Nest production build exit 0. git diff --check clean.
- Cumulative manual semantic review: 77/132 authenticated write handlers (58.3% of the handler inventory); 55 remain. This is not a Gate 1 or whole-module completion percentage. Real-role Farm/Livestock acceptance remains due.

## Farm root lifecycle + Finance/Inventory Registry semantic review tranche — 2026-11-01 17:53 IST

- Completed the remaining four Farm root write handlers: create, update, archive and restore. Create authorizes before Registry validation and writes Entity/Farm/owner relationship/audit atomically; update authorizes against minimal context before Registry validation and uses an active-state conditional update plus transactional audit; archive uses an active-state claim, terminates temporal relationships and audits in one transaction; restore resolves the last owner, authorizes, atomically claims the archived state, recreates the owner relationship and audits.
- Reviewed all three Finance write handlers: create, update and archive. Farm/resource authorization precedes field validation; financial type, category, amount, currency, reference, notes and event timestamp are centrally validated; writes and actor audit share a transaction.
- Reviewed all four Inventory write handlers: item create/update/archive and stock transaction. Stock movement uses conditional balance updates, append-only movement records, actor audit and low-stock notification within the transaction. Marketplace sale decrement remains an Inventory-owned domain operation invoked with the caller's transaction.
- Closed central Registry coverage gaps: added an append-only inventoryTransaction resource with typed movement fields/capabilities; added FinancialRecord type enum and occurredAt datetime definitions; all transaction writes now validate through the Registry, including opening stock and Marketplace sale movements.
- Corrected a stock-adjustment edge case: zero quantity is now permitted only for ADJUSTMENT so an item can be reconciled to zero before archive; STOCK_IN and STOCK_OUT remain strictly positive. Registry and DTO constraints now agree.
- Focused regression: 7 suites / 99 tests passed, including new Finance/Inventory Registry contract assertions and zero-adjustment cases. Backend production build is running; final exit marker must be checked before marking the build passed.
- Cumulative authenticated write-handler semantic review: 88/132 (66.7%); 44 remain. This is an authorization-review metric, not a whole-module completion percentage.
- No database writes, migration operations, permission-grant changes, commit or push performed.

## Full backend regression verification — 2026-11-01 18:00 IST

- Fresh full backend Jest regression after Farm root, Finance, Inventory and Registry changes: 80 suites / 799 tests passed (exit 0).
- The stale Livestock follow-up fixture now supplies a recordedAt earlier than nextDueAt; the production invariant remains enforced.
- Fresh backend production build is running for the final changed tree; its exit marker is pending and must be checked before release claims.

## Final changed-tree backend verification — 2026-11-01 18:01 IST

- Full backend Jest regression: 80 suites / 799 tests passed, exit 0.
- Backend Nest production build on the final changed tree: exit 0.
- git diff --check passed at the previous checkpoint; rerun after the final documentation edits.
- Admin real-role acceptance, authorized Reports EXPORT Registry reconciliation, remaining 44 authenticated write-handler reviews and frontend end-to-end acceptance remain open.

## Auth / Intake / Notifications / Credential Registry tranche — 2026-11-01 18:05 IST

- Reviewed authenticated Auth logout: refresh-token hash invalidation and lastSeenAt update are atomic with actor-attributed LOGOUT audit.
- Reviewed Intake translate/create: translation is model inference only and does not persist; create authorizes farm-record creation before sending content to the extractor, enforces reviewed/confirmed English meaning for non-English input, preserves original-language and English provenance, and commits Crop + FarmRecord through owning services in one transaction.
- Reviewed Notifications markRead and markAllRead: both scope mutations to the authenticated user and active retention window; markRead is idempotent and does not disclose another user's notification.
- Reviewed Registry credential-artifact settings PATCH: Super Admin boundary is enforced; canonical root credential artifacts are intentionally immutable. The service now rejects attempts to enable pattern files or disable canonical password files rather than silently accepting an ineffective change.
- Focused regression: 5 suites / 31 tests passed, including new logout audit and immutable credential settings coverage.
- Cumulative authenticated write-handler semantic review: 94/132 (71.2%); 38 remain. This remains a handler-review metric, not module completion.
- Fresh full backend regression and production build after this tranche remain due.

## Marketplace buyer/seller profile, consent, messaging and listing-Q&A tranche — 2026-11-01 18:18 IST

- Reviewed 10 authenticated write handlers: buyer profile save/revoke consent; seller profile visibility policy/profile update; favorites add/remove; listing questions create/answer; Marketplace messages send/read.
- Closed a central Registry gap by adding generic typed array validation (item type, enum allowlist, item length, min/max item count) and a MarketplaceBuyerProfile resource with owner-only capabilities and field definitions for persona, purpose, optional business/region/scale, crop interests, module targets and explicit consent.
- Buyer profile saves now validate every supported field through Registry and commit profile upsert plus audit in one serializable transaction. Unsupported cross-module targets are rejected rather than silently filtered.
- Consent revocation now commits the revocation, clears module targets and writes actor-attributed audit in one serializable transaction. It remains callable even if Marketplace features are disabled.
- Seller visibility-policy changes now validate an 8–500 character reason and commit system-setting update plus audit in one serializable transaction.
- Focused Marketplace + Registry regression: 5 suites / 36 tests passed.
- Cumulative authenticated write-handler semantic review: 104/132 (78.8%); 28 remain. This is not whole-module completion.
- Fresh full backend regression/build after this tranche remain due; no commit or push.

## Marketplace trust, settlement and governance tranche — 2026-11-01 18:31 IST

- Reviewed seven authenticated Marketplace write handlers: create trust case, resolve trust case, revoke restriction, create payout hold, release payout hold, run reconciliation and update feature flag.
- Closed Admin/Super Admin/God parity gaps: SYSTEM_GOD authority tier is now passed from JWT request context through controller to trust, restriction, payout-hold and reconciliation services. Read-side governance lists also accept God authority.
- Trust-case decisions, restriction revocations and payout-hold releases now use conditional state claims inside serializable transactions, preventing duplicate concurrent decisions/releases.
- Payout-hold capacity is recalculated from active holds inside the serializable transaction, preventing concurrent holds from exceeding the seller-net ceiling. Payout hold/release remain governance-ledger records only; no money movement is enabled.
- Governance reasons are bounded to 8–500 characters. Feature toggles, trust decisions and restriction changes remain actor-audited.
- Marketplace reconciliation now keyset-paginates ledger entries, payments and refunds in pages of 1,000; it no longer silently truncates at 10,000 / 5,000 / 5,000 records. A regression covers 1,001 ledger entries.
- Focused Marketplace service, settlement, buyer profile and seller governance tests passed. Fresh full backend regression: 83 suites / 814 tests passed, exit 0. Fresh backend Nest production build exit 0.
- Cumulative authenticated write-handler semantic review: 111/132 (84.1%); 21 remain. Remaining write groups: RFQ (4), reviews (3), quote/order/payment/delivery lifecycle (14). This is a handler-review metric, not whole-module completion.
- No commit or push. Existing branch/worktree preserved.


## Marketplace reviews, RFQ and sandbox-payment semantic review tranche — 2026-11-15 02:48 IST

- Completed semantic review of the three Marketplace review write handlers: createReview, moderateReview and respondToReview. Review creation is limited to completed orders and actual buyer/seller participants; new reviews remain PENDING; responses are limited to the published review recipient; moderation remains role/Registry-gated and actor-audited.
- Closed a concurrent moderation race: moderation now claims the observed review status with conditional updateMany before writing the audit. A competing decision fails closed and produces no audit event. Added a regression for the losing claim.
- Completed semantic review of the four RFQ write handlers: createRFQ, respondToRFQ, decideRFQResponse and cancelRFQ. Confirmed authorization-before-protected-data access, Registry validation, buyer/seller boundaries, future expiry checks, serializable transaction boundaries, atomic response/RFQ state claims, reasoned audit, and no automatic order/payment creation on award.
- Hardened both public sandbox payment and refund webhooks against concurrent distinct events racing from the same prior state. Each event conditionally claims the observed payment/refund status before recording the event, ledger entries or audit. A losing claim fails closed; no ledger or audit is written. The chargeback webhook already used an atomic OPEN-state claim.
- Focused Marketplace regression: 6 suites / 139 tests passed, including service, RFQ, Store/shopping, settlement, social-features and sandbox-payment suites. Final backend Nest build exit 0; git diff --check clean after the final code changes.
- Cumulative authenticated write-handler semantic review after the follow-on Marketplace lifecycle tranche: 132/132 (100%); no authenticated write handlers remain open. All seven public write routes were also individually accounted for in the public-route review. This is a handler-review metric, not a whole-module completion percentage or release gate.
- No migration, live database mutation, permission-grant change, commit or push performed.


## Marketplace quote/order/payment/delivery semantic review closure — 2026-11-15 02:55 IST

- Completed the remaining 14 authenticated write-handler reviews: quoteOrder, createOrder, acceptOrder, rejectOrder, cancelOrder, completeOrder, updateDelivery, confirmDelivery, counterOffer, confirmOrderPrice, createSandboxPaymentIntent, createSandboxRefundRequest, createSandboxChargeback and submitSandboxChargebackEvidence.
- Confirmed buyer/seller actor boundaries, authorization before protected reads, Registry validation, feature gates, order and delivery transition allowlists, conditional state claims, rental overlap locking, transactional audit/notification coupling, idempotency and captured-amount ceilings across refund/chargeback requests.
- Confirmed sandbox payment/refund/chargeback settlement is simulation-only, signed webhook events are HMAC-verified and replay-bound to payload hashes, ledger reversals are balanced, payout holds are governance records, and no real funds are moved.
- Marketplace focused regression after all changes: 6 suites / 139 tests passed. Final backend Nest build exit 0; git diff --check clean.
- Authenticated write-handler review is now 132/132; all seven public write routes were separately accounted for. Gate 1 Admin UI Playwright passed 4/4; live role acceptance passed 6/6; full backend regression passed 84 suites / 860 tests; backend build exit 0; git diff --check clean. C→B→A recovery/promotion remains due.
