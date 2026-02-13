/**
 * 字符串工具函数
 */

/**
 * 将字符串转换为 camelCase
 */
export function camelCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''))
    .replace(/^(.)/, c => c.toLowerCase());
}

/**
 * 将字符串转换为 PascalCase
 */
export function pascalCase(str: string): string {
  return str
    .replace(/[-_\s]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''))
    .replace(/^(.)/, c => c.toUpperCase());
}

/**
 * 将字符串转换为 snake_case
 */
export function snakeCase(str: string): string {
  return str
    .replace(/([A-Z])/g, '_$1')
    .replace(/[-\s]+/g, '_')
    .replace(/^_/, '')
    .toLowerCase();
}

/**
 * 将字符串转换为 kebab-case
 */
export function kebabCase(str: string): string {
  return str
    .replace(/([A-Z])/g, '-$1')
    .replace(/[_\s]+/g, '-')
    .replace(/^-/, '')
    .toLowerCase();
}

/**
 * 将字符串转换为 CONSTANT_CASE
 */
export function constantCase(str: string): string {
  return snakeCase(str).toUpperCase();
}

/**
 * 首字母大写
 */
export function capitalize(str: string): string {
  if (str.length === 0) return str;
  return str[0].toUpperCase() + str.slice(1);
}

/**
 * 首字母小写
 */
export function uncapitalize(str: string): string {
  if (str.length === 0) return str;
  return str[0].toLowerCase() + str.slice(1);
}

/**
 * 截断字符串
 */
export function truncate(
  str: string,
  maxLength: number,
  suffix: string = '...',
): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - suffix.length) + suffix;
}

/**
 * 移除字符串两端的空白和指定字符
 */
export function trim(str: string, chars?: string): string {
  if (!chars) return str.trim();
  const regex = new RegExp(`^[${chars}]+|[${chars}]+$`, 'g');
  return str.replace(regex, '');
}

/**
 * 检查字符串是否为空或仅包含空白
 */
export function isBlank(str: string | null | undefined): boolean {
  return str === null || str === undefined || str.trim() === '';
}

/**
 * 检查字符串是否非空且包含非空白字符
 */
export function isNotBlank(str: string | null | undefined): str is string {
  return !isBlank(str);
}

/**
 * 生成随机字符串
 */
export function randomString(
  length: number,
  charset: string = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
): string {
  let result = '';
  const charsetLength = charset.length;

  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charsetLength));
  }

  return result;
}

/**
 * 生成 slug（URL 友好的字符串）
 */
export function slugify(str: string): string {
  return str
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * 复数化（简化英文版）
 */
export function pluralize(word: string, count: number): string {
  if (count === 1) return word;

  // 简单规则
  if (word.endsWith('y')) {
    return word.slice(0, -1) + 'ies';
  }
  if (
    word.endsWith('s') ||
    word.endsWith('x') ||
    word.endsWith('ch') ||
    word.endsWith('sh')
  ) {
    return word + 'es';
  }
  return word + 's';
}

/**
 * 模板字符串替换
 *
 * @example
 * ```typescript
 * template('Hello, {name}!', { name: 'World' })
 * // => 'Hello, World!'
 * ```
 */
export function template(
  str: string,
  variables: Record<string, string | number>,
): string {
  return str.replace(/\{(\w+)\}/g, (match, key) => {
    return key in variables ? String(variables[key]) : match;
  });
}
