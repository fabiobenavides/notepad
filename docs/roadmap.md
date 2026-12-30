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
| N06 | Full-screen editor | Implemented; on-device keyboard validation pending | Direct, edge-to-edge writing view; title and body take available space. Compact accessible icon buttons for back, color, more actions and save/close. Color palette on demand; pin, archive, share and delete in the actions panel. Autosave, error recovery and existing confirmation remain. Works in ES/EN and small or landscape screens; account for keyboard and safe areas. |
| N07 | Trash / recovery | Priority 2 | Delete moves a note to trash; restore with title, text, color and metadata intact; permanently delete only with confirmation. Exclude deleted notes from active searches; include trash in versioned backups. Define optional retention before implementing automatic purge. |
| N08 | Checklists | Priority 2 | Create and edit text or checklist notes; add/edit/remove/reorder items, check/uncheck, show remaining count, optionally move completed items to bottom. Export readable text and lossless JSON. Preserve existing text notes and old backups. |
| N09 | Rich text | Priority 3 | Evaluate bold, italic, underline and simple lists. Preserve plain-text compatibility and safe rendering; no arbitrary HTML or executable content. |
| N10 | Appearance | Priority 3 | Light/dark/system theme, adjustable writing font size, readable contrast and accessible controls. Preserve note colors where appropriate. |
| N11 | Local reminders | Priority 4 | Optional date and time (later explore recurrence), edit/cancel, notification permission handled gracefully. Android notifications should work when the app is closed, subject to OS limitations; web must describe its limitations. Do not send note content to a server. |
| N12 | Widgets / quick capture | Later evaluation | Native Android widget/shortcut feasibility; quick opening or create-note action; do not expose private note content on lock/home screen by default. |
| N13 | Photo and file attachments | Priority 3 (images first) | Capture a photo with the device camera or select one or more existing images from the gallery/files. Attach to an existing or new note, show thumbnails and allow full-size viewing, remove an attachment with confirmation, and preserve the note when capture/selection is canceled or a write fails. Store attachment bytes locally and make them available offline. Validate size/type and request only necessary permissions. Evaluate other file types (e.g. PDF) in a subsequent iteration. Version backups and individual note transfer to include attachments, with an explicit option to omit images/files for smaller backups; warn before restoring a backup without attachments. |

Statuses reflect the repository and discussions as of 29 December 2026 (Costa Rica). N07–N13 are **proposed**, not shipped or committed to a release. Widgets are a possible enhancement; they are not assumed to exist in the reference app. No automatic account sync, private cloud-backup access, ads, calls, location tracking, passwords/security claims, or AI features are implied. Do not uninstall the original app until migration is verified.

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
| N06 | Editor de pantalla completa | Implementado; prueba física del teclado pendiente | Vista de escritura de borde a borde con título y contenido aprovechando el espacio. Íconos compactos accesibles para volver, elegir color, más acciones y guardar/cerrar. Paleta bajo demanda; fijar, archivar, compartir y eliminar en acciones. Mantener autoguardado, recuperación ante error y confirmaciones. ES/EN, pantallas pequeñas y horizontales, teclado y áreas seguras. |
| N07 | Papelera / recuperación | Prioridad 2 | Eliminar envía a papelera; restaurar conserva título, texto, color y metadatos; eliminación definitiva solo con confirmación. Excluir eliminadas de búsquedas activas e incluir papelera en respaldo versionado. Definir retención antes del borrado automático. |
| N08 | Listas de verificación | Prioridad 2 | Crear/editar notas de texto o listas; agregar, editar, quitar, reordenar y marcar/desmarcar ítems, mostrar pendientes y opción de mover completados al final. Exportar texto legible y JSON íntegro. Conservar notas y respaldos antiguos. |
| N09 | Formato de texto | Prioridad 3 | Evaluar negrita, cursiva, subrayado y listas simples. Mantener compatibilidad con texto plano y renderizado seguro; sin HTML arbitrario o ejecutable. |
| N10 | Apariencia | Prioridad 3 | Tema claro/oscuro/sistema, tamaño de letra ajustable, contraste y controles accesibles. Conservar colores de nota donde aplique. |
| N11 | Recordatorios locales | Prioridad 4 | Fecha y hora opcionales (evaluar recurrencia después), editar/cancelar, gestionar permiso de notificaciones. Android debería notificar con la app cerrada según restricciones del SO; explicar diferencias web. No enviar contenido a servidores. |
| N12 | Widgets / captura rápida | Evaluación posterior | Evaluar widget/atajo nativo Android, apertura rápida o creación de nota; no mostrar contenido privado en pantalla de bloqueo/inicio por defecto. |
| N13 | Fotos y archivos adjuntos | Prioridad 3 (primero imágenes) | Tomar una foto con la cámara del dispositivo o elegir una o varias imágenes existentes de la galería/archivos. Adjuntar a una nota nueva o existente, mostrar miniaturas, abrir en tamaño completo, eliminar adjuntos con confirmación y conservar la nota si se cancela la captura/selección o falla el guardado. Almacenar los archivos localmente y permitir consultarlos sin conexión. Validar tamaño/tipo y solicitar solo los permisos necesarios. Evaluar otros tipos de archivo (p. ej., PDF) en una iteración posterior. Versionar el respaldo y la transferencia individual para incluir adjuntos, con opción explícita de omitir imágenes/archivos para reducir el peso; advertir antes de restaurar un respaldo sin adjuntos. |

Estados fechados al 29 de diciembre de 2026 (Costa Rica). N07–N13 son **propuestas**, no funcionalidades publicadas ni compromisos de fecha. Los widgets son una mejora posible; no se asume que existan en la referencia. No se plantea sincronización automática, acceso a respaldos privados, anuncios, llamadas, ubicación, promesas de seguridad/contraseñas ni funciones de IA. No desinstalar la aplicación original hasta verificar la migración.

### Checklist de ingeniería y entrega

- Ramas por feature y PRs revisables. No modificar main hasta aprobación y CI verde.
- Conservar datos locales, versión y compatibilidad de respaldos; probar datos antiguos antes de cambiar el esquema. Nunca truncar notas silenciosamente.
- Validar flujos normales, inválidos, duplicados, cancelados y almacenamiento lleno. Probar ES/EN, tamaños de pantalla y botón Atrás de Android.
- Probar teclado y menú Compartir en Android físico; compilar no equivale a validar en el teléfono.
- Probar reapertura y uso offline, actualización/restauración; evitar dependencias remotas en ejecución. Configurar firma estable antes de prometer actualizaciones APK sobre la instalación existente.
- Registrar evidencia de pruebas y limitaciones reales.
