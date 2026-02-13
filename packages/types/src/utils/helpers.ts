/**
 * 工具类型
 */

/**
 * 使交叉类型更易读
 *
 * @example
 * ```typescript
 * type Result = Prettify<{ a: string } & { b: number }>;
 * // 等同于 { a: string; b: number }
 * ```
 */
export type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};

/**
 * 深度 Partial
 */
export type DeepPartial<T> = T extends object
  ? {
      [P in keyof T]?: DeepPartial<T[P]>;
    }
  : T;

/**
 * 深度 Required
 */
export type DeepRequired<T> = T extends object
  ? {
      [P in keyof T]-?: DeepRequired<T[P]>;
    }
  : T;

/**
 * 深度 Readonly
 */
export type DeepReadonly<T> = T extends object
  ? {
      readonly [P in keyof T]: DeepReadonly<T[P]>;
    }
  : T;

/**
 * 使指定键可选
 */
export type PartialBy<T, K extends keyof T> = Prettify<
  Omit<T, K> & Partial<Pick<T, K>>
>;

/**
 * 使指定键必选
 */
export type RequiredBy<T, K extends keyof T> = Prettify<
  Omit<T, K> & Required<Pick<T, K>>
>;

/**
 * 使指定键可为 null
 */
export type Nullable<T> = T | null;

/**
 * 使所有键可为 null
 */
export type NullableProps<T> = {
  [P in keyof T]: T[P] | null;
};

/**
 * 排除 null 和 undefined
 */
export type NonNullableProps<T> = {
  [P in keyof T]: NonNullable<T[P]>;
};

/**
 * 提取对象的值类型
 */
export type ValueOf<T> = T[keyof T];

/**
 * 提取数组元素类型
 */
export type ArrayElement<T> = T extends readonly (infer E)[] ? E : never;

/**
 * 提取 Promise 解析类型
 */
export type Awaited<T> = T extends Promise<infer U> ? U : T;

/**
 * 函数类型
 */
export type AnyFunction = (...args: unknown[]) => unknown;

/**
 * 异步函数类型
 */
export type AsyncFunction<T = unknown> = (...args: unknown[]) => Promise<T>;

/**
 * 提取函数参数类型
 */
export type Parameters<T extends AnyFunction> = T extends (
  ...args: infer P
) => unknown
  ? P
  : never;

/**
 * 提取函数返回类型
 */
export type ReturnType<T extends AnyFunction> = T extends (
  ...args: unknown[]
) => infer R
  ? R
  : never;

/**
 * 可选的 Promise
 */
export type MaybePromise<T> = T | Promise<T>;

/**
 * 字符串字面量联合类型
 */
export type StringLiteral<T> = T extends string
  ? string extends T
    ? never
    : T
  : never;

/**
 * 排除特定键
 */
export type OmitStrict<T, K extends keyof T> = Pick<T, Exclude<keyof T, K>>;

/**
 * 选择特定键
 */
export type PickStrict<T, K extends keyof T> = Pick<T, K>;

/**
 * 合并两个类型，后者覆盖前者
 */
export type Merge<T, U> = Prettify<Omit<T, keyof U> & U>;

/**
 * 对象键类型
 */
export type ObjectKeys<T> = keyof T;

/**
 * 对象值类型
 */
export type ObjectValues<T> = T[keyof T];

/**
 * 记录类型的键
 */
export type RecordKey = string | number | symbol;

/**
 * 构造函数类型
 */
export type Constructor<T = unknown> = new (...args: unknown[]) => T;

/**
 * 类实例类型
 */
export type InstanceOf<T extends Constructor> =
  T extends Constructor<infer I> ? I : never;

/**
 * 排除函数属性
 */
export type DataOnly<T> = {
  [K in keyof T as T[K] extends AnyFunction ? never : K]: T[K];
};

/**
 * 只保留函数属性
 */
export type MethodsOnly<T> = {
  [K in keyof T as T[K] extends AnyFunction ? K : never]: T[K];
};

/**
 * 使类型可索引
 */
export type Indexable<T> = T & { [key: string]: unknown };

/**
 * JSON 安全类型
 */
export type JsonPrimitive = string | number | boolean | null;
export type JsonArray = JsonValue[];
export type JsonObject = { [key: string]: JsonValue };
export type JsonValue = JsonPrimitive | JsonArray | JsonObject;

/**
 * 严格的 Record 类型
 */
export type StrictRecord<K extends RecordKey, V> = {
  [P in K]: V;
};

/**
 * 至少一个键
 */
export type AtLeastOne<T, Keys extends keyof T = keyof T> = Partial<T> &
  { [K in Keys]: Required<Pick<T, K>> }[Keys];

/**
 * 恰好一个键
 */
export type ExactlyOne<T, Keys extends keyof T = keyof T> = {
  [K in Keys]: Required<Pick<T, K>> & Partial<Record<Exclude<Keys, K>, never>>;
}[Keys];
