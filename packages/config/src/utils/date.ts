/**
 * 日期工具函数
 */

/**
 * 获取当前 Unix 时间戳（秒）
 */
export function unixTimestamp(): number {
  return Math.floor(Date.now() / 1000);
}

/**
 * 获取当前 Unix 时间戳（毫秒）
 */
export function unixTimestampMs(): number {
  return Date.now();
}

/**
 * 将 Date 转换为 Unix 时间戳（秒）
 */
export function toUnixTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000);
}

/**
 * 将 Unix 时间戳转换为 Date
 */
export function fromUnixTimestamp(timestamp: number): Date {
  // 自动检测是秒还是毫秒
  const ts = timestamp > 1e12 ? timestamp : timestamp * 1000;
  return new Date(ts);
}

/**
 * 获取 ISO 8601 格式的当前时间
 */
export function nowISO(): string {
  return new Date().toISOString();
}

/**
 * 格式化日期为 ISO 8601 字符串
 */
export function toISO(date: Date): string {
  return date.toISOString();
}

/**
 * 解析 ISO 8601 字符串为 Date
 */
export function fromISO(isoString: string): Date {
  return new Date(isoString);
}

/**
 * 计算两个日期之间的差异
 */
export function dateDiff(
  date1: Date,
  date2: Date,
  unit: 'seconds' | 'minutes' | 'hours' | 'days' = 'seconds',
): number {
  const diffMs = Math.abs(date1.getTime() - date2.getTime());

  switch (unit) {
    case 'seconds':
      return Math.floor(diffMs / 1000);
    case 'minutes':
      return Math.floor(diffMs / (1000 * 60));
    case 'hours':
      return Math.floor(diffMs / (1000 * 60 * 60));
    case 'days':
      return Math.floor(diffMs / (1000 * 60 * 60 * 24));
  }
}

/**
 * 添加时间到日期
 */
export function addTime(
  date: Date,
  amount: number,
  unit: 'seconds' | 'minutes' | 'hours' | 'days',
): Date {
  const result = new Date(date);

  switch (unit) {
    case 'seconds':
      result.setSeconds(result.getSeconds() + amount);
      break;
    case 'minutes':
      result.setMinutes(result.getMinutes() + amount);
      break;
    case 'hours':
      result.setHours(result.getHours() + amount);
      break;
    case 'days':
      result.setDate(result.getDate() + amount);
      break;
  }

  return result;
}

/**
 * 获取日期的开始时间（00:00:00）
 */
export function startOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  return result;
}

/**
 * 获取日期的结束时间（23:59:59.999）
 */
export function endOfDay(date: Date): Date {
  const result = new Date(date);
  result.setHours(23, 59, 59, 999);
  return result;
}

/**
 * 检查日期是否在范围内
 */
export function isDateInRange(date: Date, start: Date, end: Date): boolean {
  return date >= start && date <= end;
}

/**
 * 检查日期是否过期
 */
export function isExpired(date: Date): boolean {
  return date < new Date();
}

/**
 * 相对时间格式化（简化版）
 */
export function formatRelative(date: Date): string {
  const now = new Date();
  const diffSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSeconds < 60) {
    return '刚刚';
  }

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes} 分钟前`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours} 小时前`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) {
    return `${diffDays} 天前`;
  }

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) {
    return `${diffMonths} 个月前`;
  }

  const diffYears = Math.floor(diffMonths / 12);
  return `${diffYears} 年前`;
}
