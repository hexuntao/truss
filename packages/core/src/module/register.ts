import type { Hono } from 'hono';
import type { CoreContextVariables } from '../context/types.js';
import type { ModuleDefinition, RegisteredModule } from './types.js';

/**
 * 模块注册表
 */
const moduleRegistry = new Map<string, RegisteredModule>();

/**
 * 注册模块
 */
export function registerModule(definition: ModuleDefinition): void {
  if (moduleRegistry.has(definition.name)) {
    throw new Error(`Module "${definition.name}" is already registered`);
  }

  // 检查依赖
  if (definition.dependencies) {
    for (const dep of definition.dependencies) {
      if (!moduleRegistry.has(dep)) {
        throw new Error(
          `Module "${definition.name}" depends on "${dep}" which is not registered. ` +
            'Register dependencies first.',
        );
      }
    }
  }

  moduleRegistry.set(definition.name, {
    ...definition,
    registeredAt: new Date(),
    initialized: false,
  });
}

/**
 * 获取已注册的模块
 */
export function getModule(name: string): RegisteredModule | undefined {
  return moduleRegistry.get(name);
}

/**
 * 获取所有已注册的模块
 */
export function getAllModules(): RegisteredModule[] {
  return Array.from(moduleRegistry.values());
}

/**
 * 初始化所有模块
 */
export async function initializeModules(): Promise<void> {
  for (const [name, module] of moduleRegistry) {
    if (!module.initialized && module.onInit) {
      await module.onInit();
      module.initialized = true;
    }
  }
}

/**
 * 销毁所有模块
 */
export async function destroyModules(): Promise<void> {
  // 逆序销毁
  const modules = Array.from(moduleRegistry.values()).reverse();

  for (const module of modules) {
    if (module.initialized && module.onDestroy) {
      await module.onDestroy();
      module.initialized = false;
    }
  }
}

/**
 * 挂载所有模块路由到应用
 */
export function mountModuleRoutes(
  app: Hono<{ Variables: CoreContextVariables }>,
  basePath: string = '',
): void {
  for (const module of moduleRegistry.values()) {
    if (module.routes) {
      const modulePath = `${basePath}/${module.name}`;
      app.route(modulePath, module.routes);
    }
  }
}

/**
 * 收集所有模块权限
 */
export function collectModulePermissions(): Array<{
  module: string;
  key: string;
  name: string;
  description?: string;
}> {
  const permissions: Array<{
    module: string;
    key: string;
    name: string;
    description?: string;
  }> = [];

  for (const module of moduleRegistry.values()) {
    if (module.permissions) {
      for (const perm of module.permissions) {
        permissions.push({
          module: module.name,
          key: perm.key,
          name: perm.name,
          description: perm.description,
        });
      }
    }
  }

  return permissions;
}

/**
 * 清空模块注册表（用于测试）
 */
export function clearModuleRegistry(): void {
  moduleRegistry.clear();
}
