/**
 * @truss/core Swagger UI
 *
 * 提供 Swagger UI 页面
 */

import type { Context } from 'hono';

// ============================================================================
// Swagger UI HTML
// ============================================================================

/**
 * Swagger UI HTML 模板
 */
export const SWAGGER_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>API Documentation</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css">
  <style>
    body {
      margin: 0;
      padding: 0;
    }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '{{OPENAPI_URL}}',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: 'StandaloneLayout'
      });
    };
  </script>
</body>
</html>`;

/**
 * 创建 Swagger UI 中间件
 */
export function createSwaggerUiMiddleware(openapiUrl: string = '/openapi.json') {
  return async function swaggerUiMiddleware(c: Context, next: () => Promise<void>): Promise<void> {
    const html = SWAGGER_HTML.replace('{{OPENAPI_URL}}', openapiUrl);

    c.header('Content-Type', 'text/html');
    c.status(200);
    c.body(html);

    await next();
  };
}

/**
 * 嵌入式 Swagger UI 配置
 */
export interface SwaggerUiConfig {
  /** OpenAPI JSON URL */
  openapiUrl: string;
  /** 标题 */
  title?: string;
  /** 额外的 CSS */
  extraCss?: string;
  /** 额外的 JS */
  extraJs?: string;
}

/**
 * 生成自定义 Swagger UI HTML
 */
export function generateSwaggerHtml(config: SwaggerUiConfig): string {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${config.title || 'API Documentation'}</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css">
  <style>
    body { margin: 0; padding: 0; }
    ${config.extraCss || ''}
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: '${config.openapiUrl}',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: 'StandaloneLayout'
      });
    };
    ${config.extraJs || ''}
  </script>
</body>
</html>`;

  return html;
}
