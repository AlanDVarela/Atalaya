import { env } from './config/env';
import { createApp } from './app';
import { WorkerOcr } from './services/WorkerOcr';

createApp().listen(env.PORT, () => console.log(`[api] escuchando en :${env.PORT} (IA: ${env.IA_MODO}, modelo ${env.IA_MODELO})`));
// La cola de OCR corre en un proceso en segundo plano dentro de la API (nunca en las pruebas: createApp no lo inicia).
WorkerOcr.iniciar();
