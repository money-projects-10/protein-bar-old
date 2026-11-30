import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response, type NextFunction } from 'express';
import { MUNCHI_CONFIG } from './src/config/proteinConfig.ts';
import { calculateProteinPlan } from './src/lib/proteinCalculator.ts';
import { getActiveDiscountCode } from './server/emailService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

const CANONICAL_ORIGIN = 'https://little-darkcyan-boar-13.hostingersite.com';

const RESOURCE_LINKS = [
  '</llms.txt>; rel="llms-txt"',
  '</index.md>; rel="alternate"; type="text/markdown"',
  '</sitemap.xml>; rel="sitemap"; type="application/xml"',
  '</.well-known/mcp/server-card.json>; rel="mcp-server-card"; type="application/json"',
].join(', ');

const FLAVOURS = [
  {
    name: 'Peanut Cocoa',
    ingredients: 'Peanuts, oats, dates, cocoa, pea protein, sea salt.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
  },
  {
    name: 'Berry Oat',
    ingredients: 'Oats, blueberries, raspberries, dates, pea protein, almonds.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
  },
  {
    name: 'Salted Caramel',
    ingredients: 'Dates, cashews, oats, pea protein, sea salt, vanilla.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
  },
  {
    name: 'Mint Chip',
    ingredients: 'Oats, dark chocolate, almonds, pea protein, peppermint oil.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
  },
  {
    name: 'Strawberry',
    ingredients: 'Oats, strawberries, dates, cashews, pea protein, lemon.',
    proteinGrams: 12,
    singlePriceUsd: 2.99,
  },
];

function resolvePublicFile(relPath: string): string | null {
  const distCandidate = path.join(__dirname, 'dist', relPath);
  const publicCandidate = path.join(__dirname, 'public', relPath);
  if (IS_PROD && fs.existsSync(distCandidate)) return distCandidate;
  if (fs.existsSync(publicCandidate)) return publicCandidate;
  if (fs.existsSync(distCandidate)) return distCandidate;
  return null;
}

function prefersMarkdown(acceptHeader: string | undefined): boolean {
  if (!acceptHeader) return false;
  const lower = acceptHeader.toLowerCase();
  if (!lower.includes('text/markdown')) return false;

  const parseQ = (mime: string): number => {
    const parts = lower.split(',');
    for (const part of parts) {
      const [typeRaw, ...params] = part.trim().split(';');
      if (typeRaw.trim() === mime) {
        const qParam = params.find((p) => p.trim().startsWith('q='));
        if (!qParam) return 1.0;
        const parsed = Number(qParam.trim().slice(2));
        return Number.isFinite(parsed) ? parsed : 1.0;
      }
    }
    return 0;
  };

  const mdQ = parseQ('text/markdown');
  const htmlQ = parseQ('text/html');
  return mdQ > 0 && mdQ >= htmlQ;
}

const MARKDOWN_PAGE_MAP: Record<string, string> = {
  '/': 'index.md',
  '/index.html': 'index.md',
  '/about': 'about/index.md',
  '/about/': 'about/index.md',
  '/contact': 'contact/index.md',
  '/contact/': 'contact/index.md',
  '/terms': 'terms/index.md',
  '/terms/': 'terms/index.md',
  '/privacy': 'privacy/index.md',
  '/privacy/': 'privacy/index.md',
};

const HTML_SUBPAGE_MAP: Record<string, string> = {
  '/about': 'about/index.html',
  '/about/': 'about/index.html',
  '/contact': 'contact/index.html',
  '/contact/': 'contact/index.html',
  '/terms': 'terms/index.html',
  '/terms/': 'terms/index.html',
  '/privacy': 'privacy/index.html',
  '/privacy/': 'privacy/index.html',
};

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  // Emit RFC 8288 Link and Vary: Accept headers on primary public pages
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (
      req.path === '/' ||
      req.path === '/index.html' ||
      HTML_SUBPAGE_MAP[req.path]
    ) {
      res.setHeader('Link', RESOURCE_LINKS);
      res.setHeader('Vary', 'Accept');
    }
    next();
  });

  // Explicit agent-discovery static endpoints (ensures dot-paths work even in Vite dev)
  app.get('/robots.txt', (_req: Request, res: Response) => {
    const file = resolvePublicFile('robots.txt');
    if (!file) return res.status(404).end();
    res.type('text/plain; charset=utf-8').sendFile(file);
  });

  app.get('/sitemap.xml', (_req: Request, res: Response) => {
    const file = resolvePublicFile('sitemap.xml');
    if (!file) return res.status(404).end();
    res.type('application/xml; charset=utf-8').sendFile(file);
  });

  app.get('/llms.txt', (_req: Request, res: Response) => {
    const file = resolvePublicFile('llms.txt');
    if (!file) return res.status(404).end();
    res.type('text/plain; charset=utf-8').sendFile(file);
  });

  app.get('/index.md', (_req: Request, res: Response) => {
    const file = resolvePublicFile('index.md');
    if (!file) return res.status(404).end();
    res.type('text/markdown; charset=utf-8').sendFile(file);
  });

  app.get('/.well-known/mcp/server-card.json', (_req: Request, res: Response) => {
    const file = resolvePublicFile(path.join('.well-known', 'mcp', 'server-card.json'));
    if (!file) return res.status(404).end();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.type('application/json; charset=utf-8').sendFile(file);
  });

  // Streamable HTTP MCP JSON-RPC 2.0 endpoint referenced by server-card.json
  app.get('/mcp', (_req: Request, res: Response) => {
    res.json({
      name: 'Munchi Foods Storefront MCP',
      version: '1.0.0',
      protocolVersion: '2025-11-25',
      serverCard: `${CANONICAL_ORIGIN}/.well-known/mcp/server-card.json`,
      llmsTxt: `${CANONICAL_ORIGIN}/llms.txt`,
    });
  });

  app.post('/mcp', (req: Request, res: Response) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || body.jsonrpc !== '2.0' || typeof body.method !== 'string') {
      return res.status(400).json({
        jsonrpc: '2.0',
        id: body?.id ?? null,
        error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' },
      });
    }

    const { id = null, method, params = {} } = body as {
      id?: string | number | null;
      method: string;
      params?: Record<string, unknown>;
    };

    if (method === 'initialize') {
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: '2025-11-25',
          serverInfo: { name: 'munchi-storefront', version: '1.0.0' },
          capabilities: { tools: { listChanged: false }, resources: { listChanged: false } },
        },
      });
    }

    if (method === 'notifications/initialized') {
      return res.status(204).end();
    }

    if (method === 'tools/list') {
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          tools: [
            {
              name: 'list_flavours',
              description: 'List all five Munchi cold-pressed plant protein bar flavours with ingredients, 12g protein nutrition info, and pricing.',
              inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            },
            {
              name: 'build_three_pack',
              description: 'Validate and price a custom Mix & Match 3-Pack ($7.48, saving $1.49 over single bars).',
              inputSchema: {
                type: 'object',
                properties: {
                  flavours: {
                    type: 'array',
                    items: { type: 'string' },
                    minItems: 3,
                    maxItems: 3,
                  },
                },
                required: ['flavours'],
              },
            },
            {
              name: 'get_company_info',
              description: 'Return Munchi Foods contact details, legal URLs, and official social links.',
              inputSchema: { type: 'object', properties: {}, additionalProperties: false },
            },
            {
              name: 'calculate_daily_protein',
              description: 'Calculate a daily protein target range, 12g Munchi bar share, and sample day.',
              inputSchema: {
                type: 'object',
                properties: {
                  units: { type: 'string', enum: ['lb', 'kg'] },
                  weight: { type: 'number' },
                  activity: { type: 'string', enum: ['sitting', 'lightly_active', 'active', 'very_active'] },
                  goal: { type: 'string', enum: ['stay_healthy', 'build_muscle', 'lean_out', 'endurance'] },
                  diet: { type: 'string', enum: ['omnivore', 'vegetarian', 'vegan'] },
                },
                required: ['weight'],
              },
            },
          ],
        },
      });
    }

    if (method === 'tools/call') {
      const toolName = String(params.name || '');
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Record<string, unknown>;

      if (toolName === 'list_flavours') {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  brand: 'Munchi',
                  currency: 'USD',
                  threePackPriceUsd: 7.48,
                  threePackSavingsUsd: 1.49,
                  flavours: FLAVOURS,
                }),
              },
            ],
          },
        });
      }

      if (toolName === 'build_three_pack') {
        const requested = Array.isArray(args.flavours) ? args.flavours.map((v) => String(v)) : [];
        if (requested.length !== 3) {
          return res.json({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'Provide exactly 3 flavour names.' }],
            },
          });
        }
        const matched = requested.map((q) =>
          FLAVOURS.find((f) => f.name.toLowerCase() === q.trim().toLowerCase())
        );
        if (matched.some((m) => !m)) {
          return res.json({
            jsonrpc: '2.0',
            id,
            result: {
              isError: true,
              content: [{ type: 'text', text: 'Unknown flavour provided.' }],
            },
          });
        }
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  pack: matched.map((m) => m!.name),
                  currency: 'USD',
                  priceUsd: 7.48,
                  savingsUsd: 1.49,
                  singleEquivalentUsd: 8.97,
                }),
              },
            ],
          },
        });
      }

      if (toolName === 'get_company_info') {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  name: 'Munchi Foods',
                  email: 'hello@munchibars.com',
                  telephone: '+1-555-019-2834',
                  pages: {
                    home: `${CANONICAL_ORIGIN}/`,
                    proteinCalculator: `${CANONICAL_ORIGIN}/#protein`,
                    about: `${CANONICAL_ORIGIN}/about`,
                    contact: `${CANONICAL_ORIGIN}/contact`,
                    terms: `${CANONICAL_ORIGIN}/terms`,
                    privacy: `${CANONICAL_ORIGIN}/privacy`,
                  },
                  sameAs: [
                    'https://instagram.com/munchibars',
                    'https://tiktok.com/@munchibars',
                    'https://twitter.com/munchibars',
                    'https://youtube.com/@munchibars',
                  ],
                }),
              },
            ],
          },
        });
      }

      if (toolName === 'calculate_daily_protein') {
        const plan = calculateProteinPlan({
          units: args.units === 'kg' ? 'kg' : 'lb',
          weight: Number(args.weight),
          activity: String(args.activity || 'active') as any,
          goal: String(args.goal || 'stay_healthy') as any,
          diet: String(args.diet || 'omnivore') as any,
        });
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify({
                  targetGrams: plan.targetGrams,
                  minGrams: plan.minGrams,
                  maxGrams: plan.maxGrams,
                  munchiBarPercent: plan.munchiBarPercent,
                  sampleDay: plan.sampleDay,
                  tips: plan.tips,
                  healthNote: MUNCHI_CONFIG.healthNote,
                }),
              },
            ],
          },
        });
      }

      return res.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool: ${toolName}` },
      });
    }

    if (method === 'resources/list') {
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            { uri: `${CANONICAL_ORIGIN}/llms.txt`, name: 'llms.txt', mimeType: 'text/plain' },
            { uri: `${CANONICAL_ORIGIN}/index.md`, name: 'Homepage Markdown', mimeType: 'text/markdown' },
          ],
        },
      });
    }

    if (method === 'resources/read') {
      const uri = String(params.uri || '');
      const rel = uri.endsWith('/llms.txt') ? 'llms.txt' : uri.endsWith('/index.md') ? 'index.md' : '';
      const file = rel ? resolvePublicFile(rel) : null;
      if (!file) {
        return res.json({
          jsonrpc: '2.0',
          id,
          error: { code: -32002, message: 'Resource not found' },
        });
      }
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: rel.endsWith('.md') ? 'text/markdown' : 'text/plain',
              text: fs.readFileSync(file, 'utf-8'),
            },
          ],
        },
      });
    }

    return res.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  });

  // =========================================================
  // PROTEIN CALCULATOR LEAD CAPTURE & LEADS PLACEHOLDER ROUTES
  // =========================================================
  app.post('/api/protein-leads', (_req: Request, res: Response) => {
    return res.status(200).json({
      ok: true,
      placeholder: true,
      emailSent: false,
      discountCode: getActiveDiscountCode(),
      fromEmail: MUNCHI_CONFIG.fromEmail,
      message: `Placeholder only — email capture is not wired yet (${MUNCHI_CONFIG.discountCode} · ${MUNCHI_CONFIG.fromEmail}).`,
    });
  });

  app.get('/api/leads/auth-status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ placeholder: true, configuredViaEnv: false, needsInitialSetup: false });
  });

  app.get('/api/leads', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({
      ok: true,
      placeholder: true,
      leads: [],
      total: 0,
    });
  });

  // Content negotiation: Serve Markdown when agent sends Accept: text/markdown
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const mdRel = MARKDOWN_PAGE_MAP[req.path];
    if (mdRel && prefersMarkdown(req.headers.accept)) {
      const file = resolvePublicFile(mdRel);
      if (file) {
        return res.type('text/markdown; charset=utf-8').sendFile(file);
      }
    }
    return next();
  });

  // Serve dedicated About, Contact, Terms, Privacy HTML pages cleanly
  for (const [routePath, relHtml] of Object.entries(HTML_SUBPAGE_MAP)) {
    app.get(routePath, (_req: Request, res: Response, next: NextFunction) => {
      const file = resolvePublicFile(relHtml);
      if (!file) return next();
      return res.type('text/html; charset=utf-8').sendFile(file);
    });
  }

  // Keep everything on the same single website: redirect legacy sub-paths back to /#protein
  app.get(['/protein-calculator', '/protein-calculator/', '/leads', '/leads/'], (_req: Request, res: Response) => {
    return res.redirect(302, '/#protein');
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'mpa',
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir, { extensions: ['html'] }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Munchi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
