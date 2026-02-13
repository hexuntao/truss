import type { TenantScopedEntity } from '../utils/database.js';
import type { MenuId, TenantId } from '../utils/branded.js';

/**
 * 菜单类型
 */
export type MenuType = 'group' | 'menu' | 'link' | 'iframe';

/**
 * 菜单目标
 */
export type MenuTarget = '_self' | '_blank' | '_parent' | '_top';

/**
 * 菜单
 */
export interface Menu extends TenantScopedEntity {
  id: MenuId | string;
  tenant_id: TenantId | string;
  parent_id: string | null;
  key: string;
  name: string;
  path: string | null;
  icon: string | null;
  type: MenuType;
  target: MenuTarget;
  sort_order: number;
  permission_key: string | null;
  visible: boolean;
  disabled: boolean;
  badge: string | null;
  metadata: Record<string, unknown> | null;
}

/**
 * 菜单树节点
 */
export interface MenuTreeNode extends Menu {
  children: MenuTreeNode[];
}

/**
 * 菜单创建输入
 */
export interface CreateMenuInput {
  parent_id?: string;
  key: string;
  name: string;
  path?: string;
  icon?: string;
  type?: MenuType;
  target?: MenuTarget;
  sort_order?: number;
  permission_key?: string;
  visible?: boolean;
  disabled?: boolean;
  badge?: string;
  metadata?: Record<string, unknown>;
}

/**
 * 菜单更新输入
 */
export interface UpdateMenuInput {
  parent_id?: string | null;
  key?: string;
  name?: string;
  path?: string | null;
  icon?: string | null;
  type?: MenuType;
  target?: MenuTarget;
  sort_order?: number;
  permission_key?: string | null;
  visible?: boolean;
  disabled?: boolean;
  badge?: string | null;
  metadata?: Record<string, unknown> | null;
}

/**
 * 菜单排序输入
 */
export interface MenuSortInput {
  id: string;
  parent_id: string | null;
  sort_order: number;
}

/**
 * 构建菜单树
 */
export function buildMenuTree(menus: Menu[]): MenuTreeNode[] {
  const map = new Map<string | null, MenuTreeNode[]>();
  const roots: MenuTreeNode[] = [];

  // 初始化所有节点
  for (const menu of menus) {
    const node: MenuTreeNode = { ...menu, children: [] };
    const parentId = menu.parent_id;

    if (!map.has(parentId)) {
      map.set(parentId, []);
    }
    map.get(parentId)!.push(node);
  }

  // 构建树
  const buildChildren = (parentId: string | null): MenuTreeNode[] => {
    const children = map.get(parentId) || [];
    for (const child of children) {
      child.children = buildChildren(child.id);
    }
    return children.sort((a, b) => a.sort_order - b.sort_order);
  };

  return buildChildren(null);
}
