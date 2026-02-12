import type { Hono } from 'hono';
import type { CoreContextVariables } from '../context/types.js';
import type { RouteTags } from '../routing/tags.js';

/**
 * 模块定义
 */
export interface ModuleDefinition {
  /** 模块名称 */
  name: string;
  /** 模块描述 */
  description?: string;
  /** 模块路由 */
  routes?: Hono<{ Variables: CoreContextVariables }>;
  /** 模块服务 */
  services?: Record<string, unknown>;
  /** 模块权限点（用于 seed） */
  permissions?: ModulePermission[];
  /** 依赖的其他模块 */
  dependencies?: string[];
  /** 模块初始化钩子 */
  onInit?: () => Promise<void>;
  /** 模块销毁钩子 */
  onDestroy?: () => Promise<void>;
}

/**
 * 模块权限定义
 */
export interface ModulePermission {
  /** 权限点 key */
  key: string;
  /** 权限名称 */
  name: string;
  /** 权限描述 */
  description?: string;
  /** 所属菜单（可选） */
  menuKey?: string;
}

/**
 * 已注册模块
 */
export interface RegisteredModule extends ModuleDefinition {
  /** 注册时间 */
  registeredAt: Date;
  /** 是否已初始化 */
  initialized: boolean;
}
