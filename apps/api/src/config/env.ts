import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET debe tener al menos 16 caracteres'),
  ACCESS_TTL_MIN: z.coerce.number().int().positive().default(15),
  REFRESH_TTL_DAYS: z.coerce.number().int().positive().default(7),
  LOGIN_MAX_FALLOS: z.coerce.number().int().positive().default(5),
  LOGIN_VENTANA_MIN: z.coerce.number().int().positive().default(15),
  LOGIN_BLOQUEO_MIN: z.coerce.number().int().positive().default(15),
  PASSWORD_MIN: z.coerce.number().int().min(12).default(12),
  ADMIN_EMAIL: z.string().email().optional().or(z.literal('').transform(() => undefined)),
  ADMIN_PASSWORD_INICIAL: z.string().optional(),
  /** Cierre de sesión por inactividad (minutos). Lo fija la política; la persona no lo cambia. [POR DEFINIR con Seguridad] */
  INACTIVIDAD_MINUTOS: z.coerce.number().int().min(1).default(15),
  /** Exige aceptar términos y aviso de privacidad (por versión) antes de usar la plataforma. */
  LEGAL_ACEPTACION_OBLIGATORIA: bool.default('true'),
  COOKIE_SECURE: bool.default('false'),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  AI_ENABLED: bool.default('true'),
  STORAGE_DRIVER: z.enum(['disk', 's3']).default('disk'),
  STORAGE_DIR: z.string().default('./storage'),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('us-east-1'),
  // Vacío en AWS. En local apunta a s3mock (http://s3:9090 dentro de Docker).
  S3_ENDPOINT: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  // ── Asistente de IA (iteración IA/OCR) ──
  // mock = respuestas fijas, sin ninguna llamada de red. real = Claude vía @anthropic-ai/sdk.
  IA_MODO: z.enum(['real', 'mock']).default('mock'),
  ANTHROPIC_API_KEY: z.string().optional().transform((v) => v || undefined),
  IA_MODELO: z.string().default('claude-haiku-5-5'),
  IA_TOPE_USD: z.coerce.number().positive().default(2),
  IA_MAX_TOKENS_RESPUESTA: z.coerce.number().int().positive().default(700),
  IA_MAX_MENSAJES_DIA_USUARIO: z.coerce.number().int().positive().default(30),
  IA_MAX_TOKENS_EXTRACCION: z.coerce.number().int().positive().default(3000),
  /** La entrevista devuelve el JSON de datos más una pregunta: necesita holgura para listas largas. */
  IA_MAX_TOKENS_ENTREVISTA: z.coerce.number().int().positive().default(4000),
  IA_MAX_TOKENS_DOCUMENTO: z.coerce.number().int().positive().default(80000),
  OCR_MAX_PAGINAS: z.coerce.number().int().positive().default(150),
  OCR_POLL_MS: z.coerce.number().int().positive().default(2000),
  LLM_PROVIDER: z.enum(['mock', 'anthropic']).default('mock'),
});

export const env = schema.parse(process.env);
