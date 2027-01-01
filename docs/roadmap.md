# Notepad — functional requirements and roadmap / Requerimientos y hoja de ruta

[English](#english) · [Español](#español)

## English

### Reference and scope

The reference app is [Notepad – Notes and To Do List (com.ztnstudio.notepad)](https://play.google.com/store/apps/details?id=com.ztnstudio.notepad), **not ColorNote**. The reference listing and the installed app's screens were used to identify capabilities; this is a functional roadmap, not a copy of its interface or code. The installed version offers individual note sharing and Google Drive backup. Its private Drive backup is documented in the [developer privacy policy](https://legal.appvestor.com/privacy-policy-com-ztnstudio-notepad/); [Google's app-data documentation](https://developers.google.com/workspace/drive/api/guides/appdata) explains why another app cannot simply read that folder.

Our goal is a bilingual, lightweight personal notebook that works offline, without ads, accounts, backend, AI calls, or recurring costs. Keep HTML/CSS/vanilla JavaScript and Capacitor unless a feature genuinely requires a native extension.

### Feature inventory and acceptance criteria

| ID | Requirement | Status / priority | Acceptance criteria |
|---|---|---|---|
| N01 | Text notes | Implemented | Create with optional title, edit, autosave, reopen with content intact. |
| N02 | Organize notes | Implemented | Search title/body, seven note colors, pin/unpin, archive/unarchive, sort, list/grid. |
| N03 | Share and export | Implemented | Copy/share text, export TXT or one note as JSON, without modifying the original. |
| N04 | Backup and restore | Implemented | Versioned JSON backup; validated restore needs explicit confirmation before replacing notes. Single-note import adds a copy. |
| N05 | Migration from other Android apps | Implemented; on-device validation pending | Android plain-text share target, editable preview, explicit save of new note; pasted text and multiple UTF-8 files also supported. No access to private or proprietary backups. |
| N06 | Full-screen editor | Implemented | Direct, edge-to-edge writing view; title and body take available space. Compact accessible icon buttons for back, color, more actions and save/close. Color palette on demand; pin, archive, share and delete in the actions panel. Autosave, error recovery and existing confirmation remain. Works in ES/EN and small or landscape screens; account for keyboard and safe areas. |
| N07 | Trash / recovery | Implemented; on-device validation pending | Delete moves a note to Trash for 90 days; restore with title, text, color and metadata intact. Manual permanent deletion or emptying Trash requires confirmation. Auto-purge expired entries on launch/resume and periodically while running; no background service when closed. Exclude deleted notes from active searches; v2 full backups include Trash and v1 restores remain supported. |
| N08 | Checklists | Implemented; on-device validation pending | Create and edit text or checklist notes; add/edit/remove/reorder items, check/uncheck, show remaining count, optionally move completed items to bottom. Export readable text and lossless JSON. Preserve existing text notes and old backups. |
| N09 | Rich text | Implemented; on-device validation pending | Optional rich text with bold, italic, underline, strikethrough, bullet/numbered lists and session undo/redo. Safe structured JSON and plain-text compatibility; no arbitrary HTML. |
| N10 | Appearance | Implemented; on-device validation pending | Settings with light/dark/system theme, four writing font sizes, contrasting note palettes and accessible controls. Preferences are device-local and independent from backups. |
| N11 | Local reminders | Implemented; physical Android validation pending | Optional date/time, edit, snooze one hour, cancel; generic private Android notification opens the note. AlarmManager inexact scheduling works without a running WebView; battery restrictions may delay it; force-stop requires reopening. Reconcile on launch/resume and reschedule after reboot/update. Web displays due state on open only. Backup v5 includes reminders; v1–v4 restored; imported copies do not schedule reminders. Recurrence later. |
| N12 | Widgets / quick capture | Later evaluation | Native Android widget/shortcut feasibility; quick opening or create-note action; do not expose private note content on lock/home screen by default. |
| N15 | Notes-first home screen | Implemented; physical Android validation pending | On open, show notes and checklists immediately at the top of the main content area, with pinned notes still first and quick-create actions in a compact header. Move the current introductory content, search, color/collection filters (active/archive/trash), sort, list/grid toggle, import and backup below the collection in a compact, accessible section. Move Settings into the top header as an always-discoverable gear icon beside the ES/EN language selector; give it a localized accessible label and a comfortable touch target. In Settings, add a default note format preference (plain text or rich text) for newly created text notes, and a default ruled-lines on/off preference for the editor, using the existing device-local ruled-lines preference. Keep per-note format switching and the editor's lines toggle available; changing defaults must not convert existing notes or alter their contents, checklists, imported/shared notes, or backups. Persist preferences across relaunches and support resetting defaults, preserving current behavior for existing installations until the user changes them. Keep all existing actions and filter state; provide a compact jump to filters so long lists do not make controls hard to reach. Maximize visible notes on small Android screens; respect safe areas, keyboard, ES/EN and light/dark themes. No change to stored notes, backups or reminder behavior. |

| N16 | Photo attachments | Implemented; physical Android validation pending | Camera/system gallery, multiple local JPG/PNG/WebP images per note or checklist, compact icon, thumbnails, full-screen viewing and confirmed removal. IndexedDB offline storage, 2400 px optimization, metadata stripping, 12 photos/note, 2 MiB/image, 40 MiB total. Full v6 and single v5 JSON support optional images, old backups remain readable. Trash retains images until permanent deletion; failed imports do not overwrite existing notes. PDFs and other file types remain future work. |

Statuses reflect the repository and discussions as of 1 January 2027 (Costa Rica). N12 remains **proposed**; N15 implementation awaits device validation. Widgets are a possible enhancement; they are not assumed to exist in the reference app. No automatic account sync, private cloud-backup access, ads, calls, location tracking, passwords/security claims, or AI features are implied. Do not uninstall the original app until migration is verified.

### Engineering and release checklist

- Use separate feature branches and reviewable PRs. Keep main unchanged until approved and CI is green.
- Preserve current local storage data, version and backup compatibility; test old data before changing schema. Never silently truncate notes.
- Verify normal, invalid, duplicate, canceled and storage-full paths. Test bilingual labels, small/large viewport and Android hardware Back.
- Check actual keyboard behavior and share sheet on an Android device; compilation is not equivalent to device testing.
- Test offline relaunch and update/restore; avoid remote packages at runtime. Use a stable signing configuration before promising in-place APK upgrades.
- Record actual verification and known limitations.

## Español

### Referencia y alcance

La aplicación de referencia es [Bloc de notas – Notas y listas (com.ztnstudio.notepad)](https://play.google.com/store/apps/details?id=com.ztnstudio.notepad), **no ColorNote**. Partimos de su ficha y de las pantallas de la versión instalada para identificar funcionalidades; este documento no pretende copiar su interfaz ni su código. La versión instalada permite compartir notas individualmente y respaldarlas en Google Drive. Su respaldo privado está documentado en la [política de privacidad del desarrollador](https://legal.appvestor.com/privacy-policy-com-ztnstudio-notepad/); la [documentación de Google](https://developers.google.com/workspace/drive/api/guides/appdata?hl=es-419) explica por qué otra aplicación no puede leer directamente esa carpeta.

El objetivo es un bloc personal bilingüe, liviano y sin conexión, sin anuncios, cuentas, backend, llamadas de IA ni costos recurrentes. Conservamos HTML/CSS/JavaScript puro y Capacitor salvo que una función requiera una extensión nativa.

### Inventario y criterios de aceptación

| ID | Requerimiento | Estado / prioridad | Criterio de aceptación |
|---|---|---|---|
| N01 | Notas de texto | Implementado | Crear con título opcional, editar, autoguardar y reabrir conservando el contenido. |
| N02 | Organización | Implementado | Buscar título/contenido, siete colores, fijar/desfijar, archivar/desarchivar, ordenar, lista/cuadrícula. |
| N03 | Compartir y exportar | Implementado | Copiar/compartir texto, exportar TXT o JSON individual sin alterar la nota original. |
| N04 | Respaldo y restauración | Implementado | JSON versionado; restauración validada con confirmación antes de reemplazar datos. Importar una nota agrega una copia. |
| N05 | Migración desde otras apps Android | Implementado; prueba física pendiente | Recibir texto mediante Compartir, vista previa editable y guardado explícito como nota nueva; también pegar texto e importar varios TXT UTF-8. Sin acceso a respaldos privados o propietarios. |
| N06 | Editor de pantalla completa | Implementado | Vista de escritura de borde a borde con título y contenido aprovechando el espacio. Íconos compactos accesibles para volver, elegir color, más acciones y guardar/cerrar. Paleta bajo demanda; fijar, archivar, compartir y eliminar en acciones. Mantener autoguardado, recuperación ante error y confirmaciones. ES/EN, pantallas pequeñas y horizontales, teclado y áreas seguras. |
| N07 | Papelera / recuperación | Implementado; prueba física pendiente | Eliminar envía a papelera por 90 días; restaurar conserva título, texto, color y metadatos. Eliminar definitivamente o vaciar manualmente requiere confirmación. Limpieza automática al abrir/reanudar y periódicamente mientras se ejecuta la app; sin servicio en segundo plano cuando está cerrada. Excluir eliminadas de búsquedas activas; respaldo completo v2 incluye papelera y se conserva la restauración v1. |
| N08 | Listas de verificación | Implementado; prueba física pendiente | Crear/editar notas de texto o listas; agregar, editar, quitar, reordenar y marcar/desmarcar ítems, mostrar pendientes y opción de mover completados al final. Exportar texto legible y JSON íntegro. Conservar notas y respaldos antiguos. |
| N09 | Formato de texto | Implementado; prueba física pendiente | Formato opcional con negrita, cursiva, subrayado, tachado, viñetas/numeración y deshacer/rehacer durante la sesión. JSON estructurado seguro y compatibilidad con texto plano; sin HTML arbitrario. |
| N10 | Apariencia | Implementado; prueba física pendiente | Configuración con tema claro/oscuro/sistema, cuatro tamaños de letra, paletas de nota con contraste y controles accesibles. Preferencias locales al dispositivo, independientes de los respaldos. |
| N11 | Recordatorios locales | Implementado; prueba física Android pendiente | Fecha/hora opcionales, editar, posponer una hora o cancelar; aviso genérico privado abre la nota. AlarmManager inexacto funciona sin WebView activa; ahorro de batería puede retrasarlo; detención forzada requiere reabrir. Reconciliar al abrir/reanudar y reprogramar al reiniciar/actualizar. Web muestra vencidos al abrir. Respaldo v5 incluye recordatorios; restaura v1–v4; las copias importadas no programan avisos. Recurrencia después. |
| N12 | Widgets / captura rápida | Evaluación posterior | Evaluar widget/atajo nativo Android, apertura rápida o creación de nota; no mostrar contenido privado en pantalla de bloqueo/inicio por defecto. |
| N15 | Pantalla principal centrada en notas | Implementado; prueba física Android pendiente | Al abrir, mostrar primero las notas y listas de verificación en la parte superior del contenido, conservando las fijadas primero y las acciones de creación rápida en una cabecera compacta. Mover el contenido introductorio actual, búsqueda, filtros por color/colección (activas/archivo/papelera), orden, cambio lista/cuadrícula, importación y respaldo debajo de la colección, en una sección compacta y accesible. Mover Configuración a la cabecera superior como ícono de engranaje junto al selector ES/EN, fácil de encontrar, con etiqueta accesible traducida y área táctil cómoda. En Configuración, agregar formato predeterminado (texto plano o enriquecido) para notas de texto nuevas y mostrar renglones por defecto (sí/no) en el editor, reutilizando la preferencia local de renglones existente. Mantener el cambio de formato por nota y el control de renglones en el editor; cambiar los valores predeterminados no debe convertir notas existentes ni alterar su contenido, listas de verificación, notas importadas/compartidas ni respaldos. Guardar las preferencias entre aperturas y permitir restablecer valores, conservando el comportamiento actual en instalaciones existentes hasta que el usuario los cambie. Conservar todas las acciones y filtros; ofrecer un acceso rápido a los filtros para no tener que recorrer listas largas. Maximizar las notas visibles en pantallas Android pequeñas; respetar áreas seguras, teclado, ES/EN y temas claro/oscuro. Sin cambios en las notas guardadas, respaldos ni recordatorios. |

| N16 | Fotos adjuntas | Implementado; prueba física Android pendiente | Cámara/galería del sistema, varias imágenes JPG/PNG/WebP locales por nota o lista, ícono compacto, miniaturas, vista a pantalla completa y eliminación confirmada. IndexedDB offline, optimización hasta 2400 px, eliminación de metadatos, 12 fotos/nota, 2 MiB/imagen y 40 MiB total. Respaldo completo v6 y JSON individual v5 permiten incluir u omitir imágenes; respaldos anteriores siguen compatibles. Papelera conserva imágenes hasta la eliminación definitiva; una importación inválida no reemplaza notas. PDF y demás archivos quedan para después. |

Estados fechados al 1 de enero de 2027 (Costa Rica). N12 sigue como **propuesta**; N15 está implementado y pendiente de prueba física. Los widgets son una mejora posible; no se asume que existan en la referencia. No se plantea sincronización automática, acceso a respaldos privados, anuncios, llamadas, ubicación, promesas de seguridad/contraseñas ni funciones de IA. No desinstalar la aplicación original hasta verificar la migración.

### Checklist de ingeniería y entrega

- Ramas por feature y PRs revisables. No modificar main hasta aprobación y CI verde.
- Conservar datos locales, versión y compatibilidad de respaldos; probar datos antiguos antes de cambiar el esquema. Nunca truncar notas silenciosamente.
- Validar flujos normales, inválidos, duplicados, cancelados y almacenamiento lleno. Probar ES/EN, tamaños de pantalla y botón Atrás de Android.
- Probar teclado y menú Compartir en Android físico; compilar no equivale a validar en el teléfono.
- Probar reapertura y uso offline, actualización/restauración; evitar dependencias remotas en ejecución. Configurar firma estable antes de prometer actualizaciones APK sobre la instalación existente.
- Registrar evidencia de pruebas y limitaciones reales.
