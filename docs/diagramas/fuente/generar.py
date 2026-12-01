"""Genera los HTML de los diagramas (se renderizan a PNG con render.mjs). Íconos de AWS: ../iconos/aws-*.png"""
CSS = """
*{box-sizing:border-box;margin:0}
body{font-family:Inter,system-ui,-apple-system,"SF Pro Text",sans-serif;background:#fff;color:#111114;-webkit-font-smoothing:antialiased}
.cv{position:relative;overflow:hidden;background:#fff}
.title{position:absolute;left:40px;top:28px;font-size:30px;font-weight:700;letter-spacing:-.02em}
.sub{position:absolute;left:40px;top:70px;font-size:17px;color:#71717a}
.n{position:absolute;text-align:center;transform:translate(-50%,0);width:190px}
.n img{width:78px;height:78px;display:block;margin:0 auto 8px}
.n b{display:block;font-size:17px;font-weight:650;line-height:1.2}
.n span{display:block;font-size:14px;color:#52525b;margin-top:3px;line-height:1.25}
.box{position:absolute;border:2px dashed #9ca3af;border-radius:2px}
.box>i{position:absolute;left:18px;top:-14px;background:#fff;padding:0 10px;font-style:normal;font-size:15px;font-weight:650;color:#52525b}
.card{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;justify-content:center;background:#fff;border:1.5px solid #d0d0d5;border-radius:2px;padding:14px 18px;text-align:center}
.card b{display:block;font-size:18px;font-weight:700;letter-spacing:-.01em}
.card span{display:block;font-size:14px;color:#52525b;margin-top:4px;line-height:1.3}
.tag{position:absolute;transform:translate(-50%,-50%);font-size:13px;font-weight:600;background:#fff;padding:2px 8px;border-radius:2px;color:#3f3f46;border:1px solid #e6e6e9}
svg.ar{position:absolute;inset:0;pointer-events:none}
.leg{position:absolute;font-size:14px;color:#71717a}
"""
def page(w,h,title,sub,inner,arrows,extra=''):
    tags=''.join(TAGS); TAGS.clear()
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>
<div class="cv" id="cv" style="width:{w}px;height:{h}px">
<div class="title">{title}</div><div class="sub">{sub}</div>
<svg class="ar" width="{w}" height="{h}"><defs>
<marker id="a" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#3f3f46"/></marker>
<marker id="b" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#9ca3af"/></marker></defs>
{arrows}</svg>{inner}{extra}{tags}</div></body></html>'''

TAGS=[]
R={}   # id -> (cx, cy, w, h) del rectángulo que ocupa cada nodo
import math
def _edge(p,q,gap=8):
    (x1,y1,w1,h1),(x2,y2,w2,h2)=R[p],R[q]
    dx,dy=x2-x1,y2-y1; L=math.hypot(dx,dy) or 1
    def cut(cx,cy,w,h,sx,sy):
        # punto en el borde del rectángulo en dirección (sx,sy)
        tx=(w/2)/abs(sx) if sx else 1e9; ty=(h/2)/abs(sy) if sy else 1e9
        t=min(tx,ty)+gap; return cx+sx*t, cy+sy*t
    ux,uy=dx/L,dy/L
    a=cut(x1,y1,w1,h1,ux,uy); b=cut(x2,y2,w2,h2,-ux,-uy)
    return a,b
def ar(p,q,dash=False,label=None,lx=0.5,ly=0):
    (a,b)=_edge(p,q)
    c='#9ca3af' if dash else '#3f3f46'
    d=' stroke-dasharray="9 7"' if dash else ''
    m='b' if dash else 'a'
    out='<line x1="%.0f" y1="%.0f" x2="%.0f" y2="%.0f" stroke="%s" stroke-width="2.5"%s marker-end="url(#%s)"/>' % (a[0],a[1],b[0],b[1],c,d,m)
    if label: TAGS.append(tag(a[0]+(b[0]-a[0])*lx,a[1]+(b[1]-a[1])*lx+ly,label))
    return out
def node(i,x,y,icon,t,s=''):
    R[i]=(x,y+14,170,150)
    return '<div class="n" style="left:%spx;top:%spx"><img src="../iconos/aws-%s.png"><b>%s</b><span>%s</span></div>' % (x,y-39,icon,t,s)
def card(i,x,y,t,s='',w=None,h=96,c=None):
    R[i]=(x,y,w or 220,h)
    st='left:%spx;top:%spx;height:%spx'%(x,y,h)+(';width:%spx'%w if w else '')+(';border-color:%s;background:%s14'%(c,c) if c else '')
    return '<div class="card" style="%s"><b>%s</b><span>%s</span></div>' % (st,t,s)
def tag(x,y,t): return '<div class="tag" style="left:%.0fpx;top:%.0fpx">%s</div>'%(x,y,t)
def box(x,y,w,h,t): return '<div class="box" style="left:%spx;top:%spx;width:%spx;height:%spx"><i>%s</i></div>'%(x,y,w,h,t)

# ───────── 1. AWS (propuesta) ─────────
W,H=2140,1100
inn=''
inn+=box(1040,150,880,720,'VPC · subredes privadas (API, worker y RDS)')
inn+=box(40,900,2020,170,'Observabilidad, seguridad y entrega')
inn+=node('u',110,430,'users','Personal de la dependencia','HTTPS')
inn+=node('cf',370,430,'cloudfront','CloudFront','CDN + TLS')
inn+=node('s3w',680,230,'s3','S3 · web estática','build de Vite (SPA)')
inn+=node('waf',680,430,'waf','AWS WAF','reglas OWASP + límite de tasa')
inn+=node('alb',940,430,'alb','Application Load Balancer','/api/*')
inn+=node('sec',1160,230,'secrets','Secrets Manager','JWT y llaves de IA')
inn+=node('api',1160,430,'fargate','ECS Fargate · API','Express + Prisma')
inn+=node('wk',1160,670,'fargate','ECS Fargate · worker OCR','Tesseract + poppler · cola en Postgres')
inn+=node('rds',1480,230,'rds','RDS PostgreSQL 16','Multi-AZ · KMS · pgvector')
inn+=node('s3d',1480,670,'s3','S3 · documentos','SSE-KMS · versionado')
inn+=node('bed',1780,430,'bedrock','Amazon Bedrock','alternativa B · VPC endpoint')
inn+=node('nat',1780,670,'nat','NAT Gateway','salida controlada')
inn+=card('ant',2030,670,"Anthropic API",'alternativa A<br>los datos salen de AWS',w=190,h=96,c='#2563eb')
for i,(ic,t,sub) in enumerate([('cloudwatch','CloudWatch','logs y alarmas'),('cloudtrail','CloudTrail','auditoría de la cuenta'),('guardduty','GuardDuty','detección de amenazas'),('kms','KMS','llaves de cifrado'),('ecr','ECR','imágenes · GitHub Actions'),('acm','ACM','certificados TLS')]):
    inn+=node('o%d'%i,230+i*320,968,ic,t,sub)
A=''
A+=ar('u','cf')+ar('cf','s3w',label='estáticos')+ar('cf','waf',label='/api/*')+ar('waf','alb')+ar('alb','api')+ar('sec','api')
A+=ar('api','rds')+ar('api','s3d')+ar('wk','s3d')+ar('api','bed',dash=True,label='IA')+ar('api','nat',label='IA')+ar('nat','ant',dash=True)
open('aws.html','w').write(page(W,H,'Atalaya en AWS — arquitectura propuesta','Propuesta de diseño: hoy todo corre en Docker Compose. Íconos: AWS Architecture Icons.',inn,A))

# ───────── 2. Local ─────────
W,H=1900,1000
inn=''
inn+=box(330,130,1170,800,'Docker Compose · red local')
inn+=box(740,175,320,650,'contenedor api')
inn+=card('nav',120,520,'Navegador','Personal de la dependencia',w=190)
inn+=card('web',520,520,'web','React 18 + Vite + Tailwind<br>:5173 · SPA',w=220,c='#2563eb')
inn+=card('api',900,290,'API','Express + Prisma + Zod<br>:3100 · cookies httpOnly',w=270,c='#15803d')
inn+=card('rul',900,430,'Reglas, roles y bitácora','Zod + RBAC + aceptación legal<br>bitácora con cadena de hashes',w=270)
inn+=card('ocr',900,570,'Worker OCR','Tesseract (es) + poppler<br>cola = tabla en Postgres',w=270)
inn+=card('ia',900,710,'IA: ProveedorIA','Asistente (RAG) · Captura con IA · Importar PDF<br>mock o Claude Haiku · tope IA_TOPE_USD',w=290,c='#7c3aed')
inn+=card('pg',1290,270,'PostgreSQL 16 + pgvector','solicitudes, usuarios, bitácora con hash,<br>índice RAG (texto completo) · :5433',w=300)
inn+=card('s3',1290,470,'s3mock (S3 simulado)','PDF y versiones de documentos<br>bucket licitaia-docs · :9090',w=300)
inn+=card('rd',1290,650,'Redis 7',':6380 · levantado, aún sin uso<br>(la cola de OCR vive en Postgres)',w=300)
inn+=card('ant',1700,710,'Claude (API de Anthropic)','solo con IA_MODO=real<br>sale a internet · solo desde la API',w=270,h=96,c='#7c3aed')
A=''
A+=ar('nav','web')+ar('web','api',label='/api (proxy)',lx=.45,ly=-20)+ar('api','pg')+ar('ocr','s3')+ar('ia','ant',dash=True)+ar('api','s3')
inn+='<div class="leg" style="left:350px;top:950px">Línea continua: se usa hoy · punteada: opcional (IA real). Redis y la IA real no son necesarios para probar.</div>'
open('local.html','w').write(page(W,H,'Atalaya hoy — todo en local con Docker Compose','npm run up → web, API, Postgres, s3mock y Redis. La IA va en modo mock por defecto; con IA_MODO=real usa Claude.',inn,A))

# ───────── 3. Flujo ─────────
W,H=2000,570
inn=''
xs=[150,450,750,1050,1350,1650]
pasos=[('1 · Crear la solicitud','título y folio'),('2 · Capturar','5 pasos, validación en vivo y borrador'),('3 · Generar','Portada · Calendario · Anexo técnico'),('4 · Revisión técnica','aprueba o rechaza con motivo'),('5 · Revisión jurídica','aprueba o rechaza con motivo'),('6 · Autoridad','autoriza: sale la marca BORRADOR')]
cols=['#52525b','#2563eb','#15803d','#b45309','#b45309','#15803d']
for i,(x,(t,s),c) in enumerate(zip(xs,pasos,cols)): inn+=card('p%d'%i,x,200,t,s,w=250,h=110,c=c)
inn+=card('ia',450,420,'Captura con IA (opcional)','Claude propone y pregunta lo que falta<br>la persona revisa y guarda',w=300,h=96,c='#7c3aed')
inn+=card('bit',1250,420,'Bitácora de solo adición','cada acción: quién, qué y cuándo · cadena de hashes · consultable por control interno',w=700,h=96)
A=''.join(ar('p%d'%i,'p%d'%(i+1)) for i in range(5))
A+=ar('ia','p1',dash=True)+ar('p3','bit',dash=True)+ar('p5','bit',dash=True)
inn+='<div class="leg" style="left:40px;top:525px">Un rechazo regresa el documento a borrador. La IA solo propone (captura, lectura de PDF, consultas); nunca guarda, decide ni autoriza.</div>'
open('flujo.html','w').write(page(W,H,'Flujo de una solicitud de compra','De la captura a la autorización, siempre con revisión humana.',inn,A))
