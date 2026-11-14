import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { ResourceDefinition } from '../../resource-definition.interface';

/** Append-only inventory movement ledger; stock changes are owned by InventoryService. */
export const inventoryTransactionResource: ResourceDefinition = {
  name: 'inventoryTransaction',
  module: 'inventory',
  model: 'InventoryTransaction',
  ownerField: 'inventoryItem.farm.ownerId',
  fields: {
    type: { definition: 'inventoryTransactionType' },
    quantity: { definition: 'inventoryTransactionQuantity' },
    unitCost: { definition: 'inventoryTransactionUnitCost' },
    reference: { definition: 'inventoryTransactionReference' },
    notes: { definition: 'inventoryTransactionNotes' },
  },
  sortableFields: ['createdAt', 'quantity', 'type'],
  defaultSort: 'createdAt:desc',
  capabilities: [AuthorizationAction.READ, AuthorizationAction.CREATE].map(action => ({
    action,
    scopes: [AuthorizationScope.FARM, AuthorizationScope.GLOBAL],
  })),
  permissions: ['READ', 'CREATE'],
  scopes: ['FARM', 'GLOBAL'],
  features: ['append-only-ledger', 'audit-history'],
  softDelete: false,
};
