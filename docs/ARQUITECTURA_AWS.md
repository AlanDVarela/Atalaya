# Arquitectura propuesta en AWS (solo propuesta — NO implementada)

> **Estado:** documento de diseño. Hoy **todo corre en Docker Compose** (ver [README.md](../README.md)). Nada de este documento está desplegado ni se construye en las iteraciones actuales. Sirve para (a) que Ciberseguridad lo revise con tiempo y (b) que el código de hoy no cierre la puerta a esta arquitectura.
>
> Todo dato marcado **POR VERIFICAR** (precios, disponibilidad por región, requisitos de residencia de datos) debe confirmarse antes de decidir.

## 1. Principio de portabilidad

El código no sabe si corre en Docker o en AWS. Solo cambian variables de entorno:

| Capacidad | Hoy (Docker) | AWS | Qué hace posible el cambio |
| --- | --- | --- | --- |
| Base de datos | Postgres (pgvector) | Amazon RDS for PostgreSQL | `DATABASE_URL` |
| Archivos | s3mock (S3 simulado) | Amazon S3 | `S3_ENDPOINT` vacío + `S3_BUCKET`, interfaz `StorageService` |
| Secretos | `.env` | AWS Secrets Manager | variables inyectadas al contenedor |
| Proveedor de IA | API de Anthropic directa | Anthropic directa **o** Amazon Bedrock | interfaz `ProveedorIA` |
| Cola / OCR | tabla en Postgres + proceso en la API | misma tabla, worker separado | mismo código, otro proceso |
| Web | Vite (dev) | Archivos estáticos en S3 + CloudFront | `npm run build` |

## 2. Diagrama

![Arquitectura propuesta en AWS](diagramas/arquitectura-aws.png)

Mismo diagrama en texto:

```
Usuario ──HTTPS──► CloudFront ──► S3 (web estática, build de Vite)
                      │
                      └─ /api/* ─► AWS WAF ─► Application Load Balancer
                                                    │
                                   ┌────────────────┴───────────────┐
                           ECS Fargate: api                  ECS Fargate: worker OCR
                           (Express + Prisma)                (Tesseract + poppler)
                                   │                                │
              ┌────────────────────┼────────────────────────────────┤
              ▼                    ▼                                ▼
      RDS PostgreSQL          S3 (documentos)               Secrets Manager
      (Multi-AZ, cifrado)     (SSE-KMS, versionado)         (JWT, llaves de IA)
                                   
      API ──(salida controlada vía NAT)──► Anthropic API   ó   VPC endpoint ──► Bedrock
      Todo ──► CloudWatch Logs / Alarms · CloudTrail · GuardDuty
```

## 3. Componentes y decisiones

| Capa | Servicio | Por qué | Alternativa descartada |
| --- | --- | --- | --- |
| Cómputo API | **ECS Fargate** (1–2 tareas, autoescala por CPU) | Mismo contenedor que en Docker; sin servidores que parchar | EC2 (más operación); Lambda (la API es stateful por cookies y subidas de 10 MB) |
| Worker OCR | **Segunda tarea Fargate**, misma imagen con otro comando | Tesseract consume CPU y no debe competir con la API | OCR dentro de la API (bloquea peticiones) |
| Base de datos | **RDS PostgreSQL 16**, Multi-AZ, cifrado con KMS, respaldos 7–35 días | Ya usamos Postgres y Prisma | Aurora (más caro para este volumen) |
| Archivos | **S3** con SSE-KMS, versionado, acceso público bloqueado, URLs prefirmadas de corta vida | Mismo SDK que s3mock | EFS |
| Web | **S3 + CloudFront** | Es una SPA estática | Servirla desde la API |
| Entrada | **CloudFront + AWS WAF + ALB** | Reglas administradas (OWASP), límite de tasa, TLS con ACM | API Gateway (no aporta aquí) |
| Secretos | **Secrets Manager** | Rotación y auditoría | Variables de entorno en la definición de tarea |
| Red | VPC con subredes privadas para API, worker y RDS; NAT solo para llamadas salientes | RDS y S3 nunca expuestos a internet; endpoint de VPC para S3 | — |
| Observabilidad | CloudWatch Logs/Alarms, CloudTrail, GuardDuty | Evidencia para auditoría | — |
| Contenedores | **ECR** + despliegue por GitHub Actions con OIDC (sin llaves largas) | | — |
| Infra como código | Terraform o AWS CDK | Entornos reproducibles (dev / prod) | Consola manual |

**Redis:** hoy está en el `docker-compose.yml` pero no se usa. Si más adelante se necesita (límite de tasa compartido, colas), usar ElastiCache. No se aprovisiona hasta que haya un uso real.

## 4. Proveedor de IA: dos rutas

| | A. API de Anthropic directa | B. Claude en Amazon Bedrock |
| --- | --- | --- |
| Datos | Salen a Anthropic | Permanecen en la cuenta/región AWS (**POR VERIFICAR** con Derecho y Ciberseguridad) |
| Llave | `ANTHROPIC_API_KEY` en Secrets Manager | Rol IAM de la tarea; sin llave que custodiar |
| Código | `ClaudeProveedor` | Mismo `ProveedorIA` con el cliente de Bedrock (ID `anthropic.claude-haiku-5-5`) |
| Facturación | Cuenta Anthropic | Factura AWS |
| Riesgo | Dependencia externa y salida de datos | Disponibilidad de modelo por región (**POR VERIFICAR**) |

Recomendación: empezar con A en desarrollo y decidir B antes de piloto con datos reales de una dependencia; la interfaz `ProveedorIA` hace el cambio de una sola clase.

## 5. Región y residencia de datos (POR VERIFICAR)

- Preferir región en México (`mx-central-1`) si ofrece todos los servicios de arriba; si no, `us-east-1` o `us-west-2`.
- Confirmar con Derecho si las bases en borrador y las propuestas de licitantes admiten almacenarse fuera del país.
- Propuestas de licitantes contienen datos fiscales y comerciales: tratarlas como información reservada hasta el acto de apertura.

## 6. Seguridad (insumo para la revisión de Yael)

- Cifrado en tránsito (TLS 1.2+) y en reposo (KMS) en RDS, S3 y logs.
- Menor privilegio: un rol IAM por tarea (API, worker); la API solo puede leer/escribir su bucket y leer sus secretos.
- Sin acceso SSH; acceso administrativo por SSM con registro.
- WAF con reglas administradas + límite de tasa en `/api/auth/*`.
- Bitácora de aplicación (cadena de hashes) además de CloudTrail; retención de logs definida (**POR DEFINIR**).
- Respaldo y restauración probados antes de cualquier uso real.
- Pendientes de seguridad de la aplicación: ver `docs/PENDIENTES_SEGURIDAD.md`.

## 7. Costo orientativo (POR VERIFICAR contra la calculadora de AWS)

Escala MVP: una dependencia, decenas de usuarios.

| Concepto | Orden de magnitud mensual (USD) |
| --- | --- |
| ECS Fargate (API + worker pequeños) | 30–60 |
| RDS PostgreSQL pequeño Multi-AZ | 60–120 |
| ALB + WAF | 30–50 |
| S3 + CloudFront + NAT | 20–50 |
| Secrets Manager, CloudWatch, KMS | 10–20 |
| **Total aproximado** | **150–300** |

El gasto de IA va aparte y está topado por la variable `IA_TOPE_USD` (ver el módulo de IA).

## 8. Camino de migración (cuando se decida)

1. Terraform/CDK de una VPC, RDS y S3 en un entorno **dev**.
2. Publicar la imagen en ECR y desplegar la API con las mismas variables que hoy, apuntando a RDS y S3.
3. Migrar datos con `pg_dump`/`pg_restore` (solo si hay datos reales).
4. Worker OCR como segunda tarea.
5. Frontend a S3 + CloudFront y dominio con ACM.
6. Revisión de Ciberseguridad → piloto → producción.

## 9. Lo que se debe mantener hoy para no cerrar esta puerta

- Configuración **solo** por variables de entorno.
- Archivos siempre detrás de `StorageService`.
- Proveedor de IA siempre detrás de `ProveedorIA`.
- Procesos sin estado local: sesiones en base de datos y cookies; nada de archivos locales fuera de S3.
- Migraciones de Prisma versionadas (no `db push`).
- Health check en `/api/health`.
