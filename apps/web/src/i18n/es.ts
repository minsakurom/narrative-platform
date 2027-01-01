import { continuityTranslations } from "./es-continuity";
import { roleplayTranslations } from "./es-roleplay";

/**
 * Complete Spanish phrase table for the Narrative Platform interface.
 * Keys are English source phrases; values are their Spanish equivalents.
 * Template placeholders ({name}) are interpolated after lookup.
 */
export const esTranslations: Readonly<Record<string, string>> = {
  ...continuityTranslations,
  ...roleplayTranslations,
  Home: "Inicio",
  Studio: "Estudio",
  Observatory: "Observatorio",
  Archive: "Archivo",
  Settings: "Configuración",
  Overview: "Resumen",
  System: "Sistema",
  Worlds: "Mundos",
  Stories: "Historias",
  Characters: "Personajes",
  Locations: "Ubicaciones",
  Timeline: "Línea temporal",
  Events: "Eventos",
  Analysis: "Análisis",
  Simulations: "Simulaciones",
  Library: "Biblioteca",
  Versions: "Versiones",
  Sessions: "Sesiones",
  Appearance: "Apariencia",
  Density: "Densidad",
  Navigation: "Navegación",
  Workspace: "Espacio de trabajo",
  Accessibility: "Accesibilidad",
  "Component reference": "Referencia de componentes",
  "Event history": "Historial de eventos",
  Name: "Nombre",
  Type: "Tipo",
  Status: "Estado",
  Actions: "Acciones",
  Version: "Versión",
  Modified: "Modificado",
  Created: "Creado",
  Canon: "Canon",
  Universe: "Universo",
  Direction: "Dirección",
  Source: "Origen",
  Target: "Destino",
  Sequence: "Secuencia",
  Seq: "Sec",
  Occurred: "Ocurrido",
  Session: "Sesión",
  Related: "Relacionados",
  World: "Mundo",
  Story: "Historia",
  Character: "Personaje",
  Location: "Ubicación",
  Record: "Registro",
  Scope: "Ámbito",
  Details: "Detalles",
  Search: "Buscar",
  Cancel: "Cancelar",
  Close: "Cerrar",
  Retry: "Reintentar",
  Refresh: "Actualizar",
  Edit: "Editar",
  None: "Ninguno",
  Unknown: "Desconocido",
  Standard: "Estándar",
  Large: "Grande",
  Adaptive: "Adaptativa",
  Compact: "Compacta",
  Balanced: "Equilibrada",
  Spacious: "Amplia",
  Active: "Activa",
  Paused: "Pausada",
  Archived: "Archivada",
  Completed: "Completada",
  "Created (session)": "Creada",
  draft: "borrador",
  in_progress: "en progreso",
  completed: "completada",
  archived: "archivada",
  region: "región",
  settlement: "asentamiento",
  building: "edificio",
  room: "sala",
  landmark: "hito",
  other: "otro",
  ally: "aliado",
  rival: "rival",
  family: "familia",
  mentor: "mentor",
  knows: "conocido",
  self: "consigo mismo",
  character: "personaje",
  location: "ubicación",
  story: "historia",
  world: "mundo",
  session: "sesión",
  event: "evento",
  relationship: "relación",
  universe: "universo",
  Directed: "Dirigida",
  Undirected: "No dirigida",
  directed: "dirigida",
  undirected: "no dirigida",
  "World event": "Evento del mundo",
  "Session event": "Evento de sesión",
  "world event": "evento del mundo",
  "session event": "evento de sesión",
  "· world event": "· evento del mundo",
  "· session event": "· evento de sesión",
  "Unknown world": "Mundo desconocido",
  "Unknown universe": "Universo desconocido",
  "Unknown parent": "Ubicación superior desconocida",
  "No description.": "Sin descripción.",
  "No description recorded.": "Sin descripción registrada.",
  "No description yet.": "Aún no hay descripción.",
  "None recorded": "Ninguno registrado",
  "Not set": "Sin definir",
  "Not configured": "Sin configurar",
  "No selection": "Sin selección",
  "Nothing selected": "Nada seleccionado",
  "No records available.": "No hay registros disponibles.",
  "No records match these filters.": "Ningún registro coincide con estos filtros.",
  "No worlds match this filter.": "Ningún mundo coincide con este filtro.",
  "No universes match this filter.": "Ningún universo coincide con este filtro.",
  "No stories match this filter.": "Ninguna historia coincide con este filtro.",
  "No characters match this filter.": "Ningún personaje coincide con este filtro.",
  "No locations match this filter.": "Ninguna ubicación coincide con este filtro.",
  "No relationships match this filter.": "Ninguna relación coincide con este filtro.",
  "No events match this filter.": "Ningún evento coincide con este filtro.",
  "No timeline entries match this filter.":
    "Ninguna entrada de la línea temporal coincide con este filtro.",
  "No sessions match this filter.": "Ninguna sesión coincide con este filtro.",
  "No fixture rows match this filter.": "Ninguna fila de ejemplo coincide con este filtro.",
  "No records recorded.": "No hay registros.",
  "No events stored": "No hay eventos almacenados",
  "No events recorded": "No hay eventos registrados",
  "No events recorded.": "No hay eventos registrados.",
  "No events recorded yet. Runtime and creation operations will appear here.":
    "Aún no hay eventos registrados. Las operaciones de creación y del runtime aparecerán aquí.",
  "No events have been recorded.": "No se ha registrado ningún evento.",
  "No events recorded for this scope yet.": "Aún no hay eventos registrados en este ámbito.",
  "No sessions yet": "Aún no hay sesiones",
  "No sessions in this world": "No hay sesiones en este mundo",
  "No sessions recorded.": "No hay sesiones registradas.",
  "No sessions yet. Sessions are created from the Archive once a world and story exist.":
    "Aún no hay sesiones. Las sesiones se crean desde el Archivo cuando existen un mundo y una historia.",
  "No sessions exist in any world. Select a world and create a session once that world has a story.":
    "No hay sesiones en ningún mundo. Selecciona un mundo y crea una sesión cuando ese mundo tenga una historia.",
  "No stories in this world": "No hay historias en este mundo",
  "No stories recorded.": "No hay historias registradas.",
  "No characters in this world": "No hay personajes en este mundo",
  "No characters recorded.": "No hay personajes registrados.",
  "No locations in this world": "No hay ubicaciones en este mundo",
  "No locations recorded.": "No hay ubicaciones registradas.",
  "No relationships in this world": "No hay relaciones en este mundo",
  "No relationships recorded.": "No hay relaciones registradas.",
  "No connections drawn.": "Sin conexiones dibujadas.",
  "No entities to connect": "No hay entidades que conectar",
  "No stored records": "No hay registros almacenados",
  "No recovery notes reported.": "No se informaron notas de recuperación.",
  "The catalog is empty": "El catálogo está vacío",
  "There are no current records to catalog. Create a universe or world in Studio to begin.":
    "No hay registros actuales para catalogar. Crea un universo o un mundo en el Estudio para empezar.",
  "No universe yet": "Aún no hay universos",
  "No worlds yet": "Aún no hay mundos",
  "No world selected": "Ningún mundo seleccionado",
  "No world selected.": "Ningún mundo seleccionado.",
  "World context": "Contexto del mundo",
  "Workspace world": "Mundo del espacio de trabajo",
  "Workspace world setting": "Ajuste de mundo del espacio de trabajo",
  "Select a world": "Selecciona un mundo",
  "None yet": "Aún ninguno",
  "No environment visited yet in this browser.":
    "Aún no has visitado ningún entorno en este navegador.",
  "Not available": "No disponible",
  "Loading…": "Cargando…",
  "Loading worlds…": "Cargando mundos…",
  "Loading stories…": "Cargando historias…",
  "Loading characters…": "Cargando personajes…",
  "Loading locations…": "Cargando ubicaciones…",
  "Loading sessions…": "Cargando sesiones…",
  "Loading catalog…": "Cargando catálogo…",
  "Loading versions…": "Cargando versiones…",
  "Loading event history…": "Cargando historial de eventos…",
  "Loading events…": "Cargando eventos…",
  "Loading recent events…": "Cargando eventos recientes…",
  "Loading stories for this world…": "Cargando historias de este mundo…",
  "Loading timeline…": "Cargando línea temporal…",
  "Loading records…": "Cargando registros…",
  "Loading records for analysis…": "Cargando registros para el análisis…",
  "Loading relationship graph…": "Cargando grafo de relaciones…",
  "Loading recovery…": "Cargando recuperación…",
  "Loading system information…": "Cargando información del sistema…",
  "Loading reference records…": "Cargando registros de referencia…",
  "Loading reference records.": "Cargando registros de referencia.",
  "Compact loading": "Carga compacta",
  "Skip to main content": "Saltar al contenido principal",
  "Global navigation": "Navegación global",
  Global: "Global",
  "Narrative Platform home": "Inicio de Narrative Platform",
  "Narrative Platform": "Narrative Platform",
  "Narrative Platform · workspace": "Narrative Platform · espacio de trabajo",
  "Entry experience": "Experiencia de entrada",
  "Foundation diagnostics": "Diagnóstico de la base",
  "contracts v": "contratos v",
  "· contracts v": "· contratos v",
  "Refresh workspace and connection": "Actualizar espacio de trabajo y conexión",
  "Refresh workspace": "Actualizar espacio de trabajo",
  "Show inspector": "Mostrar inspector",
  "Hide inspector": "Ocultar inspector",
  "Show activity": "Mostrar actividad",
  "Hide activity": "Ocultar actividad",
  "Close dialog": "Cerrar diálogo",
  "Close inspector": "Cerrar inspector",
  "Close activity panel": "Cerrar panel de actividad",
  "Refresh activity": "Actualizar actividad",
  "Dismiss notification": "Descartar notificación",
  Notifications: "Notificaciones",
  "Something went wrong": "Algo salió mal",
  "Operation failed": "La operación falló",
  "Check the outcome": "Revisa el resultado",
  "Submitting…": "Enviando…",
  "Unexpected client error while submitting the form.":
    "Error inesperado del cliente al enviar el formulario.",
  "Open Studio · Worlds": "Abrir Estudio · Mundos",
  "Open Studio · Stories": "Abrir Estudio · Historias",
  "Open Studio · Characters": "Abrir Estudio · Personajes",
  "Open Archive · Sessions": "Abrir Archivo · Sesiones",
  "Workspace settings": "Ajustes del espacio de trabajo",
  "Choose a world in the workspace selector, or create a universe and world in Studio first.":
    "Elige un mundo en el selector del espacio de trabajo o crea primero un universo y un mundo en el Estudio.",
  "No world selected in this scope": "Ningún mundo seleccionado en este ámbito",
  "System status": "Estado del sistema",
  "System information": "Información del sistema",
  "System information unavailable": "Información del sistema no disponible",
  "Runtime and capabilities": "Runtime y capacidades",
  "Backend connection": "Conexión con el backend",
  "Backend URL": "URL del backend",
  "Backend version": "Versión del backend",
  Application: "Aplicación",
  "Application id": "ID de la aplicación",
  "Application identity": "Identidad de la aplicación",
  "Health status": "Estado de salud",
  "Last checked": "Última comprobación",
  "Server timestamp": "Marca de tiempo del servidor",
  "Refresh status": "Actualizar estado",
  "Fetched from": "Obtenido de",
  "Pending backend response": "Esperando respuesta del backend",
  "through the shared API client and validated against shared contracts.":
    "a través del cliente API compartido y validado con los contratos compartidos.",
  "Original foundation view: application identity, backend connection, health timestamp and contract validation. Kept intact for compatibility.":
    "Vista original de la base: identidad de la aplicación, conexión con el backend, marca de tiempo de salud y validación de contratos. Se conserva intacta por compatibilidad.",
  "Runtime, environment and backend capabilities reported by GET /api/v1/system/info. Planned capabilities are shown as planned rather than hidden.":
    "Capacidades de runtime, entorno y backend informadas por GET /api/v1/system/info. Las capacidades planificadas se muestran como planificadas en lugar de ocultarse.",
  "Backend connection failed": "Falló la conexión con el backend",
  "Retry connection": "Reintentar conexión",
  "Error code": "Código de error",
  "Error kind": "Tipo de error",
  "HTTP status": "Estado HTTP",
  "Request ID": "ID de solicitud",
  "Contacting the backend and validating shared contracts…":
    "Contactando con el backend y validando los contratos compartidos…",
  "Connecting…": "Conectando…",
  Connected: "Conectado",
  Disconnected: "Desconectado",
  Checking: "Comprobando",
  "Connection error": "Error de conexión",
  "Invalid web configuration": "Configuración web no válida",
  "Check VITE_API_BASE_URL and VITE_API_TIMEOUT_MS, then rebuild or restart the web application.":
    "Revisa VITE_API_BASE_URL y VITE_API_TIMEOUT_MS, después reconstruye o reinicia la aplicación web.",
  Configuration: "Configuración",
  "World containers for canon, stories and simulation.":
    "Contenedores de mundo para canon, historias y simulación.",
  "Narrative arcs organized inside the selected world.":
    "Arcos narrativos organizados dentro del mundo seleccionado.",
  "Actors with personality profiles and current state.":
    "Actores con perfiles de personalidad y estado actual.",
  "Places and hierarchy inside the selected world.":
    "Lugares y jerarquía dentro del mundo seleccionado.",
  "Connection graph and relationship records in the selected world.":
    "Grafo de conexiones y registros de relaciones en el mundo seleccionado.",
  "Recorded events ordered by occurrence time.":
    "Eventos registrados ordenados por hora de ocurrencia.",
  "Immutable event records with payloads and sequence numbers.":
    "Registros de eventos inmutables con cargas útiles y números de secuencia.",
  "Descriptive counts derived from the records loaded in this view.":
    "Recuentos descriptivos derivados de los registros cargados en esta vista.",
  "Session runtime state and lifecycle operations.":
    "Estado de runtime de las sesiones y operaciones de ciclo de vida.",
  "Complete catalog of universes, worlds, stories and entities.":
    "Catálogo completo de universos, mundos, historias y entidades.",
  "Current version numbers for stored records. Revision history is not available.":
    "Números de versión actuales de los registros almacenados. El historial de revisiones no está disponible.",
  "Immutable event log retained by the runtime.":
    "Registro inmutable de eventos conservado por el runtime.",
  "Session records, recovery view and interaction controls.":
    "Registros de sesiones, vista de recuperación y controles de interacción.",
  "Typography size and approved palette.": "Tamaño de tipografía y paleta aprobada.",
  "Per-environment density for Studio, Observatory and Archive.":
    "Densidad por entorno para Estudio, Observatorio y Archivo.",
  "Global navigation rail style.": "Estilo de la barra de navegación global.",
  "Context behavior and stored preferences.":
    "Comportamiento del contexto y preferencias guardadas.",
  "Motion and focus visibility.": "Movimiento y visibilidad del foco.",
  "Live reference of the implemented VIS-001 components.":
    "Referencia viva de los componentes VIS-001 implementados.",
  "Orientation, recent workspaces and entry points into each environment.":
    "Orientación, espacios de trabajo recientes y accesos a cada entorno.",
  "Create and construct worlds, stories, characters and locations.":
    "Crea y construye mundos, historias, personajes y ubicaciones.",
  "Inspect relationships, timeline, events and derived analysis.":
    "Inspecciona relaciones, línea temporal, eventos y análisis derivados.",
  "Consult the catalog, current versions, event history and sessions.":
    "Consulta el catálogo, las versiones actuales, el historial de eventos y las sesiones.",
  "Functional appearance, density, navigation, workspace and accessibility options.":
    "Opciones funcionales de apariencia, densidad, navegación, espacio de trabajo y accesibilidad.",
  "Settings · Workspace": "Configuración · Espacio de trabajo",
  "Settings · Reference": "Configuración · Referencia",
  "Appearance options": "Opciones de apariencia",
  "Density options": "Opciones de densidad",
  "Navigation options": "Opciones de navegación",
  "Workspace options": "Opciones de espacio de trabajo",
  "Accessibility options": "Opciones de accesibilidad",
  "Interface palette": "Paleta de la interfaz",
  "Interface language": "Idioma de la interfaz",
  Language: "Idioma",
  Obsidian: "Obsidian",
  Basalt: "Basalt",
  Umber: "Umber",
  Tide: "Tide",
  "Default VIS-001 mineral dark: obsidian, ivory, bronze, sage and terracotta.":
    "Oscuro mineral VIS-001 por defecto: obsidiana, marfil, bronce, salvia y terracota.",
  "Cool basalt surfaces with pale lichen grey and warm brass accents.":
    "Superficies de basalto frío con gris liquen pálido y acentos de latón cálido.",
  "Warm umber and olive surfaces with sand and bronze highlights.":
    "Superficies de umbra cálida y oliva con reflejos de arena y bronce.",
  "Deep petrol surfaces with shell white, driftwood and sea-glass accents.":
    "Superficies de petróleo profundo con blanco concha, madera de deriva y acentos de vidrio marino.",
  "Obsidian is the default VIS-001 palette. Alternate presets restyle the same semantic tokens; they never change stored records or eliminate contrast requirements.":
    "Obsidian es la paleta VIS-001 por defecto. Los ajustes alternativos reestilizan los mismos tokens semánticos; nunca cambian los registros guardados ni eliminan los requisitos de contraste.",
  "Changes every interface label, route, dialog, status and toast immediately. The choice persists in this browser with the other preferences.":
    "Cambia al instante todas las etiquetas, rutas, diálogos, estados y avisos de la interfaz. La elección se conserva en este navegador junto con las demás preferencias.",
  "English interface (default).": "Interfaz en inglés (por defecto).",
  "The approved mineral palette and typography system. Appearance options are functional and apply immediately.":
    "El sistema de tipografía y paleta mineral aprobado. Las opciones de apariencia son funcionales y se aplican al instante.",
  "Typography size": "Tamaño de la tipografía",
  "Interface text size": "Tamaño del texto de la interfaz",
  "Text size": "Tamaño del texto",
  "Base sizes for the approved density tokens.":
    "Tamaños base para los tokens de densidad aprobados.",
  "Increases body and label sizes while preserving layout density.":
    "Aumenta el tamaño del cuerpo y las etiquetas conservando la densidad del diseño.",
  "Approved palette": "Paleta aprobada",
  "Obsidian is the live default theme; the raw values below document the foundation palette. Alternate presets restyle semantic tokens while keeping this reference unchanged.":
    "Obsidian es el tema predeterminado activo; los valores sin procesar de abajo documentan la paleta fundacional. Los ajustes alternativos reestilizan los tokens semánticos y mantienen esta referencia sin cambios.",
  "Typography specimens": "Muestras tipográficas",
  Typography: "Tipografía",
  "Interface · Manrope": "Interfaz · Manrope",
  "Editorial · Literata": "Editorial · Literata",
  "Technical · IBM Plex Mono": "Técnica · IBM Plex Mono",
  "Navigation, controls and structure. Words stay out of the way of the work.":
    "Navegación, controles y estructura. Las palabras no estorban al trabajo.",
  "Every world carries its own memory, waiting to be read closely.":
    "Cada mundo guarda su propia memoria, esperando ser leído con atención.",
  "All three families are licensed under the SIL Open Font License. Font binaries are not bundled in this build; the interface uses the local fallback stacks above and never blocks rendering on a remote font request.":
    "Las tres familias tienen licencia SIL Open Font License. Los binarios de fuentes no se incluyen en esta compilación; la interfaz usa las pilas locales de respaldo anteriores y nunca bloquea el renderizado por una solicitud remota de fuentes.",
  "Density is configured per working environment rather than forced globally. Each environment keeps its own spacing, control height and table rhythm.":
    "La densidad se configura por entorno de trabajo en lugar de forzarse globalmente. Cada entorno conserva su propio espaciado, altura de controles y ritmo de tablas.",
  "Studio density": "Densidad del Estudio",
  "Observatory density": "Densidad del Observatorio",
  "Archive density": "Densidad del Archivo",
  "Studio density options": "Opciones de densidad del Estudio",
  "Observatory density options": "Opciones de densidad del Observatorio",
  "Archive density options": "Opciones de densidad del Archivo",
  "Applied to world, story, character and location lists and their dialogs.":
    "Se aplica a las listas de mundos, historias, personajes y ubicaciones y a sus diálogos.",
  "Applied to the relationship table, timeline, events and analysis.":
    "Se aplica a la tabla de relaciones, la línea temporal, los eventos y el análisis.",
  "Applied to the catalog tabs, version catalog, event history and sessions.":
    "Se aplica a las pestañas del catálogo, el catálogo de versiones, el historial de eventos y las sesiones.",
  "Tighter rows and controls for scanning long lists and dense records.":
    "Filas y controles más ajustados para revisar listas largas y registros densos.",
  "Default rhythm: comfortable reading without wasting vertical space.":
    "Ritmo predeterminado: lectura cómoda sin desperdiciar espacio vertical.",
  "Larger controls and more whitespace for deliberate review sessions.":
    "Controles más grandes y más espacio en blanco para sesiones de revisión pausada.",
  "Preview record": "Registro de vista previa",
  "Secondary row in the same environment tokens":
    "Fila secundaria con los mismos tokens del entorno",
  "The shared shell keeps global navigation, contextual section navigation and the workspace world selector consistent across environments.":
    "La carcasa compartida mantiene coherentes la navegación global, la navegación contextual de secciones y el selector de mundo del espacio de trabajo en todos los entornos.",
  "Global rail style": "Estilo de la barra global",
  "Adaptive is the default full rail with labels. Compact narrows the rail and keeps labels visible at smaller size. Below 900px the rail becomes a bottom bar regardless of this setting.":
    "Adaptativa es la barra completa predeterminada con etiquetas. Compacta estrecha la barra y mantiene las etiquetas visibles en tamaño menor. Por debajo de 900px la barra pasa a ser inferior independientemente de este ajuste.",
  "Full-width rail with icons, labels and foundation links.":
    "Barra de ancho completo con iconos, etiquetas y enlaces de la base.",
  "Narrower rail for more horizontal content space.":
    "Barra más estrecha para disponer de más espacio horizontal para el contenido.",
  "Contextual navigation changes with the active environment and all sections are real routes. Switching environments preserves the selected world and each environment remembers its last visited section; it never triggers narrative operations.":
    "La navegación contextual cambia con el entorno activo y todas las secciones son rutas reales. Cambiar de entorno conserva el mundo seleccionado y cada entorno recuerda su última sección visitada; nunca desencadena operaciones narrativas.",
  "Workspace context": "Contexto del espacio de trabajo",
  "Workspace context is limited to what is useful: the selected world, last section per environment and optional restore-on-launch behavior.":
    "El contexto del espacio de trabajo se limita a lo útil: el mundo seleccionado, la última sección por entorno y el comportamiento opcional de restaurar al iniciar.",
  "Active context": "Contexto activo",
  "Selected world": "Mundo seleccionado",
  "Last environment": "Último entorno",
  "Last sections": "Últimas secciones",
  "No world is selected. Studio and Observatory sections ask for a world; Archive works across all worlds.":
    "No hay ningún mundo seleccionado. Las secciones del Estudio y del Observatorio piden un mundo; el Archivo funciona en todos los mundos.",
  "Clear world context": "Limpiar contexto del mundo",
  "World context cleared": "Contexto del mundo limpiado",
  "Workspace preferences": "Preferencias del espacio de trabajo",
  Behavior: "Comportamiento",
  "Restore last environment on launch": "Restaurar el último entorno al iniciar",
  "When the application opens without a route, return to the last visited environment and section instead of Home. Default is off so Home remains the deliberate entry experience.":
    "Cuando la aplicación se abre sin una ruta, vuelve al último entorno y sección visitados en lugar de Inicio. Por defecto está desactivado para que Inicio siga siendo la entrada deliberada.",
  "Reset preferences to defaults": "Restablecer preferencias predeterminadas",
  "Preferences reset": "Preferencias restablecidas",
  "Appearance, density, navigation and accessibility are back to defaults.":
    "Apariencia, densidad, navegación y accesibilidad han vuelto a los valores predeterminados.",
  "Preferences are stored in this browser's localStorage. Nothing is sent to the backend, and clearing browser storage restores defaults.":
    "Las preferencias se guardan en el localStorage de este navegador. No se envía nada al backend y borrar el almacenamiento del navegador restaura los valores predeterminados.",
  "Accessibility preferences apply immediately and persist locally. The operating-system reduced-motion preference is always respected.":
    "Las preferencias de accesibilidad se aplican al instante y se conservan localmente. Siempre se respeta la preferencia de movimiento reducido del sistema operativo.",
  Motion: "Movimiento",
  "Reduced disables transitions and animations, including panel and toast entrances. The CSS prefers-reduced-motion media query independently enforces the same behavior.":
    "Reducido desactiva transiciones y animaciones, incluida la entrada de paneles y avisos. La consulta de medios prefers-reduced-motion de CSS aplica el mismo comportamiento de forma independiente.",
  "Follow system": "Seguir al sistema",
  "Short functional transitions are allowed unless the OS requests reduced motion.":
    "Se permiten transiciones funcionales breves salvo que el sistema operativo solicite movimiento reducido.",
  "Reduced motion": "Movimiento reducido",
  "Transitions and animations are suppressed in the application.":
    "Las transiciones y animaciones se suprimen en la aplicación.",
  "Stronger focus indicator": "Indicador de foco más fuerte",
  "Widens the visible focus outline and adds a high-contrast halo on every interactive element. Focus outlines are always shown for keyboard navigation.":
    "Amplía el contorno de foco visible y añade un halo de alto contraste en cada elemento interactivo. Los contornos de foco siempre se muestran para la navegación con teclado.",
  "Keyboard support: skip link to main content, native links and buttons, roving tab focus in tabs, arrow navigation in menus, Escape to close dialogs, menus and environment panels, and focus trapping inside dialogs.":
    "Soporte de teclado: enlace para saltar al contenido principal, enlaces y botones nativos, foco itinerante en pestañas, navegación con flechas en menús, Escape para cerrar diálogos, menús y paneles del entorno, y foco atrapado dentro de los diálogos.",
  "Creative Studio": "Estudio Creativo",
  "World Archive": "Archivo de Mundos",
  Construct: "Construir",
  Analyze: "Analizar",
  Preserve: "Preservar",
  "Construct narrative worlds": "Construir mundos narrativos",
  "Create and shape universes, worlds, stories, characters and locations. Selection opens the entity inspector.":
    "Crea y da forma a universos, mundos, historias, personajes y ubicaciones. Al seleccionar se abre el inspector de la entidad.",
  "Read the relationship graph, timeline, events and descriptive analysis derived from the stored records.":
    "Lee el grafo de relaciones, la línea temporal, los eventos y el análisis descriptivo derivado de los registros guardados.",
  "Consult the catalog, current version numbers, immutable event history and session recovery.":
    "Consulta el catálogo, los números de versión actuales, el historial inmutable de eventos y la recuperación de sesiones.",
  "One structured place for narrative worlds: construct in the Studio, observe in the Observatory and preserve in the Archive. Every view reads the live platform API.":
    "Un lugar estructurado para mundos narrativos: construye en el Estudio, observa en el Observatorio y preserva en el Archivo. Cada vista lee la API activa de la plataforma.",
  "Open Studio": "Abrir Estudio",
  "Open Observatory": "Abrir Observatorio",
  "Open Archive": "Abrir Archivo",
  "Unavailable until connected": "No disponible hasta que haya conexión",
  "Worlds persist.": "Los mundos persisten.",
  "Perspectives change.": "Las perspectivas cambian.",
  "Contacting the Narrative Platform backend…": "Contactando con el backend de Narrative Platform…",
  "Three perspectives, one shell": "Tres perspectivas, una carcasa",
  "Choose how to work": "Elige cómo trabajar",
  Enter: "Entrar en",
  "Current workspace context": "Contexto actual del espacio de trabajo",
  "Continue working in": "Seguir trabajando en",
  "This world has no description yet. Add one from the Studio.":
    "Este mundo aún no tiene descripción. Añade una desde el Estudio.",
  "· created": "· creado",
  "· modified": "· modificado",
  "· record v": "· registro v",
  "Stored in the platform": "Almacenado en la plataforma",
  "Recent worlds": "Mundos recientes",
  Current: "Actual",
  "Create a universe and a world in Studio to begin building canon, characters and sessions. Nothing is pre-filled: this space stays empty until real records exist.":
    "Crea un universo y un mundo en el Estudio para empezar a construir canon, personajes y sesiones. Nada está precargado: este espacio permanece vacío hasta que existan registros reales.",
  "Create a world in Studio": "Crear un mundo en el Estudio",
  "Showing the first": "Mostrando los primeros",
  "stored worlds. Pagination beyond this page is not available in this view.":
    "mundos almacenados. La paginación más allá de esta página no está disponible en esta vista.",
  of: "de",
  worlds: "mundos",
  universes: "universos",
  "From the event log": "Del registro de eventos",
  "Relevant activity": "Actividad relevante",
  "Activity unavailable": "Actividad no disponible",
  Latest: "Últimos",
  "events (first fetched page, newest first).":
    "eventos (primera página obtenida, más recientes primero).",
  "Runtime sessions": "Sesiones del runtime",
  "Recent sessions": "Sesiones recientes",
  "Sessions unavailable": "Sesiones no disponibles",
  "Runtime sessions are listed here": "Las sesiones del runtime se listan aquí",
  "Last environment visited:": "Último entorno visitado:",
  "Studio · Construct": "Estudio · Construir",
  "Worlds hold canon, stories, characters, locations and sessions. They belong to a universe; create a universe first, then a world.":
    "Los mundos contienen canon, historias, personajes, ubicaciones y sesiones. Pertenecen a un universo; crea primero un universo y después un mundo.",
  "New universe": "Nuevo universo",
  "New world": "Nuevo mundo",
  "Every world belongs to a universe. Create the first universe to unlock world creation.":
    "Cada mundo pertenece a un universo. Crea el primer universo para desbloquear la creación de mundos.",
  "The universe exists but contains no worlds. Create the first world and it becomes available to Studio and the workspace selector.":
    "El universo existe pero no contiene mundos. Crea el primer mundo y estará disponible en el Estudio y en el selector del espacio de trabajo.",
  "Search worlds": "Buscar mundos",
  "Filter by world, universe or description": "Filtrar por mundo, universo o descripción",
  "Stored worlds": "Mundos almacenados",
  "world(s) · v": "mundo(s) · v",
  "world(s) loaded. Select a row to inspect its stored fields.":
    "mundo(s) cargados. Selecciona una fila para inspeccionar sus campos guardados.",
  "Showing the first {n} of {m} stored worlds. Additional pages are not loaded by this view.":
    "Mostrando los primeros {n} de {m} mundos almacenados. Esta vista no carga páginas adicionales.",
  "Show more": "Mostrar más",
  "Universe archived": "Universo archivado",
  "Universe created": "Universo creado",
  "Universe updated": "Universo actualizado",
  "World archived": "Mundo archivado",
  "World created": "Mundo creado",
  "World updated": "Mundo actualizado",
  "New universe dialog": "Diálogo de nuevo universo",
  "New world dialog": "Diálogo de nuevo mundo",
  "Create universe": "Crear universo",
  "Create world": "Crear mundo",
  "Universe name": "Nombre del universo",
  "World name": "Nombre del mundo",
  Description: "Descripción",
  "Metadata (JSON object)": "Metadatos (objeto JSON)",
  "A universe groups worlds under one narrative container.":
    "Un universo agrupa mundos bajo un contenedor narrativo.",
  "A universe name is required.": "Se requiere un nombre de universo.",
  "A world name is required.": "Se requiere un nombre de mundo.",
  "Metadata must be a valid JSON object.": "Los metadatos deben ser un objeto JSON válido.",
  "Worlds persist in the workspace": "Los mundos persisten en el espacio de trabajo",
  "Record version": "Versión del registro",
  "Canon version": "Versión de canon",
  "Canon version must be a positive whole number.":
    "La versión de canon debe ser un número entero positivo.",
  "A world is created inside a universe.": "Un mundo se crea dentro de un universo.",
  "Create at least one universe before creating a world.":
    "Crea al menos un universo antes de crear un mundo.",
  "The new world is selected as the workspace context on success.":
    "El nuevo mundo se selecciona como contexto del espacio de trabajo al completarse.",
  "Select a record in the list": "Selecciona un registro de la lista",
  "Select a world, story, character or location from the current list. The inspector shows its stored fields, version and metadata.":
    "Selecciona un mundo, historia, personaje o ubicación de la lista actual. El inspector muestra sus campos guardados, versión y metadatos.",
  "Studio activity": "Actividad del Estudio",
  "Select a universe.": "Selecciona un universo.",
  "Stories are stored in the selected world.":
    "Las historias se almacenan en el mundo seleccionado.",
  "Stories organize narrative arcs inside the selected world. Status reflects the stored story record.":
    "Las historias organizan arcos narrativos dentro del mundo seleccionado. El estado refleja el registro guardado de la historia.",
  "New story": "Nueva historia",
  "Create story": "Crear historia",
  "Create the first story to group sessions and narrative arcs under this world.":
    "Crea la primera historia para agrupar sesiones y arcos narrativos bajo este mundo.",
  "Story created": "Historia creada",
  "Story updated": "Historia actualizada",
  "Story archived": "Historia archivada",
  "Search stories": "Buscar historias",
  "Filter by name, description or status": "Filtrar por nombre, descripción o estado",
  "Stories unavailable": "Historias no disponibles",
  "Stories in the selected world": "Historias en el mundo seleccionado",
  "A story name is required.": "Se requiere un nombre de historia.",
  "Story name": "Nombre de la historia",
  "Story created in the selected world.": "Historia creada en el mundo seleccionado.",
  "Characters belong to the selected world and carry a personality profile, attributes and current state.":
    "Los personajes pertenecen al mundo seleccionado y tienen un perfil de personalidad, atributos y estado actual.",
  "New character": "Nuevo personaje",
  "Create character": "Crear personaje",
  "Create the first character to begin building the cast of this world.":
    "Crea el primer personaje para empezar a formar el reparto de este mundo.",
  "Character created": "Personaje creado",
  "Character updated": "Personaje actualizado",
  "Character archived": "Personaje archivado",
  "Search characters": "Buscar personajes",
  "Filter by name, description or state": "Filtrar por nombre, descripción o estado",
  "Characters unavailable": "Personajes no disponibles",
  "Characters in the selected world": "Personajes en el mundo seleccionado",
  "A character name is required.": "Se requiere un nombre de personaje.",
  "An initial state label is required.": "Se requiere una etiqueta de estado inicial.",
  "A current state label is required.": "Se requiere una etiqueta de estado actual.",
  "Character name": "Nombre del personaje",
  "Initial state": "Estado inicial",
  "Current state": "Estado actual",
  "Stored as the character's current state status.":
    "Se guarda como el estado actual del personaje.",
  "Personality traits (comma separated)": "Rasgos de personalidad (separados por comas)",
  "Conditions (comma separated)": "Condiciones (separadas por comas)",
  Temperament: "Temperamento",
  "Personality traits, attributes and conditions start empty and are shown in the inspector.":
    "Los rasgos de personalidad, atributos y condiciones empiezan vacíos y se muestran en el inspector.",
  "Locations are stored in the selected world.":
    "Las ubicaciones se almacenan en el mundo seleccionado.",
  "Locations describe places within the selected world and may reference a parent location.":
    "Las ubicaciones describen lugares dentro del mundo seleccionado y pueden referenciar una ubicación superior.",
  "New location": "Nueva ubicación",
  "Create location": "Crear ubicación",
  "Create regions, settlements, buildings, rooms or landmarks for this world.":
    "Crea regiones, asentamientos, edificios, salas o hitos para este mundo.",
  "Location created": "Ubicación creada",
  "Location updated": "Ubicación actualizada",
  "Location archived": "Ubicación archivada",
  "Search locations": "Buscar ubicaciones",
  "Filter by name, description or type": "Filtrar por nombre, descripción o tipo",
  "Locations unavailable": "Ubicaciones no disponibles",
  "Locations in the selected world": "Ubicaciones en el mundo seleccionado",
  "A location name is required.": "Se requiere un nombre de ubicación.",
  "Location name": "Nombre de la ubicación",
  "Location type": "Tipo de ubicación",
  "Parent location": "Ubicación superior",
  "None (top level)": "Ninguna (nivel superior)",
  "Edit universe": "Editar universo",
  "Edit world": "Editar mundo",
  "Edit story": "Editar historia",
  "Edit character": "Editar personaje",
  "Edit location": "Editar ubicación",
  "Edit relationship": "Editar relación",
  "Save changes": "Guardar cambios",
  "Stored record v": "Registro almacenado v",
  "Saving uses expectedVersion so concurrent changes are rejected.":
    "Al guardar se usa expectedVersion, por lo que se rechazan los cambios concurrentes.",
  "The universe assignment is immutable in the backend contract.":
    "La asignación de universo es inmutable en el contrato del backend.",
  "Comma-separated lists are trimmed and de-duplicated.":
    "Las listas separadas por comas se recortan y se deduplican.",
  "A location cannot be its own parent or create a cycle.":
    "Una ubicación no puede ser su propia superior ni crear un ciclo.",
  "Attributes (JSON object)": "Atributos (objeto JSON)",
  "Attributes must be a valid JSON object.": "Los atributos deben ser un objeto JSON válido.",
  "Directed relation": "Relación dirigida",
  "Undirected relation": "Relación no dirigida",
  "Stored record v{version}. Type, direction and endpoints are fixed by the domain contract; attributes and metadata can be updated.":
    "Registro almacenado v{version}. El tipo, la dirección y los extremos están fijados por el contrato de dominio; los atributos y metadatos se pueden actualizar.",
  "Archive {kind}": "Archivar {kind}",
  "Archive record": "Archivar registro",
  'Archive "{name}"? Archived records are preserved and excluded from active lists and selections. This action cannot be undone through the current API.':
    '¿Archivar "{name}"? Los registros archivados se conservan y se excluyen de las listas y selecciones activas. Esta acción no se puede deshacer con la API actual.',
  "Preserved, not deleted": "Conservado, no eliminado",
  "The record keeps its stored fields and event history, but archived entities reject further edits and archived worlds or stories reject new child records.":
    "El registro conserva sus campos guardados y su historial de eventos, pero las entidades archivadas rechazan más ediciones y los mundos o historias archivados rechazan nuevos registros hijos.",
  "Outcome unknown": "Resultado desconocido",
  "Committed with publication failure": "Confirmado con fallo de publicación",
  "Action rejected.": "Acción rechazada.",
  "State persisted; publication pending.": "Estado persistido; publicación pendiente.",
  "Stored state confirmed.": "Estado guardado confirmado.",
  "The request was rejected by the platform API. Retry is available.":
    "La API de la plataforma rechazó la solicitud. El reintento está disponible.",
  "The request may or may not have been committed. Refresh before retrying.":
    "Es posible que la solicitud se haya confirmado o no. Actualiza antes de reintentar.",
  "State and events were committed, but publication did not fully complete.":
    "El estado y los eventos se confirmaron, pero la publicación no se completó del todo.",
  "State was persisted; publication did not complete. Recovery has been refreshed.":
    "El estado se persistió; la publicación no se completó. Se actualizó la recuperación.",
  "The command may or may not have been committed. Recovery and the list were refreshed.":
    "Es posible que el comando se haya confirmado o no. Se actualizaron la recuperación y la lista.",
  "Command rejected": "Comando rechazado",
  "Request was cancelled.": "La solicitud fue cancelada.",
  "Unexpected error": "Error inesperado",
  "Unexpected error while contacting the backend": "Error inesperado al contactar con el backend",
  "Domain code": "Código de dominio",
  "Runtime code": "Código de runtime",
  "Universe name is required.": "Se requiere un nombre de universo.",
  "World name is required.": "Se requiere un nombre de mundo.",
  "Story name is required.": "Se requiere un nombre de historia.",
  "Character name is required.": "Se requiere un nombre de personaje.",
  "Location name is required.": "Se requiere un nombre de ubicación.",
  "Outcome unknown — the request may or may not have been committed. Refresh and check existing records before retrying.":
    "Resultado desconocido: es posible que la solicitud se haya confirmado o no. Actualiza y revisa los registros existentes antes de reintentar.",
  "Committed with publication failure — state was persisted, but publication did not complete.":
    "Confirmado con fallo de publicación: el estado se persistió, pero la publicación no se completó.",
  "Observatory · Analyze": "Observatorio · Analizar",
  Relationships: "Relaciones",
  "The graph and table are built from stored relationship records, connected characters and locations in the selected world.":
    "El grafo y la tabla se construyen a partir de los registros de relaciones, personajes y ubicaciones conectados en el mundo seleccionado.",
  "New relationship": "Nueva relación",
  "Create relationship": "Crear relación",
  "Relationships connect existing characters and locations. Create entities in Studio, then connect them here.":
    "Las relaciones conectan personajes y ubicaciones existentes. Crea entidades en el Estudio y conéctalas aquí.",
  "Relationships unavailable": "Relaciones no disponibles",
  "Search relationships": "Buscar relaciones",
  "Filter by type or entity name": "Filtrar por tipo o nombre de entidad",
  "Stored relationships in the selected world": "Relaciones almacenadas en el mundo seleccionado",
  "Relationship created": "Relación creada",
  "Relationship updated": "Relación actualizada",
  "Relationship archived": "Relación archivada",
  "Direction and allowed entity types are defined by the domain model and enforced by the backend.":
    "La dirección y los tipos de entidad permitidos los define el modelo de dominio y los aplica el backend.",
  "Create at least one character or location in Studio before creating a relationship.":
    "Crea al menos un personaje o ubicación en el Estudio antes de crear una relación.",
  "Relationship type": "Tipo de relación",
  "Source entity": "Entidad de origen",
  "Target entity": "Entidad de destino",
  "Select both a source and a target entity.":
    "Selecciona una entidad de origen y otra de destino.",
  "Relationships link existing characters and locations in the selected world. The backend validates allowed source and target types for each relationship type.":
    "Las relaciones vinculan personajes y ubicaciones existentes en el mundo seleccionado. El backend valida los tipos de origen y destino permitidos para cada tipo de relación.",
  "Arrowheads mark directed relation types.":
    "Las puntas de flecha marcan los tipos de relación dirigidos.",
  "Relationship graph": "Grafo de relaciones",
  Entities: "Entidades",
  "Characters by current state": "Personajes por estado actual",
  "Relationships by type": "Relaciones por tipo",
  "Recorded events in the selected world ordered by occurrence time, newest first. Times come from the immutable event log.":
    "Eventos registrados en el mundo seleccionado ordenados por hora de ocurrencia, los más recientes primero. Las horas provienen del registro inmutable de eventos.",
  "Search timeline": "Buscar en la línea temporal",
  "Filter by event type or payload text": "Filtrar por tipo de evento o texto de carga útil",
  "Timeline unavailable": "Línea temporal no disponible",
  "Event type": "Tipo de evento",
  "Immutable event records for the selected world. Events can be appended and read through the API, but never modified or deleted.":
    "Registros de eventos inmutables para el mundo seleccionado. Los eventos se pueden añadir y leer mediante la API, pero nunca modificar ni eliminar.",
  "Search events": "Buscar eventos",
  "Filter by type, sequence or payload text": "Filtrar por tipo, secuencia o texto de carga útil",
  "Events unavailable": "Eventos no disponibles",
  "Immutable events in the selected world": "Eventos inmutables en el mundo seleccionado",
  "Events are immutable. The API rejects updates and deletions with a conflict error.":
    "Los eventos son inmutables. La API rechaza actualizaciones y eliminaciones con un error de conflicto.",
  "events in the first fetched page.": "eventos en la primera página obtenida.",
  "Event stream unavailable": "Flujo de eventos no disponible",
  "Descriptive analysis computed in the browser from the records returned by the platform API. It is not a server-side analytics engine and makes no causal claims.":
    "Análisis descriptivo calculado en el navegador a partir de los registros devueltos por la API de la plataforma. No es un motor de analítica del servidor y no hace afirmaciones causales.",
  "Derived, partial dataset": "Conjunto de datos derivado y parcial",
  "Counts are computed from up to the first 100 records per collection for this world.":
    "Los recuentos se calculan con hasta los primeros 100 registros por colección de este mundo.",
  "At least one collection has more records than were loaded, so these numbers are partial.":
    "Al menos una colección tiene más registros de los cargados, por lo que estas cifras son parciales.",
  "No collection reported additional pages beyond the loaded records.":
    "Ninguna colección informó páginas adicionales más allá de los registros cargados.",
  "Analysis data unavailable": "Datos de análisis no disponibles",
  "Collection counts": "Recuentos de colecciones",
  "No records exist for the loaded collections in this world. Analysis appears once characters, locations, stories, relationships, sessions or events exist.":
    "No existen registros en las colecciones cargadas de este mundo. El análisis aparece cuando existen personajes, ubicaciones, historias, relaciones, sesiones o eventos.",
  "Nothing to analyze yet": "Aún no hay nada que analizar",
  "Writing partial…": "Escritura parcial…",
  "Sessions stored for the selected world": "Sesiones almacenadas para el mundo seleccionado",
  "Session records executed by the narrative runtime for the selected world. Lifecycle commands and interactions are issued from Archive → Sessions.":
    "Registros de sesiones ejecutadas por el runtime narrativo para el mundo seleccionado. Los comandos de ciclo de vida y las interacciones se emiten desde Archivo → Sesiones.",
  "New session": "Nueva sesión",
  "Simulation sessions are created from the Archive once a story exists in this world.":
    "Las sesiones de simulación se crean desde el Archivo cuando existe una historia en este mundo.",
  "Sessions by status": "Sesiones por estado",
  "Lifecycle commands and interactions run from Archive → Sessions.":
    "Los comandos de ciclo de vida y las interacciones se ejecutan desde Archivo → Sesiones.",
  "sessions in the first fetched page.": "sesiones en la primera página obtenida.",
  "Runtime capability status is loaded from the backend system information.":
    "El estado de capacidad del runtime se carga desde la información del sistema del backend.",
  "Archive · Preserve": "Archivo · Preservar",
  "Catalog collections": "Colecciones del catálogo",
  "Search library": "Buscar en la biblioteca",
  "Filter the active catalog tab": "Filtrar la pestaña activa del catálogo",
  "Filter by record, scope, type or ID": "Filtrar por registro, ámbito, tipo o ID",
  "All types": "Todos los tipos",
  "All universes": "Todos los universos",
  "All worlds": "Todos los mundos",
  "All stories": "Todas las historias",
  "All characters": "Todos los personajes",
  "All locations": "Todas las ubicaciones",
  Universes: "Universos",
  "Catalog unavailable": "Catálogo no disponible",
  "Current version of each stored record": "Versión actual de cada registro almacenado",
  "Refresh catalog": "Actualizar catálogo",
  "Current version catalog of non-archived records returned by the list endpoints. Each record carries an optimistic version number.":
    "Catálogo de versiones actuales de registros no archivados devueltos por los endpoints de listado. Cada registro lleva un número de versión optimista.",
  "Current versions only — no revision history endpoint":
    "Solo versiones actuales: no hay endpoint de historial de revisiones",
  "Search versions": "Buscar versiones",
  "Refresh versions": "Actualizar versiones",
  "Versions unavailable": "Versiones no disponibles",
  "Version catalog unavailable": "Catálogo de versiones no disponible",
  "Current version": "Versión actual",
  "Record type": "Tipo de registro",
  "Last modified": "Última modificación",
  "Search event history": "Buscar en el historial de eventos",
  "Event history unavailable": "Historial de eventos no disponible",
  "Immutable event history": "Historial inmutable de eventos",
  "The event log is empty for this scope. Recorded runtime and order events will be retained here immutably.":
    "El registro de eventos está vacío para este ámbito. Los eventos de runtime y de orden registrados se conservarán aquí de forma inmutable.",
  "events in the first fetched page": "eventos en la primera página obtenida",
  "Refresh history": "Actualizar historial",
  "Event ID": "ID del evento",
  "Session records for simulation runs. Select a session to open its recovery state, runtime lifecycle commands and interaction console in the inspector.":
    "Registros de sesiones para ejecuciones de simulación. Selecciona una sesión para abrir su estado de recuperación, comandos de ciclo de vida del runtime y consola de interacción en el inspector.",
  "Sessions are created in Created state. Start and further lifecycle commands are issued from the session inspector.":
    "Las sesiones se crean en estado Creada. Iniciar y los demás comandos de ciclo de vida se emiten desde el inspector de sesión.",
  "Search sessions": "Buscar sesiones",
  "Filter by session ID, status or world": "Filtrar por ID de sesión, estado o mundo",
  "Showing sessions across all worlds. Select a world in the topbar to create a new session and to tie runtime commands to a world scope.":
    "Mostrando sesiones de todos los mundos. Selecciona un mundo en la barra superior para crear una sesión nueva y vincular los comandos del runtime a un ámbito de mundo.",
  "sessions in the first fetched page": "sesiones en la primera página obtenida",
  "Create session": "Crear sesión",
  "Select a world. Create one in Studio → Worlds first.":
    "Selecciona un mundo. Crea uno primero en Estudio → Mundos.",
  "A session must reference a story. Create a story in Studio → Stories first.":
    "Una sesión debe referenciar una historia. Crea una historia primero en Estudio → Historias.",
  "Select a story. Create one in Studio → Stories first.":
    "Selecciona una historia. Crea una primero en Estudio → Historias.",
  "Story ID": "ID de la historia",
  "World ID": "ID del mundo",
  "Archive activity": "Actividad del Archivo",
  "Select a catalog record or event to inspect it, or select a session to open its recovery state and runtime controls.":
    "Selecciona un registro del catálogo o un evento para inspeccionarlo, o selecciona una sesión para abrir su estado de recuperación y controles de runtime.",
  "Select a record to inspect": "Selecciona un registro para inspeccionar",
  "Stored record": "Registro almacenado",
  "Immutable event": "Evento inmutable",
  "Immutable event record": "Registro de evento inmutable",
  "World configuration": "Configuración del mundo",
  "Parent ID": "ID de la ubicación superior",
  "Related entities": "Entidades relacionadas",
  "Related entities (": "Entidades relacionadas (",
  "Session status": "Estado de la sesión",
  "Session ID": "ID de la sesión",
  Started: "Iniciado",
  "Character ID": "ID del personaje",
  "Location ID": "ID de la ubicación",
  "Universe ID": "ID del universo",
  "Relationship ID": "ID de la relación",
  "Caused by": "Causado por",
  Next: "Siguiente",
  "None (world event)": "Ninguno (evento del mundo)",
  "No events recorded yet.": "Aún no hay eventos registrados.",
  "Session created": "Sesión creada",
  "Showing sessions across all worlds.": "Mostrando sesiones de todos los mundos.",
  "Newest first. Showing": "Más recientes primero. Mostrando",
  "showing more": "mostrando más",
  "in the first fetched page": "en la primera página obtenida",
  "schema v": "esquema v",
  "Runtime recovery": "Recuperación del runtime",
  "Recovery state": "Estado de recuperación",
  "Recovery unavailable": "Recuperación no disponible",
  Reload: "Recargar",
  Consistent: "Consistente",
  Inconsistent: "Inconsistente",
  "Sequence contiguous": "Secuencia contigua",
  "Sequence gap": "Hueco de secuencia",
  "next seq": "sig. sec.",
  events: "eventos",
  unsequenced: "sin secuencia",
  "Session lifecycle commands": "Comandos de ciclo de vida de la sesión",
  "Lifecycle commands": "Comandos de ciclo de vida",
  Start: "Iniciar",
  Continue: "Continuar",
  Pause: "Pausar",
  Resume: "Reanudar",
  Finish: "Finalizar",
  "Archive (verb)": "Archivar",
  "Commands use expected version": "Los comandos usan la versión esperada",
  "The narrative runtime validates every transition; invalid commands are rejected with the runtime's message.":
    "El runtime narrativo valida cada transición; los comandos no válidos se rechazan con el mensaje del runtime.",
  "Session interaction": "Interacción de la sesión",
  Interaction: "Interacción",
  "Interaction type": "Tipo de interacción",
  "e.g. player.action": "p. ej. player.action",
  "Payload (JSON object)": "Carga útil (objeto JSON)",
  "Idempotency key (optional)": "Clave de idempotencia (opcional)",
  "Optional duplicate-suppression key": "Clave opcional para suprimir duplicados",
  "Send interaction": "Enviar interacción",
  "Interaction committed": "Interacción confirmada",
  "Interaction not sent": "Interacción no enviada",
  "Interaction recorded": "Interacción registrada",
  "Interaction rejected by the runtime": "Interacción rechazada por el runtime",
  "Interaction replayed (idempotent)": "Interacción reproducida (idempotente)",
  "An interaction type is required before sending.":
    "Se requiere un tipo de interacción antes de enviar.",
  'Payload must be a valid JSON object, for example {"choice":"north"}.':
    'La carga útil debe ser un objeto JSON válido, por ejemplo {"choice":"north"}.',
  "No authentication or realtime channel": "Sin autenticación ni canal en tiempo real",
  "HTTP commands are attributed by the server to its default HTTP actor. Publication reports reflect the backend result; there is no WebSocket stream in this build.":
    "El servidor atribuye los comandos HTTP a su actor HTTP predeterminado. Los informes de publicación reflejan el resultado del backend; no hay flujo WebSocket en esta compilación.",
  "Runtime command outcome": "Resultado del comando de runtime",
  "Recovery has been refreshed.": "Se actualizó la recuperación.",
  "Recorded event": "Evento registrado",
  "Variants & sizes": "Variantes y tamaños",
  "Responsive behavior": "Comportamiento adaptable",
  Button: "Botón",
  IconButton: "IconButton",
  Tooltip: "Tooltip",
  Badge: "Badge",
  Tabs: "Pestañas",
  SearchField: "SearchField",
  ContextMenu: "ContextMenu",
  Dialog: "Diálogo",
  Toast: "Aviso",
  Breadcrumbs: "Migas de pan",
  DataTable: "Tabla de datos",
  EmptyState: "Estado vacío",
  LoadingState: "Estado de carga",
  ErrorState: "Estado de error",
  "InspectorPanel & ActivityPanel": "InspectorPanel y ActivityPanel",
  "Used in the topbar, panels, dialogs and toasts.":
    "Se usa en la barra superior, paneles, diálogos y avisos.",
  "Used around IconButtons and standalone ambiguous controls.":
    "Se usa alrededor de IconButtons y controles ambiguos independientes.",
  "Used for record status, counts, capability state and scope labels.":
    "Se usa para estado de registros, recuentos, estado de capacidades y etiquetas de ámbito.",
  "Used in Archive → Library to switch catalog collections.":
    "Se usa en Archivo → Biblioteca para cambiar de colección del catálogo.",
  "Used to filter loaded lists in Studio, Observatory and Archive.":
    "Se usa para filtrar listas cargadas en Estudio, Observatorio y Archivo.",
  "Used for secondary row/record actions in dense surfaces.":
    "Se usa para acciones secundarias de filas o registros en superficies densas.",
  "Used in Studio dialogs, Archive sessions, Home and this reference.":
    "Se usa en diálogos del Estudio, sesiones del Archivo, Inicio y esta referencia.",
  "Used for outcome notifications across create and runtime commands.":
    "Se usa para notificaciones de resultado en creación y comandos del runtime.",
  "Used in the shell topbar for environment and section orientation.":
    "Se usa en la barra superior de la carcasa para orientación de entorno y sección.",
  "Used for worlds, stories, characters, locations, relationships, events, sessions, catalog and versions.":
    "Se usa para mundos, historias, personajes, ubicaciones, relaciones, eventos, sesiones, catálogo y versiones.",
  "Used when no worlds, stories, characters, locations, relationships, events, sessions or analysis records exist.":
    "Se usa cuando no existen mundos, historias, personajes, ubicaciones, relaciones, eventos, sesiones o registros de análisis.",
  "Used while API resources are loading; animated pulse only when motion is allowed.":
    "Se usa mientras cargan recursos de la API; el pulso solo se anima cuando se permite movimiento.",
  "Used for API failures, inline form errors, uncertain mutation outcomes and warnings (including Session outcome panels).":
    "Se usa para fallos de la API, errores de formulario en línea, resultados inciertos de mutaciones y avisos (incluidos los paneles de resultado de sesión).",
  "Used as the optional inspector and activity regions in Studio, Observatory and Archive; toggled from the topbar.":
    "Se usa como regiones opcionales de inspector y actividad en Estudio, Observatorio y Archivo; se alternan desde la barra superior.",
  "Native button with visible label, disabled attribute, aria-busy when loading and a decorative spinner. Focus-visible outline is never removed.":
    "Botón nativo con etiqueta visible, atributo disabled, aria-busy al cargar y un indicador decorativo. Nunca se elimina el contorno de foco visible.",
  "Primary, secondary, ghost and danger variants; sm, md and lg sizes; optional icon, loading, fullWidth and disabled states.":
    "Variantes primary, secondary, ghost y danger; tamaños sm, md y lg; estados opcionales de icono, carga, fullWidth y deshabilitado.",
  "Icon-only controls require the label prop, applied as aria-label; active becomes aria-pressed; tooltip supplements rather than replaces the accessible name.":
    "Los controles solo con icono requieren la prop label, aplicada como aria-label; active se convierte en aria-pressed; el tooltip complementa el nombre accesible en lugar de reemplazarlo.",
  "Fixed square hit area; remains at least 30-36px and meets the 44px touch target within the mobile bottom navigation and panel headers where practical.":
    "Área de pulsación cuadrada fija; mantiene al menos 30-36px y cumple el objetivo táctil de 44px en la navegación inferior móvil y cabeceras de panel cuando es posible.",
  "Rendered with role=tooltip; shown on hover and keyboard focus of the wrapped trigger. The trigger keeps its own accessible name, so the tooltip is never the only label.":
    "Se renderiza con role=tooltip; se muestra al pasar el cursor y al enfocar con teclado el disparador envuelto. El disparador conserva su propio nombre accesible, por lo que el tooltip nunca es la única etiqueta.",
  "Positioned relative to the trigger and constrained by the viewport; it does not reserve layout space.":
    "Se posiciona respecto al disparador y se limita al viewport; no reserva espacio de diseño.",
  "Tones: neutral, bronze, sage, terracotta, success, warning, error, info; optional status dot.":
    "Tonos: neutral, bronze, sage, terracotta, success, warning, error, info; punto de estado opcional.",
  "Text carries the meaning; color is supplementary. Dots are aria-hidden.":
    "El texto aporta el significado; el color es complementario. Los puntos son aria-hidden.",
  "Inline-flex; never truncates essential text; wraps with surrounding badges.":
    "Inline-flex; nunca trunca texto esencial; se ajusta con las insignias circundantes.",
  "Horizontal tab list with any number of items; disabled item supported; one panel visible at a time.":
    "Lista horizontal de pestañas con cualquier número de elementos; admite elementos deshabilitados; un panel visible a la vez.",
  "role=tablist/tab/tabpanel, aria-selected, aria-controls, roving tabIndex; ArrowLeft, ArrowRight, Home and End move selection and focus.":
    "role=tablist/tab/tabpanel, aria-selected, aria-controls, tabIndex itinerante; ArrowLeft, ArrowRight, Home y End mueven la selección y el foco.",
  "The tab list scrolls horizontally within its container instead of overflowing the page.":
    "La lista de pestañas se desplaza horizontalmente dentro de su contenedor en lugar de desbordar la página.",
  "Selected panel: Overview. Only the active panel content is rendered.":
    "Panel seleccionado: Resumen. Solo se renderiza el contenido del panel activo.",
  "Selected panel: Metadata. Try the arrow keys while focus is on a tab.":
    "Panel seleccionado: Metadatos. Prueba las flechas mientras el foco está en una pestaña.",
  "Disabled tabs cannot be selected.": "Las pestañas deshabilitadas no se pueden seleccionar.",
  "Optional placeholder and hint; clear button appears when a value exists.":
    "Marcador de posición y sugerencia opcionales; el botón de limpiar aparece cuando hay un valor.",
  "Visible label is associated via for/id (visually hidden); clear button is labelled; hint is wired through aria-describedby; wrapper has role=search.":
    "La etiqueta visible se asocia mediante for/id (oculta visualmente); el botón de limpiar tiene etiqueta; la sugerencia se conecta con aria-describedby; el contenedor tiene role=search.",
  "Fills the available column and shrinks below filter rows without overflow.":
    "Ocupa la columna disponible y se reduce bajo las filas de filtros sin desbordarse.",
  "Current value:": "Valor actual:",
  "Trigger button with custom label/icon; menu items with optional icon and danger styling.":
    "Botón disparador con etiqueta/icono personalizado; elementos de menú con icono opcional y estilo de peligro.",
  "Trigger has aria-haspopup/aria-expanded/aria-controls; menu has role=menu, items have role=menuitem; Opening focuses the first enabled item; ArrowUp/ArrowDown cycle items; Escape closes and returns focus to the trigger.":
    "El disparador tiene aria-haspopup/aria-expanded/aria-controls; el menú tiene role=menu, los elementos role=menuitem; al abrir se enfoca el primer elemento habilitado; ArrowUp/ArrowDown recorren los elementos; Escape cierra y devuelve el foco al disparador.",
  "Menu is positioned inside the trigger container; anchors may be needed near viewport edges.":
    "El menú se posiciona dentro del contenedor del disparador; pueden necesitarse anclajes cerca de los bordes del viewport.",
  "Keyboard: Enter opens, Arrow keys move, Escape closes.":
    "Teclado: Enter abre, las flechas se mueven, Escape cierra.",
  "Used for create forms (universe, world, story, character, location, relationship, session).":
    "Se usa para formularios de creación (universo, mundo, historia, personaje, ubicación, relación, sesión).",
  "Sizes sm, md, lg; optional description and footer; close on Escape or backdrop click.":
    "Tamaños sm, md, lg; descripción y pie opcionales; se cierra con Escape o al pulsar el fondo.",
  "role=dialog with aria-modal, labelled by its title; focus moves inside on open and is trapped with Tab/Shift+Tab; Escape closes; focus returns to the trigger on close.":
    "role=dialog con aria-modal, etiquetado por su título; el foco entra al abrir y queda atrapado con Tab/Shift+Tab; Escape cierra; el foco vuelve al disparador al cerrar.",
  "Centered overlay with a max-height and internal scrolling; shrinks to the viewport width with safe margins.":
    "Superposición centrada con altura máxima y desplazamiento interno; se reduce al ancho del viewport con márgenes seguros.",
  "Real modal with focus trap.": "Modal real con foco atrapado.",
  "Tones info, success, warning and error; up to four simultaneous notifications; auto-dismiss after 6.5 seconds or manual dismiss.":
    "Tonos info, success, warning y error; hasta cuatro notificaciones simultáneas; se cierran automáticamente tras 6,5 segundos o manualmente.",
  "Region is aria-live=polite; error and warning toasts use role=alert; dismiss is an IconButton with a label.":
    "La región es aria-live=polite; los avisos de error y advertencia usan role=alert; cerrar es un IconButton con etiqueta.",
  "Stacked bottom-right region that spans the viewport width on narrow screens.":
    "Región apilada abajo a la derecha que ocupa el ancho del viewport en pantallas estrechas.",
  "Linked ancestors followed by a non-link current item.":
    "Ancestros enlazados seguidos de un elemento actual sin enlace.",
  "nav aria-label=Breadcrumb with an ordered list; current item carries aria-current=page; separators are aria-hidden.":
    "nav aria-label=Breadcrumb con una lista ordenada; el elemento actual lleva aria-current=page; los separadores son aria-hidden.",
  "Ancestors collapse on narrow screens while the current context remains visible in the topbar.":
    "Los ancestros se contraen en pantallas estrechas mientras el contexto actual sigue visible en la barra superior.",
  "Generic column definitions with alignment, width and hideOnCompact options; optional caption; selectable/activatable rows; active row marker; custom empty content.":
    "Definiciones genéricas de columnas con alineación, ancho y opciones hideOnCompact; título opcional; filas seleccionables/activables; marcador de fila activa; contenido vacío personalizado.",
  "Native table markup with scoped column headers and caption; interactive rows are focusable and activate with Enter or Space.":
    "Marcado nativo de tabla con cabeceras de columna con ámbito y título; las filas interactivas reciben foco y se activan con Enter o Espacio.",
  "Wrapped in a horizontally scrollable container; secondary columns marked hideOnCompact are removed at compact viewport widths.":
    "Envuelta en un contenedor con desplazamiento horizontal; las columnas secundarias marcadas hideOnCompact se eliminan en anchos de viewport compactos.",
  "Default and compact; optional icon, primary action and secondary action.":
    "Predeterminado y compacto; icono, acción primaria y acción secundaria opcionales.",
  "Rendered as a labelled section with a heading and descriptive text; actions are real buttons or links.":
    "Se renderiza como sección etiquetada con un encabezado y texto descriptivo; las acciones son botones o enlaces reales.",
  "Constrained width, centered content, actions wrap on narrow screens.":
    "Ancho limitado, contenido centrado, las acciones se ajustan en pantallas estrechas.",
  "Default with label and compact; custom label.":
    "Predeterminado con etiqueta y compacto; etiqueta personalizada.",
  "role=status with aria-live=polite; indicator is aria-hidden.":
    "role=status con aria-live=polite; el indicador es aria-hidden.",
  "Inline block that wraps its label without overflow.":
    "Bloque en línea que ajusta su etiqueta sin desbordarse.",
  "error and warning tones; optional details key/value list and optional retry action.":
    "Tonos error y warning; lista opcional de detalles clave/valor y acción de reintento opcional.",
  "role=alert for errors and role=status for warnings; retry is a labelled button.":
    "role=alert para errores y role=status para advertencias; el reintento es un botón etiquetado.",
  "Icon and body stack naturally; metadata wraps and long identifiers break.":
    "El icono y el cuerpo se apilan naturalmente; los metadatos se ajustan y los identificadores largos se parten.",
  "InspectorPanel with title, subtitle, body and optional footer; ActivityPanel with title, subtitle, refresh and close controls.":
    "InspectorPanel con título, subtítulo, cuerpo y pie opcional; ActivityPanel con título, subtítulo, controles de actualizar y cerrar.",
  "Landmark asides with aria-label; close and refresh are labelled IconButtons; Escape closes open environment panels unless a dialog or menu is open.":
    "Asides de referencia con aria-label; cerrar y actualizar son IconButtons etiquetados; Escape cierra los paneles abiertos del entorno salvo que haya un diálogo o menú abierto.",
  "Grid columns on wide screens; overlay drawers on medium and narrow screens. Both use internal scrolling and never create page-level horizontal overflow.":
    "Columnas de cuadrícula en pantallas anchas; cajones superpuestos en pantallas medianas y estrechas. Ambos usan desplazamiento interno y nunca crean desbordamiento horizontal de página.",
  "Display-only reference content": "Contenido de referencia solo visual",
  "Fixture record": "Registro de ejemplo",
  "Fixture ID": "ID de ejemplo",
  "Active fixture:": "Ejemplo activo:",
  "Reference fixture": "Ejemplo de referencia",
  "Reference actions": "Acciones de referencia",
  "Open context menu": "Abrir menú contextual",
  "Send reference toast": "Enviar aviso de referencia",
  "Context action selected": "Acción contextual seleccionada",
  "This action only raises a toast inside the reference.":
    "Esta acción solo muestra un aviso dentro de la referencia.",
  "Disabled action": "Acción deshabilitada",
  "Reference dialog": "Diálogo de referencia",
  "Open dialog": "Abrir diálogo",
  "This dialog is rendered by the same component used for create forms.":
    "Este diálogo lo renderiza el mismo componente usado para los formularios de creación.",
  "Content lives in the dialog body. Form dialogs add mutation error states inside this region and keep the dialog open when the backend rejects a request.":
    "El contenido vive en el cuerpo del diálogo. Los diálogos de formulario añaden estados de error de mutación dentro de esta región y mantienen el diálogo abierto cuando el backend rechaza una solicitud.",
  "Reference success": "Éxito de referencia",
  "Reference info": "Información de referencia",
  "Informational notification.": "Notificación informativa.",
  "Reference error": "Error de referencia",
  "Reference empty state": "Estado vacío de referencia",
  "Explains what is missing and offers a real next step. Fixture only.":
    "Explica qué falta y ofrece un siguiente paso real. Solo ejemplo.",
  "Reference fixture - not stored data": "Ejemplo de referencia: no son datos almacenados",
  "Component reference fixture - not stored data":
    "Ejemplo de referencia de componentes: no son datos almacenados",
  "Compact empty state": "Estado vacío compacto",
  "Used inside the inspector and narrow panels.":
    "Se usa dentro del inspector y paneles estrechos.",
  "Retry selected (reference)": "Reintento seleccionado (referencia)",
  "Inspector fixture": "Inspector de ejemplo",
  Inspector: "Inspector",
  "Activity fixture": "Actividad de ejemplo",
  "Reference activity refreshed": "Actividad de referencia actualizada",
  "Show inspector example": "Mostrar ejemplo de inspector",
  "Hide inspector example": "Ocultar ejemplo de inspector",
  "Show activity example": "Mostrar ejemplo de actividad",
  "Hide activity example": "Ocultar ejemplo de actividad",
  "Fixture activity entry - in the application this panel renders real events from the event log API.":
    "Entrada de actividad de ejemplo: en la aplicación este panel renderiza eventos reales de la API de registro de eventos.",
  "Fixture only.": "Solo ejemplo.",
  "Hover or focus me": "Pasa el cursor o enfócame",
  "Informational tooltip — bottom": "Tooltip informativo — abajo",
  "Tooltip on top": "Tooltip arriba",
  Context: "Contexto",
  "Create item": "Crear elemento",
  "Learn more": "Saber más",
  "Small with icon": "Pequeño con icono",
  "Trailing icon": "Icono final",
  "Full width": "Ancho completo",
  Loading: "Cargando",
  Disabled: "Deshabilitado",
  "Active activity": "Actividad activa",
  "Primary add": "Añadir primario",
  Saving: "Guardando",
  "Disabled control": "Control deshabilitado",
  "Reference tabs": "Pestañas de referencia",
  "Search reference records": "Buscar registros de referencia",
  "Type to filter the fixture table below": "Escribe para filtrar la tabla de ejemplo de abajo",
  "Filters rows already loaded in the browser; it is not a server-side search index.":
    "Filtra filas ya cargadas en el navegador; no es un índice de búsqueda del servidor.",
  "Filter fixture table": "Filtrar tabla de ejemplo",
  "Filter the labelled fixture rows": "Filtrar las filas etiquetadas de ejemplo",
  Metadata: "Metadatos",
  Empty: "Vacío",
  "Reference count": "Recuento de referencia",
  Breadcrumb: "Ruta de navegación",
  Backend: "Backend",
  Unavailable: "No disponible",
  Clear: "Limpiar",
  Activity: "Actividad",
  "Clear {label}": "Limpiar {label}",
  "session {id}": "sesión {id}",
  "{count} event(s) committed": "{count} evento(s) registrado(s)",
  ",": ",",
  "delivered {delivered}, failed {failed}, pending {pending}":
    "entregados {delivered}, fallidos {failed}, pendientes {pending}",
  "Outcome unknown — the request may or may not have been committed. Refresh and check existing records before retrying. {base}":
    "Resultado desconocido: la solicitud puede haberse registrado o no. Actualiza y comprueba los registros existentes antes de reintentar. {base}",
  "Committed with publication failure — state was persisted, but publication did not complete. {base}":
    "Registrado con fallo de publicación: el estado se guardó, pero la publicación no se completó. {base}",
  "Worlds unavailable": "Mundos no disponibles",
  "{environment} sections": "Secciones de {environment}",
  "Session {id}…": "Sesión {id}…",
  "record v": "registro v",
  "canon v": "canon v",
  Personality: "Personalidad",
  seq: "sec",
  Recorded: "Registrado",
  Payload: "Contenido",
  "Related entities ({count})": "Entidades relacionadas ({count})",
  "{status} · v{version} · runtime console": "{status} · v{version} · consola de ejecución",
  "Event log unavailable": "Registro de eventos no disponible",
  "Latest {n} of {m} events in the first fetched page.":
    "Últimos {n} de {m} eventos de la primera página obtenida.",
  State: "Estado",
  "Catalog of stored records across every world. Rows open their stored fields in the inspector; scope is global even when a workspace world is selected.":
    "Catálogo de registros almacenados de todos los mundos. Las filas abren sus campos guardados en el inspector; el alcance es global aunque haya un mundo seleccionado en el espacio de trabajo.",
  "No universes, worlds, stories, characters or locations exist yet. Create records in Studio; they will appear here once stored.":
    "Aún no existen universos, mundos, historias, personajes ni ubicaciones. Crea registros en Estudio; aparecerán aquí una vez almacenados.",
  "Worlds ({count})": "Mundos ({count})",
  "Universes ({count})": "Universos ({count})",
  "Stories ({count})": "Historias ({count})",
  "Characters ({count})": "Personajes ({count})",
  "Locations ({count})": "Ubicaciones ({count})",
  "Counts are server-reported totals; tables show records from the first fetched page (up to 100 per collection).":
    "Los recuentos son totales informados por el servidor; las tablas muestran registros de la primera página obtenida (hasta 100 por colección).",
  "{type}: {source} → {target}": "{type}: {source} → {target}",
  "The backend stores the current version of each record and rejects stale writes through expectedVersion checks. It does not expose previous revisions or a diff history, so this view shows only the current version catalog. Immutable events are separate (see Event history).":
    "El backend almacena la versión actual de cada registro y rechaza escrituras obsoletas mediante comprobaciones de expectedVersion. No expone revisiones anteriores ni un historial de diferencias, por lo que esta vista solo muestra el catálogo de versiones actuales. Los eventos inmutables son independientes (consulta Historial de eventos).",
  "Showing {n} of {m} loaded records. Each collection is loaded from its first page (up to 100 records){more}.":
    "Mostrando {n} de {m} registros cargados. Cada colección se carga desde su primera página (hasta 100 registros){more}.",
  "; at least one collection has additional pages not loaded here":
    "; al menos una colección tiene páginas adicionales que no se han cargado aquí",
  "Immutable event records retained by the runtime. Updates and deletions are rejected by the API; this view is read-only by design.":
    "Registros de eventos inmutables conservados por el entorno de ejecución. La API rechaza actualizaciones y eliminaciones; esta vista es de solo lectura por diseño.",
  "Newest first. Showing {n} of {m} stored events in the first fetched page{more}.":
    "Los más recientes primero. Mostrando {n} de {m} eventos almacenados de la primera página obtenida{more}.",
  "(more exist beyond this page)": "(existen más allá de esta página)",
  "Create a session for a story in this world. The runtime owns all lifecycle rules; the session starts in Created state.":
    "Crea una sesión para una historia de este mundo. El entorno de ejecución aplica todas las reglas de ciclo de vida; la sesión comienza en estado Creada.",
  "Showing {n} of {m} sessions in the first fetched page{more}. Session creation and lifecycle use the real backend runtime endpoints.":
    "Mostrando {n} de {m} sesiones de la primera página obtenida{more}. La creación y el ciclo de vida de las sesiones usan los endpoints reales del entorno de ejecución del backend.",
  "(more exist)": "(existen más)",
  "Session {id}… is {status}.": "La sesión {id}… tiene estado {status}.",
  Component: "Componente",
  States: "Estados",
  "Default, hover, focus-visible, active/pressed, disabled, plus loading or error variants where shown. Hover, focus and active are styled through CSS pseudo-classes/interaction in the live demo.":
    "Valores predeterminado, hover, foco visible, activo/pulsado y deshabilitado, además de variantes de carga o error cuando se muestran. Hover, foco y activo se aplican mediante pseudo-clases CSS e interacción en la demostración en vivo.",
  Kind: "Tipo",
  "Live reference of the VIS-001 components actually used across the application. Every example below renders the real component; rows and records in this reference are explicitly labelled fixtures and are never written to or read from the platform API.":
    "Referencia en vivo de los componentes VIS-001 que se usan realmente en la aplicación. Cada ejemplo siguiente renderiza el componente real; las filas y registros de esta referencia son marcadores de ejemplo explícitamente etiquetados y nunca se escriben ni se leen de la API de la plataforma.",
  "primary (main action), secondary (default), ghost (quiet), danger (destructive intent), quiet (text-like); sizes sm and md; optional leading/trailing icon; full-width flag.":
    "primary (acción principal), secondary (predeterminado), ghost (discreto), danger (intención destructiva), quiet (tipo texto); tamaños sm y md; icono inicial/final opcional; opción de ancho completo.",
  "Labels wrap minimally; fullWidth prop stretches with its container. Controls scale height per environment density.":
    "Las etiquetas se ajustan al mínimo; la propiedad fullWidth se estira con su contenedor. Los controles escalan su altura según la densidad del entorno.",
  Primary: "Primario",
  Secondary: "Secundario",
  Ghost: "Fantasma",
  Danger: "Peligro",
  Quiet: "Discreto",
  "ghost, secondary and primary; sizes sm and md; optional active/pressed state; optional tooltip (on by default).":
    "ghost, secondary y primary; tamaños sm y md; estado activo/pulsado opcional; tooltip opcional (activado de forma predeterminada).",
  "Fixed square hit area; remains at least 30–36px and meets the 44px touch target within the mobile bottom navigation and panel headers where practical.":
    "Área de pulsación cuadrada fija; mantiene al menos 30–36 px y cumple el objetivo táctil de 44 px en la navegación inferior móvil y las cabeceras de panel cuando es posible.",
  "top, bottom, left and right sides.": "lados superior, inferior, izquierdo y derecho.",
  "Current value: {value}": "Valor actual: {value}",
  empty: "vacío",
  Confirm: "Confirmar",
  Success: "Éxito",
  Info: "Información",
  Warning: "Advertencia",
  Error: "Error",
  "Component reference fixture — not stored data":
    "Marcador de ejemplo de la referencia de componentes — no son datos almacenados",
  "Active fixture: {value}": "Marcador activo: {value}",
  none: "ninguno",
  "Inspector content is supplied by the active environment view and reflects the selected business record, never the reference fixture in production views.":
    "El contenido del inspector lo proporciona la vista del entorno activo y refleja el registro seleccionado, nunca el marcador de ejemplo de la referencia en las vistas de producción.",
  "Fixture activity entry — in the application this panel renders real events from the event log API.":
    "Entrada de actividad de ejemplo — en la aplicación este panel muestra eventos reales de la API del registro de eventos.",
  Contracts: "Contratos",
  "Enter {environment}": "Entrar en {environment}",
  "Continue working in {name}": "Seguir trabajando en {name}",
  modified: "modificado",
  "1 world": "1 mundo",
  "{count} worlds": "{count} mundos",
  "1 universe": "1 universo",
  "{count} universes": "{count} universos",
  "Workspace data unavailable": "Datos del espacio de trabajo no disponibles",
  "Showing the first {n} of {m} stored worlds. Pagination beyond this page is not available in this view.":
    "Mostrando los primeros {n} de {m} mundos almacenados. La paginación más allá de esta página no está disponible en esta vista.",
  "Latest {n} of {m} events (first fetched page, newest first).":
    "Últimos {n} de {m} eventos (primera página obtenida, los más recientes primero).",
  "created {time}": "creada {time}",
  "Last environment visited: {environment}.": "Último entorno visitado: {environment}.",
  "Stored record v{version}. Saving uses expectedVersion so concurrent changes are rejected.":
    "Registro almacenado v{version}. Al guardar se usa expectedVersion, por lo que los cambios concurrentes se rechazan.",
  "Stored record v{version}. The universe assignment is immutable in the backend contract.":
    "Registro almacenado v{version}. La asignación de universo es inmutable en el contrato del backend.",
  "Stored record v{version}.": "Registro almacenado v{version}.",
  "Stored record v{version}. Comma-separated lists are trimmed and de-duplicated.":
    "Registro almacenado v{version}. Las listas separadas por comas se recortan y se deduplican.",
  "Stored record v{version}. A location cannot be its own parent or create a cycle.":
    "Registro almacenado v{version}. Una ubicación no puede ser su propio padre ni crear un ciclo.",
  "{type}: {source} to {target}": "{type}: {source} a {target}",
  "{type} relationship": "Relación {type}",
  Relationship: "Relación",
  Attributes: "Atributos",
  "Select a row or timeline entry": "Selecciona una fila o una entrada de la línea temporal",
  "Select a relationship, timeline entry, event or session to inspect its stored fields.":
    "Selecciona una relación, entrada de la línea temporal, evento o sesión para inspeccionar sus campos almacenados.",
  "Observatory activity": "Actividad del observatorio",
  "{type} {id}…": "{type} {id}…",
  "Edit relationship {type}": "Editar relación {type}",
  "Archive relationship {type}": "Archivar relación {type}",
  "Showing the first {n} of {m} relationships. The graph is partial.":
    "Mostrando las primeras {n} de {m} relaciones. El grafo es parcial.",
  "Relationship graph with {nodes} entities and {connections} connections":
    "Grafo de relaciones con {nodes} entidades y {connections} conexiones",
  "Relationship ({count})": "Relaciones ({count})",
  "The event log for this world is empty. Runtime session commands and interactions append events; this view never fabricates activity.":
    "El registro de eventos de este mundo está vacío. Los comandos de sesión y las interacciones del entorno de ejecución añaden eventos; esta vista nunca inventa actividad.",
  "{count} related · recorded {time}": "{count} relacionadas · registrado {time}",
  "Nothing has been appended to the event log for this world yet.":
    "Todavía no se ha añadido nada al registro de eventos de este mundo.",
  "{count} loaded": "{count} cargados",
  "Events by type": "Eventos por tipo",
  "Locations by type": "Ubicaciones por tipo",
  "Stories by status": "Historias por estado",
  unknown: "desconocido",
  "Showing {n} of {m} sessions in the first fetched page.":
    "Mostrando {n} de {m} sesiones de la primera página obtenida.",
  "Modular narrative creation and simulation platform. The application shell now integrates Studio, Observatory and Archive perspectives over the same shared contracts, backend API and web client.":
    "Plataforma modular de creación narrativa y simulación. La interfaz integra las perspectivas de Estudio, Observatorio y Archivo sobre los mismos contratos compartidos, la API del backend y el cliente web.",
  "Publication report: {delivered} delivered, {failed} failed, {pending} pending. Execution {execution}… ({status}); {events} event(s).":
    "Informe de publicación: {delivered} entregados, {failed} fallidos, {pending} pendientes. Ejecución {execution}… ({status}); {events} evento(s).",
  "{action} committed": "{action}: confirmado",
  "Session is now {status} (v{version}). {publication}":
    "La sesión ahora tiene estado {status} (v{version}). {publication}",
  "Session {action} committed": "Sesión: {action} confirmado",
  "{count} event(s) recorded.": "{count} evento(s) registrado(s).",
  "State and events were committed (session v{version}), but publication is incomplete. {publication}":
    "El estado y los eventos se registraron (sesión v{version}), pero la publicación está incompleta. {publication}",
  "Session is now {status}; publication failed {failed}, pending {pending}.":
    "La sesión ahora tiene estado {status}; la publicación falló en {failed}, pendientes {pending}.",
  "{action} rejected by the runtime": "{action} rechazado por el entorno de ejecución",
  "{result} for {type}; {events} event(s). Publication: {delivered} delivered, {failed} failed, {pending} pending. Session v{version}.":
    "{result} para {type}; {events} evento(s). Publicación: {delivered} entregados, {failed} fallidos, {pending} pendientes. Sesión v{version}.",
  "Pending {pending}, failed {failed}.": "Pendientes {pending}, fallidos {failed}.",
  "{count} events": "{count} eventos",
  "Commands use expected version {version}. The narrative runtime validates every transition; invalid commands are rejected with the runtime's message.":
    "Los comandos usan la versión esperada {version}. El entorno de ejecución narrativo valida cada transición; los comandos no válidos se rechazan con el mensaje del entorno de ejecución.",
  "{environment} density": "Densidad de {environment}",
  "{environment} density options": "Opciones de densidad de {environment}",
  "seq 12": "sec 12",
  Selected: "Seleccionado",
  "Complete Spanish interface, including routes, dialogs and notices.":
    "Interfaz completa en español, incluidas rutas, diálogos y avisos.",
  "Manrope → Segoe UI → Helvetica Neue → system-ui":
    "Manrope → Segoe UI → Helvetica Neue → system-ui",
  "Literata → Iowan Old Style → Palatino Linotype → Georgia":
    "Literata → Iowan Old Style → Palatino Linotype → Georgia",
  "seq 0042 · eventType world.updated · v12 · 8f2c41ad":
    "sec 0042 · eventType world.updated · v12 · 8f2c41ad",
  "IBM Plex Mono → Cascadia Code → SFMono-Regular → Consolas":
    "IBM Plex Mono → Cascadia Code → SFMono-Regular → Consolas",
  "· session {id}…": "· sesión {id}…",
  Conditions: "Condiciones",
  Traits: "Rasgos",
  "{kind} record": "Registro de {kind}",
  "Edit world {name}": "Editar mundo {name}",
  "Archive world {name}": "Archivar mundo {name}",
  "world(s)": "mundo(s)",
  "Edit universe {name}": "Editar universo {name}",
  "Archive universe {name}": "Archivar universo {name}",
  "{count} world(s) loaded. Select a row to inspect its stored fields.":
    "{count} mundo(s) cargados. Selecciona una fila para inspeccionar sus campos almacenados.",
  "Edit story {name}": "Editar historia {name}",
  "Archive story {name}": "Archivar historia {name}",
  "Showing the first {n} of {m} stories.": "Mostrando las primeras {n} de {m} historias.",
  "Edit character {name}": "Editar personaje {name}",
  "Archive character {name}": "Archivar personaje {name}",
  "Showing the first {n} of {m} characters.": "Mostrando los primeros {n} de {m} personajes.",
  Parent: "Padre",
  "Edit location {name}": "Editar ubicación {name}",
  "Archive location {name}": "Archivar ubicación {name}",
  "Showing the first {n} of {m} locations.": "Mostrando las primeras {n} de {m} ubicaciones.",
  Runtime: "Entorno de ejecución",
  Environment: "Entorno",
  Capabilities: "Capacidades",
  active: "activo",
  replayed: "reproducida",
  available: "disponible",
  planned: "planificada",
  ok: "correcto",
  "Reference fixture - Aster Reach": "Registro de referencia - Aster Reach",
  "Reference fixture - Mara Venn": "Registro de referencia - Mara Venn",
  "Reference fixture - Tide Archive": "Registro de referencia - Tide Archive",
  "A conversation title is required.": "Se requiere un título para la conversación.",
  "AI reply generation is not configured": "La generación de respuestas con IA no está configurada",
  "AI reply provider ready": "Proveedor de respuestas con IA listo",
  "AI status unavailable": "Estado de la IA no disponible",
  "Apply canon changes": "Aplicar cambios de canon",
  "Archive conversation {title}": "Archivar conversación {title}",
  "Archived conversation": "Conversación archivada",
  "Canon changes applied": "Cambios de canon aplicados",
  "Canon changes proposed by the AI appear here. Nothing changes in the world, characters or stories until you confirm a proposal.":
    "Los cambios de canon propuestos por la IA aparecen aquí. Nada cambia en el mundo, los personajes ni las historias hasta que confirmes una propuesta.",
  "Canon proposal": "Propuesta de canon",
  "Canon proposal ready for review": "Propuesta de canon lista para revisar",
  "Canon proposal rejected": "Propuesta de canon rechazada",
  "Canon proposals": "Propuestas de canon",
  "Canon proposals unavailable": "Propuestas de canon no disponibles",
  "Character description": "Descripción del personaje",
  "Character status": "Estado del personaje",
  "Character unavailable": "Personaje no disponible",
  "Characters, stories and world canon will be updated in one transaction.":
    "Los personajes, las historias y el canon del mundo se actualizarán en una sola transacción.",
  "Checking AI provider status.": "Comprobando el estado del proveedor de IA.",
  "Choose a world in the workspace selector, then open Conversations to chat with its characters.":
    "Elige un mundo en el selector del espacio de trabajo y luego abre Conversaciones para chatear con sus personajes.",
  "Confirm canon changes": "Confirmar cambios de canon",
  "Confirming applies every proposed change to the stored canon of this world. This is the explicit confirmation step; nothing has been applied yet.":
    "Confirmar aplica cada cambio propuesto al canon almacenado de este mundo. Este es el paso de confirmación explícita; todavía no se ha aplicado nada.",
  "Conversation action failed": "Falló la acción de la conversación",
  "Conversation archived": "Conversación archivada",
  "Conversation created": "Conversación creada",
  "Conversation list": "Lista de conversaciones",
  "Conversation updated": "Conversación actualizada",
  "Conversation {title}": "Conversación {title}",
  Conversations: "Conversaciones",
  "Conversations are bound to the selected world, a character and an optional story. You can create multiple conversations for the same character.":
    "Las conversaciones están vinculadas al mundo seleccionado, a un personaje y a una historia opcional. Puedes crear varias conversaciones para el mismo personaje.",
  "Conversations unavailable": "Conversaciones no disponibles",
  "Create a conversation with one of this world's characters to open the chat window.":
    "Crea una conversación con uno de los personajes de este mundo para abrir la ventana de chat.",
  "Create at least one character in Studio before starting a roleplay conversation.":
    "Crea al menos un personaje en Estudio antes de iniciar una conversación de rol.",
  "Create conversation": "Crear conversación",
  "Created {time}": "Creado {time}",
  "Edit conversation": "Editar conversación",
  "Edit conversation {title}": "Editar conversación {title}",
  "Filter by title, scene or character": "Filtrar por título, escena o personaje",
  "Generate AI reply": "Generar respuesta con IA",
  "Loading canon proposals.": "Cargando propuestas de canon.",
  "Loading characters and stories.": "Cargando personajes e historias.",
  "Loading conversations.": "Cargando conversaciones.",
  "Loading messages.": "Cargando mensajes.",
  "Manual messages are saved immediately. AI replies use the stored narrative context and never apply canon changes without confirmation.":
    "Los mensajes manuales se guardan de inmediato. Las respuestas con IA usan el contexto narrativo almacenado y nunca aplican cambios de canon sin confirmación.",
  "Manual roleplay writing remains available. Configure NARRATIVE_AI_API_KEY and NARRATIVE_AI_MODEL on the server to enable AI-assisted replies.":
    "La escritura manual de rol sigue disponible. Configura NARRATIVE_AI_API_KEY y NARRATIVE_AI_MODEL en el servidor para habilitar las respuestas asistidas por IA.",
  Message: "Mensaje",
  "Messages unavailable": "Mensajes no disponibles",
  "Model {model} receives the current world, character, story and conversation context. Proposed canon edits stay pending until you confirm them.":
    "El modelo {model} recibe el contexto actual del mundo, el personaje, la historia y la conversación. Las ediciones de canon propuestas permanecen pendientes hasta que las confirmes.",
  "Modified {time}": "Modificada {time}",
  "New conversation": "Nueva conversación",
  "New status: {status}": "Nuevo estado: {status}",
  "No canon proposal is pending confirmation.":
    "No hay propuestas de canon pendientes de confirmación.",
  "No conversation selected": "Ninguna conversación seleccionada",
  "No conversations match this filter.": "Ninguna conversación coincide con este filtro.",
  "No conversations yet in this world. Create one to start the scene.":
    "Aún no hay conversaciones en este mundo. Crea una para comenzar la escena.",
  "No messages yet. Start the scene by writing as yourself or as the character; manual roleplay writing does not require AI.":
    "Aún no hay mensajes. Comienza la escena escribiendo como tú o como el personaje; la escritura manual de rol no requiere IA.",
  "No story": "Sin historia",
  "Persistent roleplay conversations bound to a world, a character and an optional story, with manual writing and optional AI-assisted replies.":
    "Conversaciones de rol persistentes vinculadas a un mundo, un personaje y una historia opcional, con escritura manual y respuestas opcionales asistidas por IA.",
  "Persistent roleplay conversations bound to a world, a character and an optional story. Write manually at any time; AI replies use stored narrative context and proposed canon changes only apply after your explicit confirmation.":
    "Conversaciones de rol persistentes vinculadas a un mundo, un personaje y una historia opcional. Escribe manualmente en cualquier momento; las respuestas con IA usan el contexto narrativo almacenado y los cambios de canon propuestos solo se aplican tras tu confirmación explícita.",
  "Proposal summary": "Resumen de la propuesta",
  Reject: "Rechazar",
  "Resolved {time}": "Resuelta {time}",
  "Review and confirm": "Revisar y confirmar",
  "Review before applying": "Revisar antes de aplicar",
  "Roleplay conversation": "Conversación de rol",
  Scene: "Escena",
  "Search conversations": "Buscar conversaciones",
  "Select a character for the conversation.": "Selecciona un personaje para la conversación.",
  "Send and generate AI reply": "Enviar y generar respuesta con IA",
  "Send message": "Enviar mensaje",
  "Showing the first {n} of {m} conversations.":
    "Mostrando las primeras {n} de {m} conversaciones.",
  "Showing the first {n} of {m} messages.": "Mostrando los primeros {n} de {m} mensajes.",
  "Stored record v{version}. The character and world binding stay unchanged.":
    "Registro almacenado v{version}. El vínculo con el personaje y el mundo no cambia.",
  "Story (optional)": "Historia (opcional)",
  "Story description": "Descripción de la historia",
  "Studio · Roleplay": "Estudio · Rol",
  "The AI reply was saved. Review the proposed canon changes and confirm them explicitly before they are applied.":
    "La respuesta con IA se guardó. Revisa los cambios de canon propuestos y confírmalos explícitamente antes de que se apliquen.",
  "The character bound to this conversation is not in the active character list for this world.":
    "El personaje vinculado a esta conversación no está en la lista activa de personajes de este mundo.",
  "This conversation is preserved as history and no longer accepts new messages or AI replies.":
    "Esta conversación se conserva como historial y ya no acepta mensajes nuevos ni respuestas con IA.",
  Title: "Título",
  "Unknown character": "Personaje desconocido",
  "Unknown story": "Historia desconocida",
  "Where and when does this conversation begin?": "¿Dónde y cuándo comienza esta conversación?",
  "World description": "Descripción del mundo",
  "Write a message before sending.": "Escribe un mensaje antes de enviarlo.",
  "Write as": "Escribir como",
  "Write the next line of the scene...": "Escribe la siguiente línea de la escena...",
  You: "Tú",
  "seq {sequence}": "sec. {sequence}",
  "{count} proposal(s) await your explicit confirmation.":
    "{count} propuesta(s) esperan tu confirmación explícita.",
  pending: "pendiente",
  confirmed: "confirmada",
  rejected: "rechazada",
  conversation: "conversación",

  "A model is required.": "Se requiere un modelo.",
  "A provider name is required.": "Se requiere un nombre de proveedor.",
  "AI engine": "Motor de IA",
  "AI provider created": "Proveedor de IA creado",
  "AI provider deleted": "Proveedor de IA eliminado",
  "AI provider updated": "Proveedor de IA actualizado",
  "AI providers": "Proveedores de IA",
  "AI providers unavailable": "Proveedores de IA no disponibles",
  "API key": "Clave de API",
  "API key (optional)": "Clave de API (opcional)",
  "API keys are stored only in the backend database and are never returned by the API, written to logs or included in exports. Model discovery and connection tests call the provider's /models endpoint from the server.":
    "Las claves de API se guardan solo en la base de datos del backend y nunca se devuelven mediante la API, ni se escriben en los registros ni se incluyen en las exportaciones. El descubrimiento de modelos y las pruebas de conexión llaman al endpoint /models del proveedor desde el servidor.",
  Activate: "Activar",
  "Active AI provider updated": "Proveedor de IA activo actualizado",
  "Active AI status": "Estado de IA activo",
  "Active reply engine": "Motor de respuestas activo",
  "Add AI provider": "Añadir proveedor de IA",
  "Add provider": "Añadir proveedor",
  "Any server that implements OpenAI-compatible /models and /chat/completions.":
    "Cualquier servidor que implemente /models y /chat/completions compatibles con OpenAI.",
  "Applied to the character catalog, portrait cards and roleplay chat panes.":
    "Se aplica al catálogo de personajes, las tarjetas con retrato y los paneles de chat de rol.",
  "At least one collection has more records on the server than were loaded on the first page (up to 100 per collection). Export includes only the loaded records and marks the partial collections.":
    "Al menos una colección tiene más registros en el servidor que los cargados en la primera página (hasta 100 por colección). La exportación incluye solo los registros cargados y marca las colecciones parciales.",
  "Available models": "Modelos disponibles",
  "Back to characters": "Volver a personajes",
  "Base URL": "URL base",
  "Base URL of the OpenAI-compatible API (usually ends in /v1). Trailing slashes are normalized by the server.":
    "URL base de la API compatible con OpenAI (normalmente termina en /v1). El servidor normaliza las barras finales.",
  "Between 0 and 2. Default 0.7.": "Entre 0 y 2. Valor predeterminado 0.7.",
  "Browse the cast as a visual library. Each card carries portrait, name, summary, state, world and narrative context; open chat directly without going through forms.":
    "Explora el reparto como una biblioteca visual. Cada tarjeta muestra retrato, nombre, resumen, estado, mundo y contexto narrativo; abre el chat directamente sin pasar por formularios.",
  "Browse the visual character catalog and open a roleplay conversation directly.":
    "Explora el catálogo visual de personajes y abre directamente una conversación de rol.",
  "Character activity": "Actividad del personaje",
  "Character catalog": "Catálogo de personajes",
  "Character inspector": "Inspector del personaje",
  "Character record": "Registro del personaje",
  "Characters density": "Densidad de personajes",
  "Characters · Roleplay": "Personajes · Rol",
  "Clear selection": "Borrar selección",
  "Complete Spanish interface (default), including routes, dialogs and notices.":
    "Interfaz completa en español (predeterminada), incluidas rutas, diálogos y avisos.",
  "Complete loaded catalog": "Catálogo cargado completo",
  "Configure real server-side AI providers, discover their available models, test connectivity and choose which one answers roleplay replies. Credentials are write-only and never returned to the browser.":
    "Configura proveedores de IA reales en el servidor, descubre sus modelos disponibles, prueba la conectividad y elige cuál responde a las respuestas de rol. Las credenciales son de solo escritura y nunca se devuelven al navegador.",
  Configured: "Configurado",
  "Configured AI providers": "Proveedores de IA configurados",
  "Connection failed": "Conexión fallida",
  "Connection successful": "Conexión correcta",
  "Connection type": "Tipo de conexión",
  "Create a world in Studio and add its first character. The character will appear here as a visual card ready for roleplay chat.":
    "Crea un mundo en Estudio y añade su primer personaje. El personaje aparecerá aquí como una tarjeta visual lista para el chat de rol.",
  "Create provider": "Crear proveedor",
  "Current AI status": "Estado actual de la IA",
  Delete: "Eliminar",
  "Delete AI provider": "Eliminar proveedor de IA",
  "Delete failed": "Error al eliminar",
  "Delete provider": "Eliminar proveedor",
  "Delete {name}? This action cannot be undone.":
    "¿Eliminar {name}? Esta acción no se puede deshacer.",
  "Discover models": "Descubrir modelos",
  "Discovered {count} model(s). Select one to use it as the model.":
    "Se descubrieron {count} modelo(s). Selecciona uno para usarlo como modelo.",
  "Discovery and connection tests use the currently saved provider configuration, not unsaved form edits.":
    "El descubrimiento y las pruebas de conexión usan la configuración guardada del proveedor, no los cambios sin guardar del formulario.",
  "Discovery queries /models for a saved provider using its stored credentials. Save this provider first, then edit it or use the card actions to discover models and test the connection.":
    "El descubrimiento consulta /models de un proveedor guardado usando sus credenciales almacenadas. Guarda primero este proveedor y después edítalo o usa las acciones de la tarjeta para descubrir modelos y probar la conexión.",
  "Drag the canvas to pan. Select a node or connection to inspect and edit its records.":
    "Arrastra el lienzo para desplazarlo. Selecciona un nodo o una conexión para inspeccionar y editar sus registros.",
  "Edit AI provider": "Editar proveedor de IA",
  "Edit in Studio": "Editar en Estudio",
  "English interface. Spanish is the default language.":
    "Interfaz en inglés. El español es el idioma predeterminado.",
  "Environment fallback": "Respaldo del entorno",
  "Every collection fit on the first loaded page. The export is a JSON snapshot of the stored records shown here; it is not a database backup and contains no revision history.":
    "Todas las colecciones caben en la primera página cargada. La exportación es una instantánea JSON de los registros almacenados que se muestran aquí; no es una copia de seguridad de la base de datos ni contiene historial de revisiones.",
  "Exact model identifier sent to the provider in chat/completions requests.":
    "Identificador exacto del modelo enviado al proveedor en las solicitudes chat/completions.",
  "Export loaded records": "Exportar registros cargados",
  "Filter by name, summary, state or world": "Filtrar por nombre, resumen, estado o mundo",
  "Focused event": "Evento enfocado",
  "For example: Local Ollama": "Por ejemplo: Ollama local",
  "Four environments, one shell": "Cuatro entornos, un solo marco",
  "Graph zoom": "Zoom del grafo",
  Inspect: "Inspeccionar",
  "Inspect event": "Inspeccionar evento",
  "Integer between 64 and 32768, or blank for no explicit limit.":
    "Entero entre 64 y 32768, o en blanco para no fijar límite.",
  "Leave blank to keep the stored key": "Déjalo en blanco para conservar la clave almacenada",
  "Loaded records available for export": "Registros cargados disponibles para exportar",
  "Loaded records exported": "Registros cargados exportados",
  "Loading AI providers.": "Cargando proveedores de IA.",
  "Loading AI status.": "Cargando estado de la IA.",
  "Loading characters and worlds.": "Cargando personajes y mundos.",
  "Local Ollama through its OpenAI-compatible /v1 endpoints (default http://127.0.0.1:11434/v1).":
    "Ollama local mediante sus endpoints /v1 compatibles con OpenAI (predeterminado http://127.0.0.1:11434/v1).",
  "Max tokens": "Tokens máximos",
  "Max tokens (optional)": "Tokens máximos (opcional)",
  "Max tokens must be an integer between 64 and 32768, or blank for no limit.":
    "Los tokens máximos deben ser un entero entre 64 y 32768, o quedar en blanco para no fijar límite.",
  Model: "Modelo",
  "Models discovered ({count}): {models}": "Modelos descubiertos ({count}): {models}",
  "Next event": "Evento siguiente",
  "No AI provider is configured. Manual roleplay chat works without AI; add a provider below to enable AI-assisted replies.":
    "No hay ningún proveedor de IA configurado. El chat de rol manual funciona sin IA; añade un proveedor abajo para habilitar las respuestas asistidas por IA.",
  "No characters yet": "Aún no hay personajes",
  "No stored provider yet. Add an OpenAI, OpenAI-compatible or local Ollama provider to enable AI replies and model discovery.":
    "Aún no hay proveedores guardados. Añade un proveedor de OpenAI, compatible con OpenAI u Ollama local para habilitar las respuestas de IA y el descubrimiento de modelos.",
  "No stored relationships touch this node.": "Ninguna relación guardada toca este nodo.",
  "No world context selected": "Sin contexto de mundo seleccionado",
  "Not limited": "Sin límite",
  "Not required": "No requerida",
  "Official OpenAI API at https://api.openai.com/v1.":
    "API oficial de OpenAI en https://api.openai.com/v1.",
  "One structured place for narrative worlds: construct in the Studio, roleplay in Characters, observe in the Observatory and preserve in the Archive. Every view reads the live platform API.":
    "Un lugar estructurado para mundos narrativos: construye en Estudio, juega en Personajes, observa en el Observatorio y preserva en el Archivo. Cada vista lee la API en vivo de la plataforma.",
  "Open Characters": "Abrir Personajes",
  "Open Studio · Locations": "Abrir Estudio · Ubicaciones",
  "Open chat": "Abrir chat",
  OpenAI: "OpenAI",
  Ollama: "Ollama",
  "Optional for OpenAI-compatible and local providers":
    "Opcional para proveedores compatibles con OpenAI y locales",
  "Partial first page": "Primera página parcial",
  "Portrait URL (optional)": "URL del retrato (opcional)",
  "Preservation snapshot": "Instantánea de preservación",
  "Previous event": "Evento anterior",
  Provider: "Proveedor",
  "Provider name": "Nombre del proveedor",
  "Provider registry": "Registro de proveedores",
  "Provider settings are stored server-side. The API key is write-only: it is never returned by the API after saving.":
    "La configuración del proveedor se guarda en el servidor. La clave de API es de solo escritura: la API nunca la devuelve después de guardarla.",
  "Remove stored API key": "Eliminar la clave de API almacenada",
  "Reset view": "Restablecer vista",
  Roleplay: "Rol",
  "Saves apiKey as null so requests are sent without authorization.":
    "Guarda apiKey como null para que las solicitudes se envíen sin autorización.",
  "Select Inspect on a character card to review its stored fields without leaving the visual catalog.":
    "Selecciona Inspeccionar en una tarjeta de personaje para revisar sus campos guardados sin salir del catálogo visual.",
  "Select a character card": "Selecciona una tarjeta de personaje",
  "Select a character, location or connection in the graph to inspect its stored relationships.":
    "Selecciona un personaje, una ubicación o una conexión en el grafo para inspeccionar sus relaciones guardadas.",
  "Select a discovered model": "Selecciona un modelo descubierto",
  "Select a world in the workspace selector to create characters. Existing characters from every world remain visible here.":
    "Selecciona un mundo en el selector del espacio de trabajo para crear personajes. Los personajes existentes de todos los mundos siguen visibles aquí.",
  "Sent only to the backend over the API request; stored server-side and never shown again. Leave blank when editing to keep the current key.":
    "Se envía solo al backend en la solicitud de la API; se almacena en el servidor y nunca se vuelve a mostrar. Déjalo en blanco al editar para conservar la clave actual.",
  "Showing {n} of {m} active characters. Cards read live records from the selected worlds; no placeholder or fabricated characters are displayed.":
    "Mostrando {n} de {m} personajes activos. Las tarjetas leen registros reales de los mundos seleccionados; no se muestran personajes de ejemplo ni inventados.",
  "Stored in character metadata as portraitUrl. Only http(s), root-relative or base64 image URLs are rendered; otherwise a monogram is shown.":
    "Se guarda en los metadatos del personaje como portraitUrl. Solo se renderizan URL de imagen http(s), relativas a la raíz o base64; en caso contrario se muestra un monograma.",
  "Stored in character metadata as portraitUrl; falls back to a monogram.":
    "Se guarda en los metadatos del personaje como portraitUrl; si no, se muestra un monograma.",
  "Stored on server": "Almacenada en el servidor",
  "Stored provider": "Proveedor almacenado",
  Temperature: "Temperatura",
  "Temperature must be a number between 0 and 2.": "La temperatura debe ser un número entre 0 y 2.",
  "Test connection": "Probar conexión",
  "Test saved connection": "Probar conexión guardada",
  "The JSON file contains only the records loaded in this view, not unloaded pages.":
    "El archivo JSON contiene solo los registros cargados en esta vista, no páginas sin cargar.",
  "The active connection comes from server environment variables (NARRATIVE_AI_API_KEY, NARRATIVE_AI_BASE_URL, NARRATIVE_AI_MODEL). Environment credentials are read-only here; adding and activating a stored provider overrides the fallback.":
    "La conexión activa proviene de variables de entorno del servidor (NARRATIVE_AI_API_KEY, NARRATIVE_AI_BASE_URL, NARRATIVE_AI_MODEL). Las credenciales de entorno son de solo lectura aquí; añadir y activar un proveedor almacenado reemplaza el respaldo.",
  "The active provider reported by AI status is not present in the provider list. Refresh to reconcile the view.":
    "El proveedor activo informado por el estado de IA no está en la lista de proveedores. Actualiza para reconciliar la vista.",
  "The approved dark violet palette and typography system. Appearance options are functional and apply immediately.":
    "La paleta oscura violeta aprobada y el sistema tipográfico. Las opciones de apariencia son funcionales y se aplican de inmediato.",
  "The base URL must be a valid http(s) URL without embedded credentials, query string or fragment.":
    "La URL base debe ser una URL http(s) válida sin credenciales incrustadas, cadena de consulta ni fragmento.",
  "The provider returned an empty model list.": "El proveedor devolvió una lista de modelos vacía.",
  "The stored provider and its server-side API key will be removed. If it was active, AI replies fall back to the environment configuration or become unconfigured.":
    "Se eliminarán el proveedor almacenado y su clave de API del servidor. Si estaba activo, las respuestas de IA vuelven a la configuración de entorno o quedan sin configurar.",
  "Timeline navigation": "Navegación de la línea temporal",
  "Zoom in": "Acercar",
  "Zoom out": "Alejar",
  "v{version}": "v{version}",
  "{count} provider(s)": "{count} proveedor(es)",
  "{count} stored relationship(s) touch this node.":
    "{count} relación(es) guardada(s) tocan este nodo.",
  "{position} of {total}": "{position} de {total}",
  "{total} event(s)": "{total} evento(s)",
  "{type}: {name}": "Tipo {type}: {name}",
  "Roleplay chat with characters using manual writing or AI-assisted replies.":
    "Chat de rol con personajes mediante escritura manual o respuestas asistidas por IA.",
  "Visual library of characters with portrait, state and direct access to chat.":
    "Biblioteca visual de personajes con retrato, estado y acceso directo al chat.",
  "All persistent roleplay conversations in the selected world.":
    "Todas las conversaciones de rol persistentes del mundo seleccionado.",
  "Per-environment density for Studio, Characters, Observatory and Archive.":
    "Densidad por entorno para Estudio, Personajes, Observatorio y Archivo.",
  "Configure, discover models and test the active AI provider.":
    "Configura, descubre modelos y prueba el proveedor de IA activo.",
  "Inspect the interactive relationship graph, timeline, events and analysis.":
    "Inspecciona el grafo interactivo de relaciones, la línea temporal, los eventos y el análisis.",
  "Consult the library, current versions, event history and sessions.":
    "Consulta la biblioteca, las versiones actuales, el historial de eventos y las sesiones.",
  "Functional appearance, density, AI providers, navigation and accessibility options.":
    "Opciones funcionales de apariencia, densidad, proveedores de IA, navegación y accesibilidad.",
  "Browse the visual character catalog, inspect each card and open a persistent roleplay conversation directly.":
    "Explora el catálogo visual de personajes, inspecciona cada tarjeta y abre directamente una conversación de rol persistente.",
  Critical: "Crítico",
  High: "Alto",
  Medium: "Medio",
  Low: "Bajo",
  "Loading events.": "Cargando eventos.",
  "Top P must be a number between 0 and 1, or blank.":
    "Top P debe ser un número entre 0 y 1, o quedar vacío.",
  "Context window must be an integer between 256 and 10000000, or blank for the default budget.":
    "La ventana de contexto debe ser un entero entre 256 y 10000000, o quedar vacía para usar el presupuesto por defecto.",
  "Capabilities unprobed": "Capacidades sin sondear",
  "SSE streaming supported": "Streaming SSE compatible",
  "Non-streaming only": "Solo respuestas completas",
  "Temperature: supported": "Temperatura: compatible",
  "Temperature: unsupported": "Temperatura: incompatible",
  "Top P: supported": "Top P: compatible",
  "Top P: unsupported": "Top P: incompatible",
  "Max tokens: supported": "Máx. de tokens: compatible",
  "Max tokens: unsupported": "Máx. de tokens: incompatible",
  "Probed {time}": "Sondeado {time}",
  "Top P": "Top P (núcleo)",
  "Provider default": "Valor del proveedor",
  "Context window": "Ventana de contexto",
  "Default budget (8192)": "Presupuesto por defecto (8192)",
  "Last test passed": "Última prueba correcta",
  "Last test failed": "Última prueba fallida",
  "Probe streaming & chat": "Sondear streaming y chat",
  "Top P (optional)": "Top P (opcional)",
  "Between 0 and 1, or blank to use the provider default.":
    "Entre 0 y 1, o vacío para usar el valor del proveedor.",
  "Disabled: this provider reported no temperature support.":
    "Deshabilitado: este proveedor indicó que no admite temperature.",
  "Disabled: this provider reported no top_p support.":
    "Deshabilitado: este proveedor indicó que no admite top_p.",
  "Disabled: this provider reported no max_tokens support.":
    "Deshabilitado: este proveedor indicó que no admite max_tokens.",
  "Context window (optional)": "Ventana de contexto (opcional)",
  "Used to size recent history vs. narrative memory summaries.":
    "Se usa para equilibrar el historial reciente frente a los resúmenes de memoria narrativa.",
  "Cancelled partial": "Fragmento cancelado",
  "Incomplete reply": "Respuesta incompleta",
  "Narrative context & memory": "Contexto narrativo y memoria",
  "Context & memory inspection": "Inspección de contexto y memoria",
  "Inspect the layered narrative prompt sent to the model. Confirmed canon and narrative memory stay strictly separated.":
    "Inspecciona el prompt narrativo por capas enviado al modelo. El canon confirmado y la memoria narrativa permanecen estrictamente separados.",
  "Building narrative context.": "Construyendo contexto narrativo.",
  "Narrative context unavailable": "Contexto narrativo no disponible",
  "Budget & provider": "Presupuesto y proveedor",
  "Estimated prompt tokens": "Tokens estimados del prompt",
  "default 8192": "por defecto 8192",
  "Recent window": "Ventana reciente",
  "{recent} recent · {summarized} summarized": "{recent} recientes · {summarized} resumidos",
  "Active provider": "Proveedor activo",
  "Confirmed canon": "Canon confirmado",
  "World canon v{version}": "Canon del mundo v{version}",
  "No confirmed canon proposal recorded in this conversation yet.":
    "Aún no hay ninguna propuesta de canon confirmada en esta conversación.",
  "Narrative memory": "Memoria narrativa",
  "Non-canon memory": "Memoria no canónica",
  "Conversation summaries are descriptive recollection, never canon.":
    "Los resúmenes de conversación son recuerdo descriptivo, nunca canon.",
  "No conversation summary or cross-conversation memory has been generated yet.":
    "Aún no se ha generado ningún resumen ni memoria entre conversaciones.",
  "Current summary": "Resumen actual",
  "Related conversation": "Conversación relacionada",
  "seq {from}-{to}": "sec. {from}-{to}",
  "Keywords: {keywords}": "Palabras clave: {keywords}",
  "Relevant relationships": "Relaciones relevantes",
  "Generation cancelled": "Generación cancelada",
  "Any streamed reply fragment has been saved without duplicating messages.":
    "Todo fragmento recibido se guardó sin duplicar mensajes.",
  "The AI reply stream ended unexpectedly.":
    "La transmisión de la respuesta de IA finalizó de forma inesperada.",
  "Manual mode": "Modo manual",
  "Hide context": "Ocultar contexto",
  "Context & memory": "Contexto y memoria",
  Restore: "Restaurar",
  "This conversation is archived and excluded from narrative memory retrieval. Restore it to continue chatting or recover history.":
    "Esta conversación está archivada y excluida de la memoria narrativa. Restáurala para seguir conversando o recuperar su historial.",
  "Previous AI generation was interrupted": "La generación de IA anterior quedó interrumpida",
  "Last AI generation did not complete": "La última generación de IA no se completó",
  "The previous reply stopped before completing. Any saved fragment remains preserved in the thread.":
    "La respuesta anterior se detuvo antes de finalizar. Todo fragmento guardado permanece conservado en el hilo.",
  "Retry AI reply": "Reintentar respuesta IA",
  "Load older messages ({remaining} remaining)":
    "Cargar mensajes anteriores ({remaining} restantes)",
  "Waiting for reply": "Esperando respuesta",
  "Streaming reply": "Transmitiendo respuesta",
  "Contacting active AI provider…": "Contactando al proveedor de IA activo…",
  "Jump to latest": "Ir al último",
  Collapse: "Contraer",
  "Show proposals": "Mostrar propuestas",
  "Model {model} uses layered character, world, canon and non-canon narrative memory. Proposed canon edits stay pending until you confirm them.":
    "El modelo {model} usa capas de personaje, mundo, canon y memoria narrativa no canónica. Los cambios propuestos de canon quedan pendientes hasta que los confirmes.",
  "Manual roleplay writing remains available. Configure an AI provider in Settings → AI to enable AI-assisted replies.":
    "La escritura manual de rol sigue disponible. Configura un proveedor de IA en Configuración → IA para activar respuestas asistidas por IA.",
  "Enter sends manually · Shift+Enter inserts a new line · Ctrl+Enter sends and requests AI reply.":
    "Enter envía manualmente · Shift+Enter inserta nueva línea · Ctrl+Enter envía y solicita respuesta IA.",
  "Cancel generation": "Cancelar generación",
  "Conversation restored": "Conversación restaurada",
  "Restore failed": "No se pudo restaurar",
  "Conversation deleted": "Conversación eliminada",
  "Persistent roleplay conversations bound to a world, a character and an optional story. Write manually at any time; AI replies stream when supported and use layered non-canon memory alongside confirmed canon.":
    "Conversaciones de rol persistentes ligadas a un mundo, un personaje y una historia opcional. Escribe manualmente en cualquier momento; las respuestas de IA transmiten en tiempo real cuando es compatible y usan memoria no canónica junto al canon confirmado.",
  "Show archived conversations": "Mostrar conversaciones archivadas",
  "Restore conversation {title}": "Restaurar conversación {title}",
  "Delete conversation": "Eliminar conversación",
  "Deleting permanently removes this conversation along with its messages, generation records, narrative memory summary and canon proposals.":
    "Eliminar borra permanentemente esta conversación junto con sus mensajes, registros de generación, resumen de memoria narrativa y propuestas de canon.",
  "Delete permanently": "Eliminar permanentemente",
  "Delete {title}? This action cannot be undone.":
    "¿Eliminar {title}? Esta acción no se puede deshacer.",
};
