import { FieldValidationService } from './field-validation.service';
import { CROP_FIELD_DEFINITIONS } from './definitions/fields/crop-field-definitions';
import { GENERIC_RESOURCE_NAME_FIELD_DEFINITION } from './definitions/fields/generic-resource-field-definitions';
import { cropResource } from './definitions/resources/crop.resource';

describe('FieldValidationService', () => {
  let validator: FieldValidationService;

  beforeEach(() => {
    validator = new FieldValidationService();
  });

  it('accepts a valid required string', () => {
    const result = validator.validate(
      {
        name: 'name',
        type: 'string',
        validation: {
          required: true,
          minLength: 1,
          maxLength: 200,
        },
      },
      'My Farm',
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a missing required value', () => {
    const result = validator.validate(
      {
        name: 'name',
        type: 'string',
        validation: {
          required: true,
        },
      },
      undefined,
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain('Field is required.');
  });

  it('rejects a string shorter than minLength', () => {
    const result = validator.validate(
      {
        name: 'name',
        type: 'string',
        validation: {
          minLength: 3,
        },
      },
      'AB',
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Field must be at least 3 characters long.',
    );
  });

  it('rejects a string longer than maxLength', () => {
    const result = validator.validate(
      {
        name: 'name',
        type: 'string',
        validation: {
          maxLength: 5,
        },
      },
      'TooLong',
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Field must be at most 5 characters long.',
    );
  });

  it('validates a string pattern', () => {
    const definition = {
      name: 'code',
      type: 'string' as const,
      validation: {
        pattern: '^[A-Z]+$',
      },
    };

    expect(
      validator.validate(definition, 'ABC').valid,
    ).toBe(true);

    expect(
      validator.validate(definition, 'abc').valid,
    ).toBe(false);
  });

  it('accepts a valid number', () => {
    const result = validator.validate(
      {
        name: 'area',
        type: 'number',
        validation: {
          min: 0,
          max: 1000,
        },
      },
      250,
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('rejects a number below minimum', () => {
    const result = validator.validate(
      {
        name: 'area',
        type: 'number',
        validation: {
          min: 0,
        },
      },
      -1,
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Field must be at least 0.',
    );
  });

  it('rejects a number above maximum', () => {
    const result = validator.validate(
      {
        name: 'area',
        type: 'number',
        validation: {
          max: 100,
        },
      },
      101,
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Field must be at most 100.',
    );
  });

  it('rejects the wrong value type', () => {
    const result = validator.validate(
      {
        name: 'name',
        type: 'string',
      },
      123,
    );

    expect(result.valid).toBe(false);
    expect(result.errors).toContain(
      'Field must be a string.',
    );
  });

  it('accepts an optional missing value', () => {
    const result = validator.validate(
      {
        name: 'description',
        type: 'string',
        validation: {
          required: false,
        },
      },
      undefined,
    );

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it('validates array item enums and maximum item counts centrally', () => {
    const definition = {
      name: 'moduleTargets',
      type: 'array' as const,
      validation: { maxItems: 2, itemType: 'enum' as const, itemEnumValues: ['farms', 'crops', 'finance'] },
    };
    expect(validator.validate(definition, ['farms', 'finance']).valid).toBe(true);
    expect(validator.validate(definition, ['farms', 'unknown']).valid).toBe(false);
    expect(validator.validate(definition, ['farms', 'crops', 'finance']).errors)
      .toContain('Array must contain no more than 2 item(s).');
  });

  it('validates array string item lengths and rejects non-arrays', () => {
    const definition = {
      name: 'cropInterests',
      type: 'array' as const,
      validation: { maxItems: 2, itemType: 'string' as const, itemMaxLength: 5 },
    };
    expect(validator.validate(definition, ['paddy', 'wheat']).valid).toBe(true);
    expect(validator.validate(definition, ['paddy', 'long-name']).valid).toBe(false);
    expect(validator.validate(definition, 'paddy').errors).toContain('Field must be an array.');
  });
});

describe('FieldValidationService normalization', () => {
  let validator: FieldValidationService;

  beforeEach(() => {
    validator = new FieldValidationService();
  });

  it('trims a string when trim normalization is enabled', () => {
    const definition = {
      name: 'name',
      type: 'string' as const,
      normalization: {
        trim: true,
      },
    };

    expect(
      validator.normalize(
        definition,
        '  Green Valley  ',
      ),
    ).toBe('Green Valley');
  });

  it('does not trim when normalization is not enabled', () => {
    const definition = {
      name: 'name',
      type: 'string' as const,
    };

    expect(
      validator.normalize(
        definition,
        '  Green Valley  ',
      ),
    ).toBe('  Green Valley  ');
  });

  it('validates the normalized value', () => {
    const definition = {
      name: 'name',
      type: 'string' as const,
      normalization: {
        trim: true,
      },
      validation: {
        required: true,
        minLength: 1,
      },
    };

    const result = validator.validate(
      definition,
      '   ',
    );

    expect(result.valid).toBe(false);
    expect(result.value).toBe('');
    expect(result.errors).toContain(
      'Field must be at least 1 characters long.',
    );
  });

  it('preserves null and undefined during normalization', () => {
    const definition = {
      name: 'name',
      type: 'string' as const,
      normalization: {
        trim: true,
      },
    };

    expect(
      validator.normalize(definition, undefined),
    ).toBeUndefined();

    expect(
      validator.normalize(definition, null),
    ).toBeNull();
  });
});

describe('Central crop field registry definitions', () => {
  const validator = new FieldValidationService();
  const fields = new Map([GENERIC_RESOURCE_NAME_FIELD_DEFINITION, ...CROP_FIELD_DEFINITIONS].map((field) => [field.name, field]));

  it('defines every field referenced by the Crop resource centrally', () => {
    const registeredNames = new Set(fields.keys());
    const resourceReferences = Object.values(cropResource.fields ?? {}).map(
      (reference) => reference.definition,
    );

    expect(resourceReferences.length).toBeGreaterThan(0);
    for (const reference of resourceReferences) {
      expect(registeredNames.has(reference)).toBe(true);
    }
  });

  it('trims crop names and rejects blank names', () => {
    const definition = fields.get('name')!;
    expect(validator.validate(definition, '  Paddy  ')).toMatchObject({
      valid: true,
      value: 'Paddy',
    });
    expect(validator.validate(definition, '   ').valid).toBe(false);
  });

  it('rejects negative crop area', () => {
    expect(validator.validate(fields.get('cropArea')!, -0.1).valid).toBe(false);
    expect(validator.validate(fields.get('cropArea')!, 1.5).valid).toBe(true);
  });

  it('restricts crop season and status to their registered enum values', () => {
    const season = fields.get('cropSeason')!;
    const status = fields.get('cropStatus')!;
    expect(validator.validate(season, season.validation!.enumValues![0]).valid).toBe(true);
    expect(validator.validate(season, '__not_a_season__').valid).toBe(false);
    expect(validator.validate(status, '__not_a_status__').valid).toBe(false);
  });

  it('rejects invalid crop dates', () => {
    expect(validator.validate(fields.get('cropSowingDate')!, 'not-a-date').valid).toBe(false);
    expect(validator.validate(fields.get('cropHarvestDate')!, new Date('2026-10-16')).valid).toBe(true);
  });
});
