import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { MODULE_LIFECYCLE_FIELD_DEFINITIONS } from '../fields/module-lifecycle-field-definitions';
import { moduleLifecycleResource } from './module-lifecycle.resource';
import { userResource } from './user.resource';

describe('Platform governance Registry contracts', () => {
  it('declares versioned, reason-required lifecycle metadata in the central field registry', () => {
    expect(MODULE_LIFECYCLE_FIELD_DEFINITIONS.map((field) => field.name)).toEqual([
      'moduleLifecycleModuleId',
      'moduleLifecycleState',
      'moduleLifecycleReason',
      'moduleLifecycleVersion',
      'moduleLifecycleChangedAt',
    ]);
    expect(MODULE_LIFECYCLE_FIELD_DEFINITIONS.find((field) => field.name === 'moduleLifecycleReason')?.validation)
      .toMatchObject({ required: true, minLength: 8, maxLength: 500 });
    expect(MODULE_LIFECYCLE_FIELD_DEFINITIONS.find((field) => field.name === 'moduleLifecycleState')?.validation?.enumValues)
      .toEqual(['ACTIVE', 'DISABLED', 'DEPRECATED']);
  });

  it('declares lifecycle read/update as platform-global capabilities', () => {
    expect(moduleLifecycleResource).toMatchObject({
      name: 'moduleLifecycle',
      module: 'platform',
      capabilities: [
        { action: AuthorizationAction.READ, scopes: [AuthorizationScope.GLOBAL] },
        { action: AuthorizationAction.UPDATE, scopes: [AuthorizationScope.GLOBAL] },
      ],
    });
  });

  it('declares OWN user READ for the authenticated profile route', () => {
    expect(userResource.capabilities).toContainEqual({
      action: AuthorizationAction.READ,
      scopes: [AuthorizationScope.GLOBAL, AuthorizationScope.OWN],
    });
    expect(userResource.scopes).toContain(AuthorizationScope.OWN);
  });
});
