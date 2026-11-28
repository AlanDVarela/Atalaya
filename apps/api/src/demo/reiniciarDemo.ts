import { prisma } from '../config/prisma';
import { borrarDemo, sembrarDemo } from './sembrarDemo';

/** npm run demo:reiniciar  →  borra los procedimientos de la «Dependencia Demo» y vuelve a crear los de demostración. */
const borrados = await borrarDemo();
const creados = await sembrarDemo();
console.log(`[demo] ${borrados} procedimientos borrados, ${creados} creados (los PDF se leen en segundo plano al arrancar la API)`);
await prisma.$disconnect();
