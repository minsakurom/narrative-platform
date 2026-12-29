# Narrative Platform 2.1 — Auditoría previa (Chat Engine, IA y Memoria Narrativa)

Fecha: 2026-12-29
Alcance: `apps/server`, `apps/web`, `packages/contracts`, `packages/domain`, `packages/storage`, `packages/shared` y tests existentes.
Base auditada: commit `9c136c6` (Narrative Platform 2.0).

Esta auditoría es previa a cualquier cambio de código de la fase 2.1. Describe lo que existe
realmente, sus límites verificados en el código y las carencias que la fase 2.1 debe resolver.
No se asume que una funcionalidad "funcione" por estar anunciada en la interfaz.

## 1. Estado real encontrado

### 1.1 Chat y conversaciones

| Aspecto                                  | Estado real               | Evidencia                                                                                                                                                                   |
| ---------------------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Conversaciones persistentes              | Implementado              | Tabla `conversations` (migración 4), `ConversationRepository`, rutas `/api/v1/conversations` (`GET`, `POST`, `GET /:id`, `PATCH /:id`, `POST /:id/archive`)                 |
| Varias conversaciones por personaje      | Implementado              | `list` filtra por `worldId` y `characterId`; la UI permite crear varias                                                                                                     |
| Mensajes                                 | Implementado, append-only | Tabla `messages` con `UNIQUE (conversation_id, sequence)`; `MessageRepository.append` calcula `max(sequence)+1` en transacción y actualiza `modified_at` de la conversación |
| Orden por actividad                      | Implementado              | `listConversations` ordena por `modified_at DESC, id DESC`; cada mensaje actualiza `modified_at`                                                                            |
| Renombrar                                | Implementado              | `PATCH /conversations/:id` con `expectedVersion`                                                                                                                            |
| Archivar                                 | Implementado              | `POST /conversations/:id/archive`; no hay `restore` ni eliminación ni vista de archivadas en la UI                                                                          |
| Eliminar con confirmación y recuperación | **Ausente**               | No existe `DELETE /conversations/:id`, ni `restore`, ni UI para archivadas                                                                                                  |
| Carga de historial                       | Parcial                   | La UI carga `limit=100&order=asc` (primeros 100 mensajes) y avisa si hay más; no hay paginación para mensajes antiguos ni carga de los más recientes cuando hay >100        |
| Envío por teclado                        | Parcial                   | Solo el botón envía; `Enter` en el textarea inserta salto de línea; no hay atajo para enviar                                                                                |
| Escritura cómoda / área amplia           | Parcial                   | `chat-shell` con sidebar y panel; el composer es un textarea de 3 filas; estilos existentes en `views.css`                                                                  |
| Mensajes diferenciados                   | Parcial                   | `data-role` y estilos por rol; no muestra retrato del personaje en el hilo ni avatar de usuario                                                                             |
| Indicador de generación                  | Parcial                   | Solo estado de botón `loading`; no hay texto de "generando", ni streaming, ni cancelación                                                                                   |
| Streaming real                           | **Ausente**               | `apps/server/src/ai.ts` usa `chat/completions` no-streaming y espera `response.json()`; la UI espera la respuesta completa de `POST /replies`                               |
| Cancelación                              | **Ausente**               | No hay endpoint ni estado de generación cancelable                                                                                                                          |
| Recuperación de generaciones             | **Ausente**               | No existe tabla de generaciones ni persistencia de respuestas parciales/canceladas                                                                                          |
| Scroll inteligente                       | **Ausente**               | No hay control de scroll ni auto-scroll al último mensaje                                                                                                                   |
| Estados de conexión del chat             | Parcial                   | `GET /ai/status` muestra configurado/no configurado; no hay estado de generación ni comprobación de disponibilidad del proveedor en el chat                                 |
| Contexto visible en el chat              | Parcial                   | Cabecera muestra mundo, personaje e historia; no muestra escena, proveedor/modelo ni contexto/memorias usadas                                                               |
| Fuga de claves                           | No detectada              | `apiKey` no aparece en DTOs; logger redacta `authorization`/`cookie`; tests comprueban que la clave no aparece en respuestas                                                |

### 1.2 Motor de IA y proveedores

| Aspecto                            | Estado real             | Evidencia                                                                                                                                                                                                                  |
| ---------------------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Registro persistido de proveedores | Implementado            | Tabla `ai_providers` (migración 5), `AiProviderRepository`, rutas `/api/v1/ai/providers` (CRUD, activate, test, models)                                                                                                    |
| Tipos de proveedor                 | 3 tipos nominales       | `openai`, `openai-compatible`, `ollama`; todos usan el mismo adaptador OpenAI-compatible (`/models`, `/chat/completions`); Ollama solo por `/v1`                                                                           |
| Adaptadores desacoplados           | Parcial                 | Una única implementación `createAiProvider` en `apps/server/src/ai.ts` con ramas mínimas por tipo; no hay interfaz de adaptador por proveedor ni capacidades                                                               |
| Selección de proveedor activo      | Implementado            | Un solo activo, resolución por petición, fallback de entorno, borrar activo deja ninguno                                                                                                                                   |
| Credenciales                       | Implementado (servidor) | Clave en columna `api_key`, DTO expone `hasApiKey`, nunca se devuelve; sin cifrado en reposo (documentado)                                                                                                                 |
| Parámetros                         | Parcial                 | Solo `temperature` (0-2) y `maxTokens` (64-32768 o null); no hay `topP`, ventana de contexto, ni validación por capacidades                                                                                                |
| Streaming                          | **Ausente**             | No se envía `stream: true` ni se parsea SSE; no hay distinción entre proveedores que soportan streaming y los que no                                                                                                       |
| Modelos disponibles                | Parcial                 | `GET /:id/models` consulta `/models` en el momento; no se persiste la lista descubierta; la UI rellena el campo de modelo                                                                                                  |
| Pruebas de conexión                | Parcial                 | `POST /:id/test` solo comprueba `GET /models` (timeout 15s) y devuelve `{ok, models, message, latencyMs}`; **no persiste** el resultado ni detecta capacidades de chat/streaming                                           |
| Disponibilidad / errores           | Implementado básico     | Errores saneados 503 con `details.reason` (`AI_NOT_CONFIGURED`, `AI_PROVIDER_UNREACHABLE`, `AI_PROVIDER_ERROR`, `AI_INVALID_RESPONSE`, `AI_TRANSPORT_UNAVAILABLE`); timeout de reply 45s; cuerpo upstream nunca se reenvía |
| Estado IA (`/ai/status`)           | Implementado            | Forma legada exacta `{configured, provider, model}` para fallback de entorno; proveedor guardado añade `providerId`, `providerName`, `providerType`, `source`                                                              |
| API key en logs/mensajes           | No detectada            | El prompt no contiene clave; errores no incluyen cuerpo upstream; tests lo verifican                                                                                                                                       |

### 1.3 Construcción de contexto actual

`loadReplyContext` en `apps/server/src/routes/conversations.ts`:

- Carga conversación, mundo, personaje, universo e historia opcional.
- Carga los **últimos 100 mensajes** (`list` con `limit: MAX_PAGE_LIMIT=100`, `order: "desc"`) y los invierte.
- `buildNarrativePrompt` envía un único JSON con conversación, universo, mundo, personaje, historia y esos mensajes.
- **No hay capas de memoria**, ni resumen de conversaciones largas, ni recuperación de información relevante, ni relaciones, ni canon confirmado separado, ni control de presupuesto de contexto.
- Si la conversación supera 100 mensajes, los anteriores se **descartan silenciosamente**.
- No hay endpoint para inspeccionar el contexto que se enviará.
- El prompt del sistema exige JSON `{reply, canonProposal}`; el contenido del modelo se normaliza con `aiReplyPayloadSchema`.
- Las propuestas de canon se crean como pendientes y solo se aplican tras confirmación explícita en transacción (`canonProposals.confirm`), que incrementa `canonVersion` del mundo.

### 1.4 Persistencia y migraciones

- SQLite (`better-sqlite3` + Drizzle) y PostgreSQL (`pg` + Drizzle; tests con PGlite embebido).
- Migraciones versionadas con checksum en `schema_migrations`: v1..v5.
- Tablas relevantes: `conversations`, `messages`, `canon_proposals`, `ai_providers`.
- Restricciones `ON DELETE RESTRICT` en conversaciones/mensajes/propuestas: impiden borrar conversaciones con mensajes.
- No existen tablas para generaciones, capacidades de proveedor, resultados de test, resúmenes ni memorias narrativas.
- Tests de persistencia SQLite con archivo y reapertura; conformidad de repositorios compartida SQLite/PGlite.

### 1.5 Contratos API

- `packages/contracts/src/conversation.ts`: `conversationSchema` (strict), `messageSchema`, `canonProposalSchema`, `replyResponseSchema`, `aiStatusResponseSchema` (strict), `aiReplyPayloadSchema` (tolerante).
- `packages/contracts/src/ai-provider.ts`: `aiProviderSchema` strict con campos `id, name, providerType, baseUrl, hasApiKey, model, temperature, maxTokens, isActive, createdAt, updatedAt, version`; requests strict; respuestas de test/modelos strict.
- No hay contratos para streaming/SSE, generaciones, cancelación, contexto visible ni memorias.
- El cliente HTTP (`packages/shared/src/api-client.ts`) solo realiza peticiones JSON con `response.text()` y timeout global; no soporta streaming ni cancelación de generación.

### 1.6 UI de proveedores y chat

- `AiProvidersSection.tsx` + `aiProviderForm.ts`: formulario con tipo, URL base, clave write-only, modelo, temperatura y max tokens; descubrimiento manual de modelos; test de conexión; activación/eliminación. No hay topP, ventana de contexto, ni visualización de resultados/capacidades persistidas.
- `ConversationsSection.tsx` (≈1238 líneas): sidebar con búsqueda/filtro y lista (máx. 100), hilo con mensajes, propuestas de canon siempre visibles, composer con selector de rol, aviso de IA y botón de generar. Sin streaming, cancelar, scroll inteligente, retratos en el hilo, historial paginado, archivadas/restaurar/eliminar.
- `CharactersView.tsx` abre `ConversationsSection` con `initialCharacterId` y botón volver al catálogo.
- Tests de diseño (`design-tokens.test.ts`) fijan tokens y prohíben colores literales fuera de `tokens.css`, gradientes, `backdrop-filter`, `text-shadow`. Tests i18n exigen paridad de placeholders y que toda clave traducida en `es.ts` no sea idéntica al inglés salvo lista permitida.

### 1.7 Tests existentes (estado antes de 2.1)

- Servidor: `app.test.ts`, `api.test.ts`, `conversations.test.ts` (7 tests de chat/canon/AI), `ai-providers.test.ts` (7 tests), `runtime-api.test.ts`, `env.test.ts`, `integration.test.ts`.
- Storage: migraciones SQLite/PGlite, persistencia SQLite, concurrencia, unidad de trabajo y conformidad de repositorios (40 tests).
- Web: componentes, configuración, tokens de diseño, features, i18n, navegación, outcomes, preferencias (70 tests).
- Huecos: no hay tests de streaming/cancelación/desconexión, generaciones persistentes, contexto por capas, resúmenes/memoria, aislamiento entre mundos/personajes, ni recuperación tras reinicio de una generación incompleta.

## 2. Problemas y riesgos identificados

1. **Contexto opaco y sin límites**: se envían hasta 100 mensajes completos sin presupuesto de tokens, sin resumen y sin distinguir canon de memoria; los mensajes antiguos se pierden.
2. **Sin streaming real ni cancelación**: la petición de reply bloquea hasta completar; no hay forma de cancelar ni de recuperar una respuesta parcial. La UI no puede mostrar progreso real.
3. **Parámetros incompletos**: faltan `topP` y ventana de contexto; no hay capacidades por proveedor ni validación contra ellas; las pruebas de conexión no se persisten.
4. **Gestión de conversaciones incompleta**: no hay eliminar con confirmación, restaurar archivadas, historial paginado hacia atrás, ni carga de los mensajes más recientes cuando hay más de 100.
5. **Riesgo de mezcla de contexto**: el prompt actual incluye mundo/personaje/historia de la conversación, pero no hay un selector formal que garantice filtrado por mundo/personaje en relaciones y memorias, ni exclusión de archivados.
6. **Duplicación potencial**: cualquier resumen/memoria futura debe separar por secuencia cubierta para no duplicar mensajes recientes.
7. **Contratos estrictos y tests existentes**: ampliar DTOs de proveedor o cambiar la forma de `/ai/status` rompería tests 2.0; los campos nuevos deben ser aditivos/opcionales y preservar las formas existentes cuando no se usan.
8. **Eliminación con FKs RESTRICT**: borrar una conversación requiere limpiar antes propuestas, mensajes, generaciones y memorias en una transacción.
9. **Streaming entre proveedores**: no se puede asumir que todo servidor "OpenAI-compatible" soporte SSE; hay que intentar streaming, detectar SSE real y caer explícitamente a no-streaming (sin simular texto progresivo) cuando corresponda.
10. **Cifrado de claves**: sigue sin cifrarse en reposo (limitación documentada que se mantiene).

## 3. Plan de implementación 2.1 (sin reescribir la base 2.0)

1. **Auditoría** (este documento).
2. **Dominio, contratos y migración v6 compatible**:
   - Proveedor: `topP`, `contextWindow`, `capabilities` (streaming, temperature, topP, maxTokens, modelDiscovery, probedAt), `lastTest*`, `discoveredModels`.
   - Generaciones (`ai_generations`): estados `pending|streaming|completed|cancelled|failed|interrupted`, `partialContent`, `messageId` preasignado, proveedor/modelo, error saneado.
   - Memorias narrativas (`narrative_memories`): resumen por conversación con alcance mundo+personaje+conversación, palabras clave, rango de secuencias cubierto.
   - Conversaciones: `restore` y `delete` transaccional.
3. **Adaptador multi-proveedor con streaming real**:
   - Interfaz de conexión con capacidades; envío de parámetros solo si están configurados y soportados.
   - `generateReplyStream`: SSE (`stream: true`) parseado incrementalmente, extracción progresiva del campo `reply`, cancelación por `AbortSignal`, timeout; si el proveedor responde JSON plano se entrega como resultado no-streaming (sin fingir progreso); si un proveedor no verificado rechaza `stream: true` con 400/422 se reintenta una vez sin streaming.
   - `probeCapabilities`: prueba real de `/models` y de una petición de chat mínima en streaming; persiste capacidades y resultado.
   - `POST /:id/test` y `GET /:id/models` persisten resultado/descubrimiento sin cambiar su forma de respuesta.
4. **Rutas de chat**:
   - `POST /conversations/:id/replies/stream` (SSE con eventos `start`, `delta`, `done`, `error`, `cancelled`), cancelación `POST /conversations/:id/generations/:generationId/cancel`, listado `GET /conversations/:id/generations`.
   - Persistencia atómica del mensaje final + propuesta + generación; en cancelación/desconexión/error se guarda la respuesta parcial como mensaje marcado incompleto (sin duplicados por `messageId` preasignado).
   - Recuperación al arranque: generaciones `pending/streaming` huérfanas pasan a `interrupted` y conservan su parcial.
   - Endpoints de contexto visible `GET /conversations/:id/context` (8 capas A-H, memorias recuperadas, canon confirmado, proveedor/modelo), `POST /conversations/:id/restore`, `DELETE /conversations/:id`.
5. **Narrative Memory Engine** (`apps/server/src/narrative-context.ts`):
   - Capas A-H disjuntas: identidad del personaje, universo, mundo, canon confirmado (propuestas confirmadas + versión de canon), historia/escena actual, relaciones relevantes del personaje en el mundo, memoria narrativa (resumen de la conversación y resúmenes relevantes de otras conversaciones activas del mismo mundo+personaje recuperados por solapamiento léxico sin base vectorial), historial reciente.
   - Resumen extractivo determinista y persistente de mensajes antiguos; ventana reciente acotada por número de mensajes y presupuesto aproximado de tokens (ventana de contexto del proveedor o valor conservador por defecto).
   - Separación estricta: solo propuestas confirmadas cuentan como canon; la memoria de conversación se etiqueta como no-canon; las propuestas pendientes no se incluyen en el prompt.
   - Aislamiento: filtros por `worldId` y `characterId`, exclusión de conversaciones archivadas como fuente de memoria y de relaciones/historias archivadas.
6. **Cliente compartido y UI**:
   - Cliente HTTP con método de streaming SSE (fetch + ReadableStream + parseo de eventos + cancelación) y métodos de generaciones/contexto/restore/delete/probe.
   - Chat 2.1: área amplia, mensajes diferenciados con retrato/monograma, envío con botón/Enter (Shift+Enter nueva línea), streaming real con indicador y cancelar, scroll inteligente, carga de historial paginada, estados de conexión/proveedor/modelo, contexto compacto y panel de transparencia (capas, memorias, canon, resumen), gestión de conversaciones (renombrar, archivar, restaurar, eliminar con confirmación, archivadas visibles), propuestas de canon plegadas/visibles.
   - Proveedores: topP, ventana de contexto, streaming/capacidades, resultados de test persistidos, modelos descubiertos persistidos, campos deshabilitados cuando la capacidad es incompatible.
7. **Tests y documentación**: tests nuevos de chat/streaming/cancelación/desconexión/recuperación, IA/capacidades/proveedores simulados, memoria/relevancia/aislamiento/persistencia; actualizar `AI-PROVIDERS.md` y `SETUP.md`; crear `CHAT-ENGINE.md` y `NARRATIVE-MEMORY.md`.

## 4. Limitaciones que se mantienen y se declararán

- Las pruebas usarán proveedores simulados (fetch/HTTP local) y SQLite/PGlite; no se afirmará conectividad real con OpenAI u Ollama.
- La recuperación de memoria es léxica y extractiva (sin embeddings ni base vectorial), suficiente para relevancia determinista y testeable, no un sistema semántico avanzado.
- Las claves siguen almacenándose sin cifrado en reposo en la base de datos local.
- Los proveedores "OpenAI-compatible" no garantizan compatibilidad universal; el comportamiento real depende de lo que expongan y se documenta con pruebas de conexión/capacidades y fallback explícito.
