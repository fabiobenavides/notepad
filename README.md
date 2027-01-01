# Notepad · Fabesa

[English](#english) | [Español](#español) | [Functional roadmap / Hoja de ruta](docs/roadmap.md)

## English

A small, bilingual, local-first text notepad. Built with HTML, CSS and vanilla JavaScript; Android is packaged with Capacitor. No ads, accounts, backend, AI API, or token costs. The APK runs entirely offline; the web app can also work offline after the service worker has cached the first successful visit.

### Features

- Create, edit and automatically save plain-text notes with an optional title in a full-screen editor. A compact icon toolbar keeps the writing area clear; color and additional actions open only when needed.
- **Notes-first home**: pinned notes and checklists appear before filters and backup tools; the Filters button jumps to controls and Back to notes returns to the collection. The gear beside ES/EN opens Settings.
- **Settings → Appearance**: automatic (system), light or dark theme; four writing font sizes, applied to text, rich text, checklists and read-only note previews. The seven note colors use corresponding dark shades. Changes save immediately on this device; appearance is not included in JSON backups and does not modify note data.
- **Settings → Editor**: choose plain or rich text for new text notes, and ruled lines on/off by default. The setting is off by default; the editor’s More actions → Ruled lines uses the same device preference. Imported/shared and existing notes keep their format; checklists are unchanged. Preferences are excluded from versioned backups.
- Create checklists with **New checklist**. Add, edit, mark/unmark, remove and reorder items; changes save automatically. See completed/total progress and optionally group completed items at the bottom. When grouped, manual reordering is within each group; turning grouping off restores the manual order. Each item has its own ID; repeated and empty item text is allowed (up to 1,000 items, 1,000 characters per item and 200,000 total item characters).
- Color-coded notes, search by title or content, pin important notes, sort by title/creation/edit date, choose list or grid, archive/unarchive and explicitly delete.
- **Photo attachments**: use the camera icon in a note or checklist, take a photo or choose several JPG/PNG/WebP images. Open any photo full-screen, remove it with confirmation, or view it offline (including in Trash). Images are locally optimized to at most 2400 px, stripped of EXIF metadata, and stored in IndexedDB; up to 12 per note, 2 MiB per saved image, 40 MiB total including Trash. Camera capture uses the Android system picker; no broad storage or camera permission is requested.
- Share a note as plain text (copy/paste, device share sheet when available), TXT or app-specific individual JSON.
- Import individual Notepad JSON, preserving color, text, dates and status in a fresh independent copy. Import pasted text or several UTF-8 text files at once.
- Deleted notes go to Trash for 90 days (including archived notes). Restore preserves all note metadata; permanently deleting one or emptying Trash requires confirmation. Expired entries are cleaned on launch/resume and periodically while the app is running, not by a background service when closed. Device time determines expiration.
- Optional rich text: More actions → Rich text on a text note. Bold, italic, underline, strikethrough, bullet/numbered lists and session undo/redo; plain-text clipboard and sharing. Choose Plain text to remove formatting after confirmation. No HTML is imported or rendered from note text.
- Full versioned JSON backup (v4/v5 for notes without photos; v6 with photo transfer) includes notes, Trash with original deletion dates, language and list/grid view; restoring replaces all local data only after explicit confirmation and discards expired Trash entries. Previous v1–v5 full backups are accepted. Full v6 and individual v5 photo JSON include photos by default; uncheck Include images in JSON to export without them. A full restore without photos warns before replacing existing photo notes. Individual JSON imports create fresh note/photo IDs and never replace originals. TXT and shared text omit images. Individual text-note JSON remains v1; checklist JSON uses v2 and rich text JSON uses v3. Plain-text exports use [ ] / [x] markers; single-note imports append instead of replacing.
- Spanish and English interface. The content you write is never translated.

### Import notes from other Android apps

1. In the original notes app, open a note and choose **Share/Send as text**. On Android, select **Notepad** in the system share sheet. Review the received title and text, edit if needed, then choose **Save as new note** or Cancel. Each explicit share adds a separate note; it never overwrites previous notes. This works offline and requests no broad storage permissions.
2. If the sender only exports a file, save it as UTF-8 text using a compatible text editor/file app. Some shared text files have no extension.
3. In Notepad, choose **Import notes**. Paste the content and optionally enter the title, or select one or several UTF-8 files.
4. Review the import and confirm **Import as copies**. Your existing notes remain untouched.

This is a text migration, not a native importer of proprietary/encrypted backups or formatted attachment files. Direct Android sharing supports plain text (ACTION_SEND, text/plain), not a shared binary file or a Google Drive private backup. Digital Notes Studios' **Notepad – Notes and To Do List** (com.ztnstudio.notepad) stores its Google Drive backup in its own private app-data folder; export/share the notes individually instead. Colors, dates, alarms, passwords and formatting from the source app cannot be recovered from plain text. Checklist content is imported as text, not interactive tasks. No automatic access to the source app's storage or account.

### Data and privacy

Note metadata and text are saved in localStorage; photo bytes are in IndexedDB on the current browser or Android WebView. These environments have separate storage. There is no sync, encryption at rest or password lock in this initial version. Exported files are unencrypted; do not store passwords or secrets, and share only with trusted recipients. Back up regularly, especially before uninstalling, clearing browser data or switching devices. The app does not make external requests for note content. Import files are validated before saving. Text-only imports/exports remain limited to 5 MiB (200,000 characters per note body); photo JSON is bounded at approximately 60 MiB. Image bytes are staged before metadata is saved; old image references are never removed before the metadata commit. A failed metadata save rolls back newly staged images when possible. Abrupt termination may leave unreferenced bytes. Storage quota can vary by device. A corrupt or incompatible import never replaces the current data.

### Run web locally

From the repository root, with Python 3:
```sh
python -m http.server 8080
```
Open http://localhost:8080/. For automated checks (Node.js 24 recommended):
```sh
node check.mjs
node attachments.test.mjs
```

For free GitHub Pages, enable **Settings → Pages → Deploy from a branch → main → / (root)**. After deployment, the expected URL is https://fabiobenavides.github.io/notepad/. Install through your browser's install/add-to-home-screen menu. GitHub Pages must be enabled first.

### Generate the Android APK

**Option 1 — GitHub Actions (recommended for normal use and updates).** First follow the [one-time Android release signing setup](docs/android-release-signing.md#english). Open Actions → **Android release APK** → Run workflow → main. Download the `notepad-android-release-v1.0.N` ZIP and extract the signed APK. The same permanent certificate and increasing release version code allow future APK updates without uninstalling. The first transition from a differently signed debug APK still needs a verified backup and one-time reinstall. **Android APK** is the separate debug/PR workflow; its builds are for testing, not this update series.

**Option 2 — local Windows/macOS/Linux.** Install Node.js 24, JDK 21, Android Studio/SDK and the required Android platform. Set JAVA_HOME and ANDROID_HOME.
```sh
cd android-build
npm ci
npm run android:build
```
The APK is `android-build/android/app/build/outputs/apk/debug/app-debug.apk`. The application ID is `dev.fabesa.notepad`. Only allowlisted static runtime files are bundled; no remote server URL is used. This local debug APK is for development only; do not mix debug and permanently signed release APKs. If Android reports a signing conflict, export and verify a full backup **outside the app** before uninstalling.

## Español

Bloc de notas de texto pequeño, bilingüe y local. HTML, CSS y JavaScript puro, empaquetado para Android con Capacitor. Sin publicidad, cuenta, backend, API de IA ni consumo de tokens. El APK funciona sin conexión; la web también puede hacerlo después de que el service worker almacene la primera visita exitosa.

### Funciones

- Crear, editar y guardar automáticamente notas de texto con título opcional en un editor de pantalla completa. La barra de íconos compacta maximiza el espacio de escritura; la paleta de colores y las demás acciones aparecen solo al solicitarlas.
- **Inicio centrado en notas**: las notas y listas fijadas aparecen primero, antes de filtros y respaldos. El botón Filtros lleva a esos controles y Volver a notas regresa a la colección. El engranaje junto a ES/EN abre Configuración.
- **Configuración → Apariencia**: tema automático (sistema), claro u oscuro; cuatro tamaños de letra para texto, texto enriquecido, listas y vistas de lectura. Los siete colores de nota tienen tonos correspondientes en modo oscuro. Los cambios se guardan inmediatamente en este dispositivo; la apariencia no forma parte del respaldo JSON ni modifica los datos de las notas.
- **Configuración → Editor**: elegí texto plano o enriquecido para notas de texto nuevas y renglones por defecto sí/no. Los renglones están desactivados por defecto; Más acciones → Renglones dentro del editor usa la misma preferencia local. No se convierte ninguna nota existente o importada/compartida ni se modifica una lista. Las preferencias no se incluyen en respaldos.
- Crear listas con **Nueva lista**. Agregar, editar, marcar/desmarcar, eliminar y reordenar elementos con guardado automático. Ver el progreso y agrupar opcionalmente los completados al final. Mientras se agrupan, el orden manual es dentro de cada grupo; al desactivar se conserva el orden manual. Cada elemento tiene su ID; se permiten textos repetidos y vacíos (hasta 1.000 elementos, 1.000 caracteres por elemento y 200.000 caracteres en total).
- Colores, búsqueda por título o contenido, fijar notas importantes, ordenar por título/creación/edición, vista de lista o cuadrícula, archivar/desarchivar y eliminar con confirmación.
- **Fotos adjuntas**: usá el ícono de cámara de una nota o lista, tomá una foto o elegí varias imágenes JPG/PNG/WebP. Abrilas a pantalla completa, eliminalas con confirmación o consultalas sin conexión (también en papelera). Se optimizan localmente hasta 2400 px sin metadatos EXIF y se guardan en IndexedDB; hasta 12 por nota, 2 MiB por imagen guardada y 40 MiB en total incluyendo papelera. Android abre el selector del sistema sin pedir permisos amplios de almacenamiento ni cámara.
- Compartir una nota como texto (copiar/pegar, menú de compartir cuando esté disponible), TXT o JSON individual.
- Importar JSON individual de Notepad, conservando color, texto, fechas y estado como copia independiente. Importar texto pegado o varios archivos UTF-8 a la vez.
- Las notas eliminadas pasan a la papelera por 90 días, incluso si estaban archivadas. Restaurar conserva todos los metadatos; eliminar definitivamente o vaciar la papelera requiere confirmación. La limpieza se ejecuta al abrir/reanudar y periódicamente mientras la app funciona, no mediante un servicio en segundo plano cuando está cerrada. El reloj del dispositivo determina el vencimiento.
- Formato de texto opcional: Más acciones → Texto enriquecido en una nota de texto. Negrita, cursiva, subrayado, tachado, viñetas/numeración y deshacer/rehacer durante la sesión. Portapapeles y compartir como texto plano. Elegí Texto simple para quitar formato previa confirmación. No se importa ni interpreta HTML del contenido.
- Respaldo completo JSON versionado (v4/v5 sin fotos; v6 para transferencia de fotos) con notas, papelera con fechas de eliminación originales, idioma y vista de lista/cuadrícula; la restauración reemplaza los datos solo tras confirmación y descarta las entradas vencidas. Se aceptan respaldos completos v1–v5 anteriores. El respaldo v6 y el JSON individual v5 incluyen fotos por defecto; desmarcá Incluir imágenes en el JSON para omitirlas. Restaurar un respaldo sin fotos advierte antes de reemplazar notas con fotos. La importación individual crea identificadores nuevos para notas y fotos. TXT y texto compartido omiten imágenes. El JSON individual de texto mantiene v1, el de listas usa v2 y el enriquecido usa v3; todos agregan copias. La exportación como texto usa marcas [ ] / [x].
- Interfaz en español e inglés. El contenido que escribís no se traduce.

### Importar notas desde otras apps Android

1. En la app original abrí una nota y elegí **Compartir/Enviar como texto**. En Android, seleccioná **Notepad** en el menú de compartir. Revisá el título y contenido recibido, editalos si hace falta y elegí **Guardar como nota nueva** o Cancelar. Cada envío confirmado agrega una nota independiente, nunca reemplaza las anteriores. Funciona sin Internet ni permisos amplios de almacenamiento.
2. Si la app original solo exporta un archivo, guardalo en texto UTF-8 con un editor o administrador de archivos compatible. Algunos archivos compartidos no tienen extensión.
3. En Notepad, elegí **Importar notas**. Pegá el contenido y un título opcional o seleccioná uno o varios archivos UTF-8.
4. Revisá y confirmá **Importar como copias**. Las notas existentes no se reemplazan.

Es una migración de texto, no un importador de respaldos propietarios/cifrados ni de adjuntos con formato. La recepción directa de Android admite texto plano (ACTION_SEND, text/plain), no un archivo binario ni un respaldo privado de Drive. **Bloc de notas – Notas y listas** de Digital Notes Studios (com.ztnstudio.notepad) guarda su respaldo de Google Drive en una carpeta privada de la aplicación; por eso se deben compartir/exportar las notas individualmente. Sus colores, fechas, alarmas, contraseñas y formato no se recuperan del texto plano. El texto original se conserva; las listas se importan como texto, no como tareas interactivas. No accede automáticamente a la cuenta ni almacenamiento de la aplicación original.

### Datos y privacidad

El texto y los metadatos se guardan en localStorage y las fotos en IndexedDB del navegador o WebView de Android; los dos almacenamientos son distintos. Esta versión no tiene sincronización, cifrado en reposo ni bloqueo por contraseña. Los archivos no están cifrados: no guardés contraseñas o secretos y compartí solo con personas de confianza. Hacé respaldos antes de desinstalar, borrar los datos del navegador o cambiar de dispositivo. No se envía contenido de notas a servidores. Los archivos se validan antes de guardar; límite de 5 MiB por archivo de texto/JSON sin fotos y 200.000 caracteres por cuerpo de nota. El JSON con fotos se limita a aproximadamente 60 MiB. Primero se guardan los bytes de las fotos nuevas, luego los metadatos de notas; nunca se borran fotos anteriores antes de guardar el cambio. Si falla, se revierte el guardado de fotos nuevas cuando es posible. Una interrupción inesperada puede dejar bytes sin referencia. La cuota local depende del dispositivo. Un archivo inválido o incompatible no reemplaza los datos.

### Ejecutar la web localmente

Desde la raíz del repositorio, con Python 3:
```sh
python -m http.server 8080
```
Abrí http://localhost:8080/. Para las pruebas (Node.js 24 recomendado):
```sh
node check.mjs
node attachments.test.mjs
```

Para desplegar gratis en GitHub Pages: **Settings → Pages → Deploy from a branch → main → / (root)**. Después del despliegue, la URL esperada es https://fabiobenavides.github.io/notepad/. Podés instalar desde el menú del navegador. Primero hay que habilitar Pages.

### Generar APK Android

**Opción 1 — GitHub Actions (recomendada para uso normal y actualizaciones).** Primero completá la [configuración única de firma permanente de Android](docs/android-release-signing.md#español). Abrí Actions → **Android release APK** → Run workflow → main. Descargá el ZIP `notepad-android-release-v1.0.N` y extraé la APK firmada. Mantener el certificado permanente y aumentar el código de versión permite actualizar sin desinstalar. La transición inicial desde un APK debug con otra firma requiere respaldo verificado y una única reinstalación. **Android APK** es el workflow separado para PR/debug; esas compilaciones son de pruebas, no de esta serie de actualizaciones.

**Opción 2 — local en Windows/macOS/Linux.** Instalá Node.js 24, JDK 21, Android Studio/SDK y la plataforma requerida. Configurá JAVA_HOME y ANDROID_HOME.
```sh
cd android-build
npm ci
npm run android:build
```
El APK aparece en `android-build/android/app/build/outputs/apk/debug/app-debug.apk`. Identificador `dev.fabesa.notepad`. Solo se empaquetan los archivos estáticos permitidos, sin URL remota. Esta APK debug local es únicamente de desarrollo; no mezclés instalaciones debug y release con firma permanente. Si Android detecta un conflicto de firma, exportá y verificá un respaldo **fuera de la aplicación** antes de desinstalar.


## Local note reminders / Recordatorios locales

**English.** In a note or checklist, open **More actions → Reminder**. Choose a future date/time, save, edit, snooze one hour or cancel it. Android requests notification permission; enable it in Android Settings if denied. The APK uses a native, offline, inexact AlarmManager alarm and a receiver. Notification text is generic and tapping opens the note. Pending reminders are reconciled after changes and on launch/resume, and alarms are re-established after reboot or APK update. Battery restrictions may delay reminders; force-stopping the app can suspend them until opened again. The web app shows due/coming reminder dates when open, with no closed-app notifications. Full backup v5 preserves scheduled timestamps and supports older v1–v4 backups; copied individual notes do not silently schedule duplicate reminders. Moving to Trash cancels the alarm; restoring a note only reschedules a future date. No network, account, or external notifications are used. Physical Android notification timing and tap behavior remain release acceptance tests.

**Español.** En una nota o lista, abrí **Más acciones → Recordatorio**. Elegí fecha/hora futuras, guardá, editá, posponé una hora o cancelá. Android solicita permiso para las notificaciones; si lo denegás, activalo en Ajustes. El APK usa una alarma nativa inexacta de AlarmManager y un receptor offline. El aviso es genérico y al tocarlo abre la nota. Los recordatorios se concilian tras los cambios y al abrir/reanudar; las alarmas se restablecen después de reiniciar o actualizar la APK. El ahorro de batería puede retrasar los avisos; forzar la detención puede suspenderlos hasta reabrir. La web muestra las fechas y los vencidos al abrirla, sin avisos cuando está cerrada. El respaldo completo v5 conserva fechas y restaura v1–v4; importar una nota como copia no programa alarmas duplicadas. Mover a la papelera cancela el aviso; restaurar la nota solo reprograma fechas futuras. No usa red, cuentas ni servicios externos. La puntualidad y apertura desde notificaciones en Android físico quedan como pruebas de aceptación.
