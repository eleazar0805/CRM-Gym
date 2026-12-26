# Propuesta de autorización por rol y asignaciones

**Estado: borrador de diseño + prueba sintética reproducible. No es una migración lista para producción.** Base a4c3f1fa563147ddff864f59f5ab08c726fff4f7. No se modifican las tablas ni los flujos de la aplicación en este PR. El prototipo ejecutable en este directorio demuestra el contrato básico de PostgreSQL, no una implementación completa.

## Contrato de acceso

| Recurso | Administración | Comercial | Técnico |
| --- | --- | --- | --- |
| Perfiles | Gestionar | Leer perfil propio | Leer perfil propio |
| Empresas | Todo | Clientes propios | Clientes con asignación explícita: datos operativos |
| Contactos | Todo | Solo cliente propio | Solo contacto operativo necesario de cliente asignado |
| Leads, oportunidades, presupuestos | Todo | Solo cliente propio | Denegado, incluido acceso directo a API |
| Tareas | Todo | Propias de clientes propios | Solo tarea asignada y su cliente asignado |
| Diagnósticos, proyectos, tickets, mantenimiento, activos | Todo | No por defecto | Lectura operativa solo de tareas/clientes asignados; cambios de estado por acción autorizada |
| Tiempos y materiales utilizados | Todo | No por defecto | Registrar intervención propia asignada, cantidades y horas; nunca precios, costes ni estado de facturación |
| Facturación, supervisión agregada y albaranes financieros | Todo | Denegado salvo presupuesto autorizado | Denegado |
| Documentos/comunicaciones | Todo | Denegado por defecto | Denegado por defecto hasta clasificación y autorización explícita |
| Tecnologías, actividades | Todo | Denegado por defecto | Denegado por defecto |

No administrar roles, propietario comercial o asignaciones salvo administración. Sin rol válido, sin registros. Comercial y técnico no pueden borrar registros de CRM. Un cliente sin propietario o asignación visible únicamente a administración. Nunca inferir permisos por nombre, texto libre o autor de creación.

## Migración planificada (aplicar únicamente tras pasar pruebas)

1. Migración aditiva versionada mediante Supabase CLI (`supabase migration new role_assignment_model`). Crear `companies.sales_owner_id uuid`, `company_technicians(company_id, technician_id)` con clave compuesta y FKs, y `tasks.company_id`, `tasks.assignee_id` UUID. Añadir UUID verificables en flujos operativos y sus relaciones; no confiar en `responsible`, `technician`, `related_to` o `company_name` de texto. Indexar claves de asignación (incluyendo inversa por técnico). Inventariar valores existentes sin exponerlos; administración debe mapear los UUID autorizados y fijar un administrador por canal autenticado. No elevar usuarios automáticamente y mantener `Usuario` heredado sin acceso.
2. Proteger perfiles, asignaciones y cambios de propiedad con políticas administrativas; rol de lectura propio, rol validado en DB (no metadatos de usuario). Helpers mínimos en esquema no expuesto `private`, `search_path=''`, nombres completos, revocar EXECUTE a PUBLIC; no funciones de bypass público. Políticas de filas específicas por rol y operación en las 21 tablas; quitar las cuatro políticas permisivas por tabla de `supabase/schema.sql`, proteger nuevas tablas y ajustar esquema de instalación nueva para no reintroducirlas. SELECT/UPDATE/DELETE separados; UPDATE tiene USING + WITH CHECK; los campos ACL son inmutables fuera de acción admin (restricción de columnas o API/RPC segura). INSERT valida empresa y tarea, autor deriva de `auth.uid()`; nunca confía en UUID de autor, asignación o empresa aportados por cliente sin comprobarlos. RLS a solas no restringe columnas.
3. Separar precios/costes de `materials`, y facturación de registros operativos: tabla financiera restringida a administración, o proyecciones explícitas seguras y RPC de operaciones con RLS. Backfill de importes sin pérdida, validar conteos/valores, quitar acceso directo a columnas originales y, tras compatibilidad verificada, eliminar original en migración posterior; no exponer vía select('*'), filtro, orden, relación anidada, agregado, dashboard, reportes, albaranes, documentos y actividad. Para empresas y notas libres, definir proyección estricta de campos operativos (texto libre puede incluir datos financieros), no entregar fila completa al técnico. Revisar también storage/URLs antes de permitir documentos. Para registrar horas/materiales se comprueban cliente/tarea asignados y vínculo consistente; campos económicos y estado facturable solo administración. No permitir alterar autor/propietario ni referencias ajenas mediante UPDATE.
4. Ajustar los 3 triggers actuales `create_task_for_new_lead`, `create_task_for_sent_quote`, `create_project_for_won_opportunity`. Asignar UUID validado de forma explícita, no crear tarea técnica automáticamente a partir de texto comercial. Funciones privadas con búsqueda fija y ejecución restringida; comprobar contexto de trigger y nuevo registro. Mantener tareas sin asignar visibles solo a administración hasta asignación explícita.
5. Frontend: `src/app/(crm)/layout.tsx` deriva el rol desde el perfil autenticado; rutas restringidas bloqueadas en servidor, navegación/acciones de `src/components/app-shell.tsx` adaptadas. En `src/components/crud-module.tsx` eliminar `select("*")`, definir selectores/ediciones explícitos por módulo/rol, sustituir campos de asignaciones por lookup autorizado de UUID, limitar botones de alta/edición/borrado y verificar registros realmente afectados; no confiar únicamente en esconder pantallas. Revisar `src/lib/modules.ts`, páginas de detalle de empresas/tickets, dashboard, pipeline, reportes y supervisión, y no entregar importes ni valores agregados ocultos a React. Bloquear URL directa y fetches no autorizadas por backend; permisos negativos cubiertos por DB y no solo UI.
6. Preparar migraciones de datos y permisos en un entorno Supabase independiente con datos sintéticos, ejecutar advisors, build, lint, test y navegación con cuatro sesiones separadas; revisar diff independiente. No desplegar ni cambiar producción. Plan rollback: preservar datos y columnas originales en fase aditiva bajo acceso admin, restaurar desde snapshot autorizado solo en entorno de ensayo. No reactivar políticas universales como rollback.

## Prueba reproducible y límites

`rbac-prototype.mjs` carga DDL/políticas reales de la base indicada antes de los seeds (omite extensión pgcrypto: gen_random_uuid es función nativa en PGlite), crea cuatro identidades sintéticas, ejecuta las peticiones como rol PostgreSQL authenticated con emulación local de auth.uid y detecta el problema base. Después aplica en memoria una **política prototipo de solo lectura** (no propuesta de migración de producción): ADMIN todas las tablas, SALES clientes propios y presupuestos, TECH cliente/tarea asignados, acceso nulo a importes y facturación; usuario heredado denegado. Incluye intento de autoelevación y de asignarse otro cliente. No crea usuarios reales, no llama a Supabase; base efímera. Requisitos Node y npm con conexión al registro de paquetes; ejecutar desde raíz repo:
```bash
sandbox=$(mktemp -d)
mkdir -p "$sandbox/docs" "$sandbox/supabase"
cp docs/rbac-prototype.mjs "$sandbox/docs/"
cp supabase/schema.sql "$sandbox/supabase/"
npm install --prefix "$sandbox" --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.6.4
node "$sandbox/docs/rbac-prototype.mjs"
```
Ejecutado 26/12/2026, Node 24.24.0, PGlite 0.6.4, salida 0: baseline reproduce acceso indebido y las cuatro verificaciones de roles pasan. No se verificó PostgREST, Supabase Auth real ni las rutas UI; el prototipo no contiene todavía autorización de escrituras no-admin ni migración de datos. No convertirlo en migración directamente.

## Casos obligatorios antes de integrar

- Dos clientes, dos comerciales y técnicos diferentes, administración y usuario sin rol. Para cada tabla: lectura, creación, update, delete por ID real y ajeno, usuario sin sesión y manipulación de JWT editable; probar filtros/joins/select('*') y relaciones PostgREST.
- Comercial puede crear/modificar su presupuesto dentro de su cliente, no presupuesto ajeno ni reasignarlo. Técnico ve tarea y cliente asignados; no puede autoasignarse otra tarea o empresa, modificar el rol ni referencias. Prueba administrativa de revocación de asignación efectiva en sesión ya abierta.
- Técnico registra materiales y tiempo de tarea asignada, no edita importe/coste/facturación; intentos mediante columnas explícitas, orden, filtro, conteo, joins, rutas directas, payload manipulado y documentos/albaranes. Verificar que administración mantiene visibilidad de costes y puede completar facturación.
- Verificar triggers con cliente/UUID válido y sin asignación, sin abrir permisos secundarios. No permitir que documentos, rutas de storage o texto comercial se filtren a usuarios técnicos.
- Playwright local: login sintético por rol, nav móvil/escritorio, URLs directas, cliente ajeno y búsqueda, formularios con datos válidos, intento de edición/borrado no autorizado, dashboard sin importes en DOM ni red. Verificar errores sin falsa confirmación. Ejecutar `npm run lint`, `npm run build` y pruebas de autorización en Supabase local antes de preparar PR de código.
