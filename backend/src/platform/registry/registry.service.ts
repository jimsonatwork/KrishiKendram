import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

import {
  FieldDefinition,
  FieldReference,
} from './field-definition.interface';
import {
  FieldValidationResult,
  FieldValidationService,
} from './field-validation.service';
import { ModuleDefinition } from './module-definition.interface';
import { ResourceDefinition } from './resource-definition.interface';

@Injectable()
export class RegistryService implements OnModuleInit {
  private validationPolicy: Record<string, unknown> = {
    defaults: { emailDuplicate: 'BLOCK', mobileDuplicate: 'TRANSFER_REQUIRED', combinationDuplicate: 'BLOCK', fields: {} },
    modules: {},
    resources: {},
  };

  private readonly resources = new Map<string, ResourceDefinition>();

  private readonly modules = new Map<string, ModuleDefinition>();

  private readonly fields = new Map<string, FieldDefinition>();

  constructor(
    private readonly fieldValidation: FieldValidationService,
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.refreshValidationPolicy();
  }

  async refreshValidationPolicy(): Promise<void> {
    const setting = await this.prisma.systemSetting.findUnique({ where: { key: 'validation.policy' } });
    if (setting?.value && typeof setting.value === 'object' && !Array.isArray(setting.value)) {
      this.validationPolicy = setting.value as Record<string, unknown>;
    }
  }

  register(definition: ResourceDefinition): void {
    this.validateCapabilities(definition);
    this.resources.set(definition.name, definition);
  }

  private validateCapabilities(definition: ResourceDefinition): void {
    const capabilities = definition.capabilities ?? [];
    const seenActions = new Set<string>();

    for (const capability of capabilities) {
      if (!capability.action) {
        throw new Error(
          `Resource '${definition.name}' declares a capability without an action.`,
        );
      }

      if (
        !Array.isArray(capability.scopes) ||
        capability.scopes.length === 0
      ) {
        throw new Error(
          `Resource '${definition.name}' capability '${capability.action}' must declare at least one scope.`,
        );
      }

      if (seenActions.has(capability.action)) {
        throw new Error(
          `Resource '${definition.name}' declares duplicate capability '${capability.action}'.`,
        );
      }

      seenActions.add(capability.action);

      const scopes = new Set(capability.scopes);

      if (scopes.size !== capability.scopes.length) {
        throw new Error(
          `Resource '${definition.name}' capability '${capability.action}' declares duplicate scopes.`,
        );
      }
      for (const [scope, roles] of Object.entries(capability.roleGrants ?? {})) {
        if (!scopes.has(scope as (typeof capability.scopes)[number])) {
          throw new Error('Resource ' + definition.name + ' capability ' + capability.action + ' assigns roles to undeclared scope ' + scope + '.');
        }
        if (!Array.isArray(roles) || roles.length === 0) {
          throw new Error('Resource ' + definition.name + ' capability ' + capability.action + ' scope ' + scope + ' must declare at least one role when role grants are configured.');
        }
        if (new Set(roles).size !== roles.length) {
          throw new Error('Resource ' + definition.name + ' capability ' + capability.action + ' scope ' + scope + ' declares duplicate role grants.');
        }
      }
    }
  }

  get(name: string): ResourceDefinition | undefined {
    return this.resources.get(name);
  }

  getAll(): ResourceDefinition[] {
    return [...this.resources.values()];
  }

  has(name: string): boolean {
    return this.resources.has(name);
  }

  registerModule(definition: ModuleDefinition): void {
    if (this.modules.has(definition.id)) {
      throw new Error(
        `Module '${definition.id}' is already registered.`,
      );
    }

    for (const existing of this.modules.values()) {
      if (existing.name === definition.name) {
        throw new Error(
          `Module name '${definition.name}' is already registered by '${existing.id}'.`,
        );
      }
    }

    if (definition.parentId && !this.modules.has(definition.parentId)) {
      throw new Error(
        `Module '${definition.id}' references unregistered parent '${definition.parentId}'.`,
      );
    }

    if (definition.parentId === definition.id) {
      throw new Error(`Module '${definition.id}' cannot be its own parent.`);
    }

    if (definition.dependencies?.includes(definition.id)) {
      throw new Error(
        `Module '${definition.id}' cannot depend on itself.`,
      );
    }

    for (const dependency of definition.dependencies ?? []) {
      if (!this.modules.has(dependency)) {
        throw new Error(
          `Module '${definition.id}' depends on unregistered module '${dependency}'.`,
        );
      }
    }

    this.modules.set(
      definition.id,
      this.cloneModuleDefinition(definition),
    );

    if (this.hasModuleDependencyCycle()) {
      this.modules.delete(definition.id);

      throw new Error(
        `Module '${definition.id}' introduces a dependency cycle.`,
      );
    }
  }

  setModuleLifecycle(id: string, lifecycle: ModuleDefinition['lifecycle']): ModuleDefinition {
    const current = this.modules.get(id);
    if (!current) {
      throw new Error(`Module '${id}' is not registered.`);
    }

    const updated = { ...current, lifecycle, dependencies: current.dependencies ? [...current.dependencies] : undefined };
    this.modules.set(id, updated);
    return this.cloneModuleDefinition(updated);
  }

  getModule(id: string): ModuleDefinition | undefined {
    const definition = this.modules.get(id);

    return definition
      ? this.cloneModuleDefinition(definition)
      : undefined;
  }

  getAllModules(): ModuleDefinition[] {
    return [...this.modules.values()].map((definition) =>
      this.cloneModuleDefinition(definition),
    );
  }

  hasModule(id: string): boolean {
    return this.modules.has(id);
  }

  // START: Module definition isolation
  private cloneModuleDefinition(
    definition: ModuleDefinition,
  ): ModuleDefinition {
    return {
      ...definition,
      parentId: definition.parentId,
      dependencies: definition.dependencies
        ? [...definition.dependencies]
        : undefined,
    };
  }
  // END: Module definition isolation

  private hasModuleDependencyCycle(): boolean {
    const visiting = new Set<string>();
    const visited = new Set<string>();

    const visit = (moduleId: string): boolean => {
      if (visiting.has(moduleId)) {
        return true;
      }

      if (visited.has(moduleId)) {
        return false;
      }

      visiting.add(moduleId);

      const module = this.modules.get(moduleId);

      for (const dependency of module?.dependencies ?? []) {
        if (visit(dependency)) {
          return true;
        }
      }

      visiting.delete(moduleId);
      visited.add(moduleId);

      return false;
    };

    for (const moduleId of this.modules.keys()) {
      if (visit(moduleId)) {
        return true;
      }
    }

    return false;
  }

  registerField(definition: FieldDefinition): void {
    this.fields.set(definition.name, definition);
  }

  getField(name: string): FieldDefinition | undefined {
    return this.fields.get(name);
  }

  getAllFields(): FieldDefinition[] {
    return [...this.fields.values()];
  }

  validateField(
    fieldName: string,
    value: unknown,
  ): FieldValidationResult {
    const definition = this.getField(fieldName);

    if (!definition) {
      return {
        valid: false,
        value: undefined,
        errors: [
          `Field '${fieldName}' is not registered.`,
        ],
      };
    }

    return this.fieldValidation.validate(
      this.applyPolicyToField(definition.name, definition),
      value,
    );
  }

  validateResourceField(
    resourceName: string,
    fieldName: string,
    value: unknown,
  ): FieldValidationResult {
    const definition = this.resolveResourceField(
      resourceName,
      fieldName,
    );

    if (!definition) {
      return {
        valid: false,
        value: undefined,
        errors: [
          `Field '${fieldName}' is not registered for resource '${resourceName}'.`,
        ],
      };
    }

    return this.fieldValidation.validate(
      this.applyPolicyToField(fieldName, definition, resourceName),
      value,
    );
  }

  /**
   * Validates and normalizes a whole resource payload through the same field
   * registry. Full creates enforce every required registered field; partial
   * updates validate only supplied fields. Unknown properties fail closed.
   */
  validateResourceObject(
    resourceName: string,
    input: Record<string, unknown>,
    options: { partial?: boolean } = {},
  ): {
    valid: boolean;
    value: Record<string, unknown>;
    errors: Record<string, string[]>;
  } {
    const resource = this.get(resourceName);
    if (!resource) {
      return {
        valid: false,
        value: {},
        errors: { resource: ["Resource '" + resourceName + "' is not registered."] },
      };
    }

    const references = resource.fields ?? {};
    const errors: Record<string, string[]> = {};
    const value: Record<string, unknown> = {};

    for (const fieldName of Object.keys(input)) {
      if (!references[fieldName]) {
        errors[fieldName] = [
          "Field '" + fieldName + "' is not registered for resource '" + resourceName + "'.",
        ];
      }
    }

    for (const fieldName of Object.keys(references)) {
      const definition = this.resolveResourceField(resourceName, fieldName);
      if (!definition) {
        errors[fieldName] = [
          "Field '" + fieldName + "' references an unregistered Registry definition.",
        ];
        continue;
      }

      const fieldValue = input[fieldName];
      if (options.partial && fieldValue === undefined) continue;
      if (fieldValue === undefined && !definition.validation?.required) continue;

      const result = this.validateResourceField(
        resourceName,
        fieldName,
        fieldValue,
      );
      if (!result.valid) {
        errors[fieldName] = result.errors;
      } else if (fieldValue !== undefined) {
        value[fieldName] = result.value;
      }
    }

    return {
      valid: Object.keys(errors).length === 0,
      value,
      errors,
    };
  }

  private applyPolicyToField(
    fieldName: string,
    definition: FieldDefinition,
    resourceName?: string,
  ): FieldDefinition {
    const rules = definition.validation;
    if (!rules) return definition;

    const defaults = this.validationPolicy.defaults as { fields?: Record<string, unknown> } | undefined;
    const modules = this.validationPolicy.modules as Record<string, unknown> | undefined;
    const resources = this.validationPolicy.resources as Record<string, unknown> | undefined;
    const resource = resourceName ? this.get(resourceName) : undefined;
    const moduleKey = resource?.module;

    const pick = (
      source: unknown,
      canonicalFieldWins = false,
    ): FieldDefinition['validation'] => {
      if (!source || typeof source !== 'object' || Array.isArray(source)) return {};
      const fields = (source as { fields?: Record<string, unknown> }).fields;
      const read = (key: string | undefined): FieldDefinition['validation'] => {
        if (!key) return {};
        const value = fields?.[key];
        return value && typeof value === 'object' && !Array.isArray(value)
          ? value as FieldDefinition['validation']
          : {};
      };
      const canonical = read(definition.name);
      const resourceAlias = fieldName === definition.name ? {} : read(fieldName);
      return canonicalFieldWins
        ? { ...resourceAlias, ...canonical }
        : { ...canonical, ...resourceAlias };
    };

    // Global policy uses canonical Registry field IDs first (for example cropName);
    // module/resource aliases such as name may then narrow that policy.
    const defaultOverride = pick(defaults, true);
    const moduleOverride = moduleKey ? pick(modules?.[moduleKey]) : {};
    const resourceOverride = resourceName ? pick(resources?.[resourceName]) : {};
    const merged = {
      ...rules,
      ...(defaultOverride && typeof defaultOverride === 'object' ? defaultOverride as object : {}),
      ...moduleOverride,
      ...resourceOverride,
    };
    const allowed = new Set(definition.overridableValidation ?? []);
    const safe = Object.fromEntries(
      Object.entries(merged).filter(([key]) => key in rules || allowed.has(key as keyof FieldDefinition['validation'])),
    );
    return { ...definition, validation: safe };
  }

  resolveResourceField(
    resourceName: string,
    fieldName: string,
  ): FieldDefinition | undefined {
    const resource = this.get(resourceName);

    if (!resource) {
      return undefined;
    }

    const reference = resource.fields?.[fieldName];

    if (!reference) {
      return undefined;
    }

    return this.resolveField(reference);
  }

  resolveField(
    reference: FieldReference,
  ): FieldDefinition | undefined {
    const base = this.getField(reference.definition);

    if (!base) {
      return undefined;
    }

    if (!reference.override) {
      return base;
    }

    const mode = base.overrideMode ?? 'FIXED';

    if (mode === 'FIXED') {
      return undefined;
    }

    if (mode === 'EXTENDABLE') {
      if (
        reference.override.validation &&
        !this.areValidationOverridesPermitted(
          base,
          reference.override.validation,
        )
      ) {
        return undefined;
      }

      if (
        reference.override.validation &&
        !this.isValidationExtensionAllowed(
          base.validation,
          reference.override.validation,
        )
      ) {
        return undefined;
      }
    }

    return {
      ...base,
      ...reference.override,
      validation: {
        ...base.validation,
        ...reference.override.validation,
      },
    };
  }

  private areValidationOverridesPermitted(
    base: FieldDefinition,
    override: FieldDefinition['validation'],
  ): boolean {
    if (!override) {
      return true;
    }

    const allowed = new Set(
      base.overridableValidation ?? [],
    );

    return Object.keys(override).every((key) =>
      allowed.has(
        key as keyof FieldDefinition['validation'],
      ),
    );
  }

  private areEnumValuesCompatible(
    base: readonly string[],
    override: readonly string[],
  ): boolean {
    const allowed = new Set(base);

    return override.every(
      (value) => allowed.has(value),
    );
  }

  private isValidationExtensionAllowed(
    base: FieldDefinition['validation'],
    override: FieldDefinition['validation'],
  ): boolean {
    if (!base || !override) {
      return true;
    }

    if (
      override.required === false &&
      base.required === true
    ) {
      return false;
    }

    if (
      override.minLength !== undefined &&
      base.minLength !== undefined &&
      override.minLength < base.minLength
    ) {
      return false;
    }

    if (
      override.maxLength !== undefined &&
      base.maxLength !== undefined &&
      override.maxLength > base.maxLength
    ) {
      return false;
    }

    if (
      override.min !== undefined &&
      base.min !== undefined &&
      override.min < base.min
    ) {
      return false;
    }

    if (
      override.max !== undefined &&
      base.max !== undefined &&
      override.max > base.max
    ) {
      return false;
    }

    if (
      override.pattern !== undefined &&
      base.pattern !== undefined &&
      override.pattern !== base.pattern
    ) {
      return false;
    }

    if (
      override.integer !== undefined &&
      base.integer !== undefined &&
      override.integer !== base.integer
    ) {
      return false;
    }

    if (
      override.enumValues !== undefined &&
      base.enumValues !== undefined &&
      !this.areEnumValuesCompatible(
        base.enumValues,
        override.enumValues,
      )
    ) {
      return false;
    }

    return true;
  }
}