# Diagramas

| Diagrama | Qué muestra |
| --- | --- |
| [arquitectura-local.png](arquitectura-local.png) | Cómo corre hoy: Docker Compose con web, API, Postgres, s3mock y Redis. |
| [arquitectura-aws.png](arquitectura-aws.png) | Arquitectura **propuesta** en AWS (no implementada), con íconos oficiales. |
| [flujo-solicitud.png](flujo-solicitud.png) | Del alta de la solicitud a la autorización, con bitácora. |

## Íconos de AWS

Los íconos de [`iconos/`](iconos/) son los **AWS Architecture Icons** (© Amazon Web Services; AWS y los logotipos de sus servicios son marcas de Amazon). Se tomaron de los recursos del paquete [`diagrams`](https://github.com/mingrammer/diagrams) (MIT), que los redistribuye. Para un entregable oficial conviene descargar el paquete original desde <https://aws.amazon.com/architecture/icons/> y respetar sus lineamientos de uso.

## Regenerar

Los diagramas son HTML (en [`fuente/`](fuente/)) renderizados con Chrome sin dependencias extra:

```bash
cd docs/diagramas/fuente
python3 generar.py     # escribe aws.html, local.html y flujo.html
node render.mjs        # genera los PNG (CHROME=/ruta si no usas Chrome en macOS)
```

Para cambiar un nodo o una flecha edita `generar.py`.
