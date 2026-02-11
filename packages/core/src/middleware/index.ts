/**
 * @truss/core Middleware 导出
 */

export {
  batchLogAudit,
  createAuditMiddleware,
  logAudit,
  queryAuditLogs,
  shouldSkipAudit,
  skipAudit,
} from './audit';
// Guards
export {
  createAuthGuardMiddleware,
  createFullAuthGuardMiddleware,
  createOptionalAuthMiddleware,
  requireAuthAndTenantMiddleware,
  requireAuthMiddleware,
} from './authGuard';
export {
  assert,
  assertType,
  CoreError,
  coreFail,
  createErrorMiddleware,
  FailError,
  fail,
  TrussError,
  throwCoreError,
  throwFail,
  throwValidationFail,
  ValidationError,
  validationFail,
} from './error';
export {
  clearNonceCache,
  createInternalGuardMiddleware,
  generateInternalSignature,
  getInternalSecret,
  getNonceCacheSize,
  isInternalCall,
  // setInternalHeaders 已移至 security/hmacInternal.ts
} from './internalGuard';
export {
  checkPermission,
  checkPermissionWithCache,
  createPermissionGuardMiddleware,
  derivePermissionKey,
  getRbacVersion,
  hasRole,
  invalidateTenantPermissionCache,
  isPlatformAdmin,
  requirePermission,
} from './permissionGuard';
export {
  createRouteMeta,
  createRouteMetaMiddleware,
  getRouteMeta,
  hasRouteTag,
  isAuditSkip,
  isIgnoreAuth,
  isIgnoreTenant,
  isInternalOnly,
  ROUTE_TAG,
  TAG_COMBOS,
} from './routeMeta';
export {
  clearSessionCookie,
  createSessionMiddleware,
  getCookieStore,
  getJwt,
  getSession,
  getSupabaseClient,
  getUserId,
  isAuthenticated,
  requireAuth,
  setSessionCookie,
} from './session';
export {
  createTenantMiddleware,
  getOptionalTenant,
  getTenant,
  getTenantId,
  getUserTenantRoles,
  hasValidTenant,
  isTenantAdmin,
  requireTenant,
  setTenant,
  setTenantId,
  verifyTenantMembership,
} from './tenant';
// Core
export {
  createTraceIdMiddleware,
  generateTraceId,
  getOrCreateTraceId,
  getTraceId,
  TRACE_ID_KEY,
} from './traceId';
