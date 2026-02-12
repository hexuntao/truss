import { Hono } from 'hono';
import type { ResolvedCoreOptions } from '../config/types.js';
import type { CoreContextVariables } from '../context/types.js';

/**
 * Swagger UI HTML 模板
 */
function getSwaggerHtml(specUrl: string, title: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - API Docs</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css">
  <style>
    body { margin: 0; padding: 0; }
    .swagger-ui .topbar { display: none; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: "${specUrl}",
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout",
        persistAuthorization: true,
      });
    };
  </script>
</body>
</html>`;
}

/**
 * 创建 Swagger UI 路由
 */
export function createSwaggerRoutes(
  options: ResolvedCoreOptions,
): Hono<{ Variables: CoreContextVariables }> {
  const app = new Hono<{ Variables: CoreContextVariables }>();

  if (options.openapi.docsEnabled) {
    app.get('/docs', c => {
      const html = getSwaggerHtml('/openapi.json', options.openapi.title);
      return c.html(html);
    });

    // ReDoc 作为备选
    app.get('/redoc', c => {
      const html = `<!DOCTYPE html>
<html>
<head>
  <title>${options.openapi.title} - API Docs</title>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
  <style>body { margin: 0; padding: 0; }</style>
</head>
<body>
  <redoc spec-url='/openapi.json'></redoc>
  <script src="https://cdn.redoc.ly/redoc/latest/bundles/redoc.standalone.js"></script>
</body>
</html>`;
      return c.html(html);
    });
  }

  return app;
}
