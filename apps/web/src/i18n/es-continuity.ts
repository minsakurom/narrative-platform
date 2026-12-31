/**
 * Spanish translations for the Continuity Engine (phase 2.2) interface:
 * continuities, genealogy, memory/canon policies and explicit inheritance.
 */
export const continuityTranslations: Readonly<Record<string, string>> = {
  Continuities: "Continuidades",
  Continuity: "Continuidad",
  "Studio · Narrative continuities": "Estudio · Continuidades narrativas",
  "Narrative continuities isolate memory, canon and conversations inside each world. Every world keeps exactly one main continuity and any explicit branches forked from it.":
    "Las continuidades narrativas aíslan memoria, canon y conversaciones dentro de cada mundo. Cada mundo conserva exactamente una continuidad principal y las ramas explícitas bifurcadas desde ella.",
  "Narrative continuities isolate memory, canon and conversations inside each world. Forks never inherit automatically: select each memory or confirmed canon event explicitly and keep an immutable snapshot.":
    "Las continuidades narrativas aíslan memoria, canon y conversaciones dentro de cada mundo. Las bifurcaciones nunca heredan automáticamente: selecciona explícitamente cada recuerdo o acontecimiento canónico confirmado y conserva una instantánea inmutable.",
  "Choose a world in the workspace selector to inspect its continuities and narrative memory.":
    "Elige un mundo en el selector del espacio de trabajo para inspeccionar sus continuidades y memoria narrativa.",
  "New continuity": "Nueva continuidad",
  "Loading continuities.": "Cargando continuidades.",
  "Continuities unavailable": "Continuidades no disponibles",
  "World continuities": "Continuidades del mundo",
  "No continuity is available for this world.":
    "No hay ninguna continuidad disponible para este mundo.",
  "Forked from {name}": "Bifurcada desde {name}",
  "Root continuity": "Continuidad raíz",
  "Archiving a continuity hides it from new chats without deleting its messages, memories or canon records.":
    "Archivar una continuidad la oculta de nuevos chats sin eliminar sus mensajes, recuerdos ni registros de canon.",
  "Active continuity": "Continuidad activa",
  "Narrative reality": "Realidad narrativa",
  "Main reality": "Realidad principal",
  "Branch reality ({type})": "Realidad derivada ({type})",
  "Parent continuity": "Continuidad padre",
  "Inheritance mode": "Modo de herencia",
  "Fork continuity": "Bifurcar continuidad",
  "Inherit memories": "Heredar recuerdos",
  Reactivate: "Reactivar",
  "Genealogy & policies": "Genealogía y políticas",
  "Review the lineage of {name} and decide how its memory and canon behave.":
    "Revisa el linaje de {name} y decide cómo se comportan su memoria y su canon.",
  Lineage: "Linaje",
  "Loading genealogy.": "Cargando genealogía.",
  "Lineage unavailable": "Linaje no disponible",
  Ancestors: "Antepasados",
  "This continuity has no parent branch.": "Esta continuidad no tiene una rama padre.",
  "Descendant branches": "Ramas descendientes",
  "No branches fork from this continuity yet.":
    "Todavía no hay ramas bifurcadas desde esta continuidad.",
  "Continuity memories": "Recuerdos de la continuidad",
  "Individual memories stay scoped to a character; collective memories require explicit sharing before they can be retrieved or inherited.":
    "Los recuerdos individuales permanecen limitados a un personaje; los recuerdos colectivos requieren compartirse explícitamente antes de poder recuperarse o heredarse.",
  "Loading continuity memories.": "Cargando recuerdos de la continuidad.",
  "Memories unavailable": "Recuerdos no disponibles",
  "No memories in this continuity": "No hay recuerdos en esta continuidad",
  "Narrative memories are created from conversation summaries or shared explicitly from this panel once a summary exists.":
    "Los recuerdos narrativos se crean a partir de resúmenes de conversación o se comparten explícitamente desde este panel una vez que existe un resumen.",
  "Collective memory": "Memoria colectiva",
  "Individual memory": "Memoria individual",
  Shared: "Compartido",
  "Not shared": "No compartido",
  "Experienced by {character} · remembered by {remembered}":
    "Experimentado por {character} · recordado por {remembered}",
  "Sharing justification: {justification}": "Justificación de compartición: {justification}",
  "Make individual only": "Convertir en individual",
  "Share collectively": "Compartir colectivamente",
  "Inherited memories & canon": "Recuerdos heredados y canon",
  "Inherited items are immutable snapshots with their source continuity, conversation and author metadata preserved.":
    "Los elementos heredados son instantáneas inmutables que conservan su continuidad de origen, conversación y metadatos de autoría.",
  "Inherited items unavailable": "Elementos heredados no disponibles",
  "This continuity has not inherited memories or canon events. Fork it or use Inherit memories to take an explicit snapshot.":
    "Esta continuidad no ha heredado recuerdos ni acontecimientos canónicos. Bifurca desde ella o usa Heredar recuerdos para tomar una instantánea explícita.",
  "Inherited canon event": "Acontecimiento canónico heredado",
  "Inherited collective memory": "Recuerdo colectivo heredado",
  "Inherited individual memory": "Recuerdo individual heredado",
  "From {name}": "Desde {name}",
  "Snapshot by {who} · {when}": "Instantánea de {who} · {when}",
  "Continuity forked": "Continuidad bifurcada",
  "Inheritance applied": "Herencia aplicada",
  "{count} snapshot(s) recorded.": "{count} instantánea(s) registrada(s).",
  "Non-destructive": "No destructivo",
  "Each character only recalls its own conversation summaries.":
    "Cada personaje solo recuerda sus propios resúmenes de conversación.",
  "Enables retrieval of memories explicitly marked as shared.":
    "Permite recuperar recuerdos marcados explícitamente como compartidos.",
  "Cross-conversation retrieval": "Recuperación entre conversaciones",
  "Lets other conversations in this continuity recall stored memories.":
    "Permite que otras conversaciones de esta continuidad recuerden recuerdos almacenados.",
  "Disabling a modality blocks new retrievals without destroying stored memories; enabling collective memory never publishes individual memories automatically.":
    "Desactivar una modalidad bloquea nuevas recuperaciones sin destruir los recuerdos almacenados; activar la memoria colectiva nunca publica automáticamente los recuerdos individuales.",
  "Memory policy": "Política de memoria",
  "Save memory policy": "Guardar política de memoria",
  "Memory policy updated": "Política de memoria actualizada",
  "Canon policy": "Política de canon",
  "Multilevel canon": "Canon multinivel",
  "Inherit world canon": "Heredar canon del mundo",
  "World-scoped confirmed canon applies to this continuity.":
    "El canon confirmado con ámbito de mundo se aplica a esta continuidad.",
  "Allow continuity canon": "Permitir canon de continuidad",
  "Confirmed proposals scoped to this continuity stay local to it.":
    "Las propuestas confirmadas con ámbito de esta continuidad permanecen locales a ella.",
  "Canon and memory stay separate: only explicitly confirmed proposals become canon, and confirming canon in a branch never changes the main continuity automatically.":
    "El canon y la memoria permanecen separados: solo las propuestas confirmadas explícitamente se convierten en canon, y confirmar canon en una rama nunca modifica automáticamente la continuidad principal.",
  "Save canon policy": "Guardar política de canon",
  "Canon policy updated": "Política de canon actualizada",
  "A continuity name is required.": "Se requiere un nombre de continuidad.",
  "Continuity created": "Continuidad creada",
  "A new branch starts isolated: it does not read from or dynamically inherit from another continuity.":
    "Una nueva rama comienza aislada: no lee ni hereda dinámicamente de otra continuidad.",
  "Create continuity": "Crear continuidad",
  "Creates an isolated branch from {name}. Only the items you select are copied as immutable snapshots with their provenance.":
    "Crea una rama aislada desde {name}. Solo los elementos que selecciones se copian como instantáneas inmutables con su procedencia.",
  "Create branch": "Crear rama",
  "Selected snapshot items (optional)": "Elementos seleccionados para la instantánea (opcional)",
  "Nothing is inherited automatically. Leave everything unchecked for a fully isolated branch.":
    "Nada se hereda automáticamente. Deja todo desmarcado para una rama completamente aislada.",
  "Loading inheritable items.": "Cargando elementos heredables.",
  "Inheritable items unavailable": "Elementos heredables no disponibles",
  "No inheritable memories or confirmed canon events exist in the source yet.":
    "Todavía no existen recuerdos heredables ni acontecimientos canónicos confirmados en el origen.",
  "Inherit into {name}": "Heredar en {name}",
  "Copies the selected items as immutable snapshots into this continuity. Later changes at the source never mutate the snapshot.":
    "Copia los elementos seleccionados como instantáneas inmutables en esta continuidad. Los cambios posteriores en el origen nunca modifican la instantánea.",
  "Inherit selected": "Heredar seleccionados",
  "Source continuity": "Continuidad de origen",
  "This source continuity has no eligible items to inherit.":
    "Esta continuidad de origen no tiene elementos elegibles para heredar.",
  "Confirmed canon event": "Acontecimiento canónico confirmado",
  "Select at least one item to inherit.": "Selecciona al menos un elemento para heredar.",
  "No active source continuity": "Sin continuidad de origen activa",
  "There is no other active continuity in this world that could provide a snapshot.":
    "No hay otra continuidad activa en este mundo que pueda proporcionar una instantánea.",
  "Continuity archived": "Continuidad archivada",
  "Continuity reactivated": "Continuidad reactivada",
  "Memory shared": "Recuerdo compartido",
  "Memory made individual": "Recuerdo convertido en individual",
  "Narrative continuity": "Continuidad narrativa",
  "All continuities": "Todas las continuidades",
  "Conversations stay inside their continuity; history is never shared silently.":
    "Las conversaciones permanecen dentro de su continuidad; el historial nunca se comparte de forma silenciosa.",
  "Select an active continuity for the conversation.":
    "Selecciona una continuidad activa para la conversación.",
  "Viewing continuity {name}": "Viendo la continuidad {name}",
  "The previous conversation remains unchanged and its full history is preserved.":
    "La conversación anterior permanece intacta y se conserva todo su historial.",
  "Other continuity": "Otra continuidad",
  "Continuity record pending": "Registro de continuidad pendiente",
  "Change continuity": "Cambiar continuidad",
  "Inspect the layered narrative prompt sent to the model. Confirmed canon, inherited snapshots and local or collective memory stay strictly separated.":
    "Inspecciona el prompt narrativo por capas enviado al modelo. El canon confirmado, las instantáneas heredadas y la memoria local o colectiva permanecen estrictamente separados.",
  "Individual {state}": "Individual: {state}",
  "Collective {state}": "Colectiva {state}",
  "Cross-conversation {state}": "Entre conversaciones {state}",
  on: "activa",
  off: "inactiva",
  "World canon {state}": "Canon del mundo {state}",
  inherited: "heredado",
  isolated: "aislado",
  "Continuity canon {state}": "Canon de continuidad {state}",
  enabled: "habilitado",
  disabled: "deshabilitado",
  "No confirmed canon proposal recorded for this continuity yet.":
    "Todavía no hay ninguna propuesta de canon confirmada para esta continuidad.",
  "World canon": "Canon del mundo",
  "Continuity canon": "Canon de continuidad",
  "Inherited canon snapshots": "Instantáneas de canon heredado",
  "Inherited canon": "Canon heredado",
  "Snapshot {when}": "Instantánea {when}",
  "Pending proposals are excluded from context until you confirm them explicitly.":
    "Las propuestas pendientes quedan excluidas del contexto hasta que las confirmes explícitamente.",
  "Immutable snapshot": "Instantánea inmutable",
  "This continuity has not inherited any memory snapshot.":
    "Esta continuidad no ha heredado ninguna instantánea de memoria.",
  "Inherited memory": "Memoria heredada",
  "Selected {when}": "Seleccionada {when}",
  "Individual memories stay scoped to this continuity and character; collective memories appear only when explicitly shared.":
    "Los recuerdos individuales permanecen limitados a esta continuidad y personaje; los recuerdos colectivos aparecen solo cuando se comparten explícitamente.",
  "No summary recorded for this conversation yet.":
    "Todavía no hay ningún resumen registrado para esta conversación.",
  "Current conversation summary": "Resumen de la conversación actual",
  "Own memory retrieval": "Recuperación de memoria propia",
  "No memory from another conversation in this continuity matched this scene.":
    "Ningún recuerdo de otra conversación de esta continuidad coincide con esta escena.",
  "Individual memory retrieval is disabled for this continuity.":
    "La recuperación de memoria individual está deshabilitada para esta continuidad.",
  Inherited: "Heredado",
  "Shared collective memories": "Recuerdos colectivos compartidos",
  "No shared collective memories are available to this character.":
    "No hay recuerdos colectivos compartidos disponibles para este personaje.",
  "Collective memory is disabled for this continuity.":
    "La memoria colectiva está deshabilitada para esta continuidad.",
  "Shared {when}": "Compartido {when}",
  "Recent history": "Historial reciente",
  "{count} recent message(s) included without duplicating summary coverage.":
    "{count} mensaje(s) reciente(s) incluido(s) sin duplicar la cobertura del resumen.",
  main: "principal",
  alternate: "alternativa",
  experimental: "experimental (rama)",
  active: "activa",
  archived: "archivada",
  individual: "individual (personaje)",
  collective: "colectiva",
  selected_snapshot: "instantánea seleccionada",
};
