import { FinancialRecordType, InventoryTransactionType } from '@prisma/client';
import { AuthorizationAction, AuthorizationScope } from '../../../authorization/authorization.types';
import { FINANCE_FIELD_DEFINITIONS } from '../fields/finance-field-definitions';
import { INVENTORY_FIELD_DEFINITIONS } from '../fields/inventory-field-definitions';
import { financialRecordResource } from './financial-record.resource';
import { inventoryTransactionResource } from './inventory-transaction.resource';

describe('Finance and Inventory Registry contracts', () => {
  it('defines Finance type and event timestamp centrally', () => {
    expect(financialRecordResource.fields).toMatchObject({
      type: { definition: 'financialRecordType' },
      occurredAt: { definition: 'financialRecordOccurredAt' },
    });
    expect(FINANCE_FIELD_DEFINITIONS.find(field => field.name === 'financialRecordType')).toMatchObject({
      type: 'enum',
      validation: { required: true, enumValues: Object.values(FinancialRecordType) },
      overrideMode: 'FIXED',
    });
    expect(FINANCE_FIELD_DEFINITIONS.find(field => field.name === 'financialRecordOccurredAt')).toMatchObject({
      type: 'datetime',
      validation: { required: false },
    });
  });

  it('defines append-only Inventory transaction fields and capabilities centrally', () => {
    expect(inventoryTransactionResource).toMatchObject({
      name: 'inventoryTransaction',
      module: 'inventory',
      model: 'InventoryTransaction',
      softDelete: false,
      capabilities: [
        { action: AuthorizationAction.READ, scopes: [AuthorizationScope.FARM, AuthorizationScope.GLOBAL] },
        { action: AuthorizationAction.CREATE, scopes: [AuthorizationScope.FARM, AuthorizationScope.GLOBAL] },
      ],
    });
    expect(inventoryTransactionResource.fields).toMatchObject({
      type: { definition: 'inventoryTransactionType' },
      quantity: { definition: 'inventoryTransactionQuantity' },
      unitCost: { definition: 'inventoryTransactionUnitCost' },
      reference: { definition: 'inventoryTransactionReference' },
      notes: { definition: 'inventoryTransactionNotes' },
    });
    expect(INVENTORY_FIELD_DEFINITIONS.find(field => field.name === 'inventoryTransactionType')?.validation?.enumValues)
      .toEqual(Object.values(InventoryTransactionType));
    expect(INVENTORY_FIELD_DEFINITIONS.find(field => field.name === 'inventoryTransactionQuantity')?.validation)
      .toMatchObject({ required: true, min: 0 });
    expect(INVENTORY_FIELD_DEFINITIONS.find(field => field.name === 'inventoryTransactionUnitCost')?.validation)
      .toMatchObject({ required: false, min: 0 });
  });
});
