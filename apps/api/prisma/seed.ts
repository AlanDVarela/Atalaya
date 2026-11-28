import { PrismaClient, type Rol } from '@prisma/client';
import { hash } from '@node-rs/argon2';
import { sembrarPreguntas } from './seedPreguntas';

const prisma = new PrismaClient();
const PASSWORD_MIN = 12;
const DEMO_PASSWORD = 'Licita2026!Dev';
const hashPassword = (p: string) => hash(p, { memoryCost: 19456, timeCost: 2, parallelism: 1 });

const bool = (v: string | undefined) => v === 'true';

// Usuarios de demostración (uno por rol, sin ADMIN: el ADMIN sale de ADMIN_EMAIL). Solo con SEED_DEMO=true.
const DEMO: { nombre: string; email: string; rol: Rol }[] = [
  { nombre: 'Rosa Requirente', email: 'requirente@demo.local', rol: 'REQUIRENTE' },
  { nombre: 'Tomás Técnico', email: 'tecnico@demo.local', rol: 'TECNICO' },
  { nombre: 'Julia Jurídico', email: 'juridico@demo.local', rol: 'JURIDICO' },
  { nombre: 'Aurelio Autoridad', email: 'autoridad@demo.local', rol: 'AUTORIDAD' },
  { nombre: 'Carmen Control', email: 'control@demo.local', rol: 'CONTROL_INTERNO' },
];

async function dependencia(nombre: string, municipio?: string) {
  return (
    (await prisma.dependencia.findFirst({ where: { nombre } })) ??
    (await prisma.dependencia.create({ data: { nombre, municipio } }))
  );
}

/** Crea el primer ADMIN solo si no existe ninguno. La contraseña inicial obliga a cambiarla al entrar. */
async function primerAdmin() {
  if ((await prisma.usuario.count({ where: { rol: 'ADMIN' } })) > 0) return console.log('[seed] ya existe un ADMIN: no se crea otro');
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD_INICIAL;
  if (!email || !password) return console.warn('[seed] AVISO: no hay ADMIN y faltan ADMIN_EMAIL / ADMIN_PASSWORD_INICIAL; nadie podrá administrar usuarios');
  if (password.length < PASSWORD_MIN) throw new Error(`ADMIN_PASSWORD_INICIAL debe tener al menos ${PASSWORD_MIN} caracteres`);
  if (await prisma.usuario.findUnique({ where: { email } })) throw new Error(`ADMIN_EMAIL (${email}) ya pertenece a un usuario que no es ADMIN`);
  const dep = await dependencia('Administración del sistema');
  await prisma.usuario.create({
    data: { email, nombre: 'Administrador', rol: 'ADMIN', dependenciaId: dep.id, passwordHash: await hashPassword(password), debeCambiarPassword: true },
  });
  console.log(`[seed] ADMIN inicial creado (${email}); deberá cambiar su contraseña al entrar`);
}

async function demo() {
  let password = process.env.SEED_PASSWORD ?? DEMO_PASSWORD;
  if (password.length < PASSWORD_MIN) {
    // Son cuentas de demostración, solo para desarrollo: se avisa y se usa la clave por defecto en vez de impedir que arranque.
    console.warn(`[seed] AVISO: SEED_PASSWORD tiene menos de ${PASSWORD_MIN} caracteres; los usuarios demo nuevos usarán "${DEMO_PASSWORD}"`);
    password = DEMO_PASSWORD;
  }
  const dep = await dependencia('Dependencia Demo', 'Guadalajara');
  const passwordHash = await hashPassword(password);
  for (const u of DEMO) {
    await prisma.usuario.upsert({ where: { email: u.email }, update: {}, create: { ...u, passwordHash, dependenciaId: dep.id } });
  }
  console.log(`[seed] dependencia "${dep.nombre}" y ${DEMO.length} usuarios demo listos`);
  // Procedimientos de demostración (solo si la dependencia aún no tiene ninguno). SEED_DEMO_DATOS=false los omite.
  if (process.env.SEED_DEMO_DATOS !== 'false') {
    const { sembrarDemo } = await import('../src/demo/sembrarDemo');
    const n = await sembrarDemo();
    console.log(n ? `[seed] ${n} procedimientos de demostración creados` : '[seed] la dependencia demo ya tiene procedimientos: no se crean los de demostración');
  }
}

async function main() {
  console.log(`[seed] ${await sembrarPreguntas(prisma)} preguntas sugeridas de IA`);
  await primerAdmin();
  if (bool(process.env.SEED_DEMO)) await demo();
  else console.log('[seed] SEED_DEMO!=true: sin usuarios de demostración');
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
