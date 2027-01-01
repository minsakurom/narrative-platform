import { useState } from "react";
import { parseCharacterCard } from "@narrative/contracts";
import type {
  CharacterDto,
  LocationDto,
  LocationTypeDto,
  RelationshipDto,
  StoryDto,
  StoryStatusDto,
  UniverseDto,
  WorldDto,
} from "@narrative/contracts";
import { FormDialog, type FormSubmitResult } from "../components/FormDialog";
import { InlineNotice } from "./shared";
import { mutationFailureView } from "../data/outcomes";
import { parseJsonObjectInput, prettyJson } from "../format";
import { useApp } from "../state/app-context";
import { useToast } from "../components/Toast";
import { t } from "../i18n";

const STORY_STATUS_OPTIONS = ["draft", "in_progress", "completed", "archived"] as const;
const LOCATION_TYPE_OPTIONS = [
  "region",
  "settlement",
  "building",
  "room",
  "landmark",
  "other",
] as const satisfies readonly LocationTypeDto[];

function parseMetadata(raw: string): ReturnType<typeof parseJsonObjectInput> {
  return parseJsonObjectInput(raw);
}

export interface EditDialogProps<T> {
  readonly onClose: () => void;
  readonly onUpdated: (updated: T) => void;
}

export function EditUniverseDialog({
  universe,
  onClose,
  onUpdated,
}: EditDialogProps<UniverseDto> & { readonly universe: UniverseDto }) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState(universe.name);
  const [description, setDescription] = useState(universe.description);
  const [metadata, setMetadata] = useState(prettyJson(universe.metadata));

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A universe name is required.") };
    const parsedMetadata = parseMetadata(metadata);
    if (parsedMetadata === null) {
      return { ok: false, message: t("Metadata must be a valid JSON object.") };
    }
    try {
      const updated = await app.client.updateUniverse(universe.id, {
        name: trimmed,
        description: description.trim(),
        metadata: parsedMetadata,
        expectedVersion: universe.version,
      });
      toast.notify({ tone: "success", title: t("Universe updated"), description: updated.name });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit universe")}
      description={t(
        "Stored record v{version}. Saving uses expectedVersion so concurrent changes are rejected.",
        { version: universe.version },
      )}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Metadata (JSON object)")}</span>
        <textarea
          className="textarea mono"
          name="metadata"
          value={metadata}
          onChange={(event) => setMetadata(event.target.value)}
          rows={4}
          spellCheck={false}
        />
      </label>
    </FormDialog>
  );
}

export function EditWorldDialog({
  world,
  onClose,
  onUpdated,
}: EditDialogProps<WorldDto> & { readonly world: WorldDto }) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState(world.name);
  const [description, setDescription] = useState(world.description);
  const [canonVersion, setCanonVersion] = useState(String(world.canonVersion));
  const [metadata, setMetadata] = useState(prettyJson(world.metadata));

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A world name is required.") };
    const parsedCanon = Number(canonVersion);
    if (!Number.isInteger(parsedCanon) || parsedCanon < 1) {
      return { ok: false, message: t("Canon version must be a positive whole number.") };
    }
    const parsedMetadata = parseMetadata(metadata);
    if (parsedMetadata === null) {
      return { ok: false, message: t("Metadata must be a valid JSON object.") };
    }
    try {
      const updated = await app.client.updateWorld(world.id, {
        name: trimmed,
        description: description.trim(),
        canonVersion: parsedCanon,
        metadata: parsedMetadata,
        expectedVersion: world.version,
      });
      toast.notify({ tone: "success", title: t("World updated"), description: updated.name });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit world")}
      description={t(
        "Stored record v{version}. The universe assignment is immutable in the backend contract.",
        { version: world.version },
      )}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Canon version")}</span>
        <input
          className="input"
          type="number"
          min={1}
          step={1}
          name="canonVersion"
          value={canonVersion}
          onChange={(event) => setCanonVersion(event.target.value)}
          required
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Metadata (JSON object)")}</span>
        <textarea
          className="textarea mono"
          name="metadata"
          value={metadata}
          onChange={(event) => setMetadata(event.target.value)}
          rows={3}
          spellCheck={false}
        />
      </label>
    </FormDialog>
  );
}

export function EditStoryDialog({
  story,
  onClose,
  onUpdated,
}: EditDialogProps<StoryDto> & { readonly story: StoryDto }) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState(story.name);
  const [description, setDescription] = useState(story.description);
  const [status, setStatus] = useState<StoryStatusDto>(story.status);

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A story name is required.") };
    try {
      const updated = await app.client.updateStory(story.id, {
        name: trimmed,
        description: description.trim(),
        status,
        expectedVersion: story.version,
      });
      toast.notify({ tone: "success", title: t("Story updated"), description: updated.name });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit story")}
      description={t("Stored record v{version}.", { version: story.version })}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Status")}</span>
        <select
          className="select"
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value as StoryStatusDto)}
        >
          {STORY_STATUS_OPTIONS.map((item) => (
            <option key={item} value={item}>
              {t(item)}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

export function EditCharacterDialog({
  character,
  onClose,
  onUpdated,
}: EditDialogProps<CharacterDto> & { readonly character: CharacterDto }) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState(character.name);
  const [description, setDescription] = useState(character.description);
  const [status, setStatus] = useState(character.currentState.status);
  const [conditions, setConditions] = useState(character.currentState.conditions.join(", "));
  const [traits, setTraits] = useState(character.personality.traits.join(", "));
  const [temperament, setTemperament] = useState(character.personality.temperament ?? "");
  const [portraitUrl, setPortraitUrl] = useState(
    typeof character.metadata["portraitUrl"] === "string"
      ? (character.metadata["portraitUrl"] as string)
      : "",
  );
  const initialCard = parseCharacterCard(character.metadata);
  const [scenario, setScenario] = useState(initialCard.scenario);
  const [firstMessage, setFirstMessage] = useState(initialCard.firstMessage);
  const [exampleDialogue, setExampleDialogue] = useState(initialCard.exampleDialogue);
  const [creatorNotes, setCreatorNotes] = useState(initialCard.creatorNotes);
  const [tags, setTags] = useState(initialCard.tags.join(", "));

  function listFromCsv(raw: string): readonly string[] {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const part of raw.split(",")) {
      const trimmed = part.trim();
      if (trimmed.length === 0 || seen.has(trimmed)) continue;
      seen.add(trimmed);
      result.push(trimmed);
    }
    return result;
  }

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A character name is required.") };
    const trimmedStatus = status.trim();
    if (trimmedStatus.length === 0) {
      return { ok: false, message: t("A current state label is required.") };
    }
    try {
      const nextMetadata = { ...character.metadata };
      const trimmedPortrait = portraitUrl.trim();
      if (trimmedPortrait.length > 0) {
        nextMetadata["portraitUrl"] = trimmedPortrait;
      } else {
        delete nextMetadata["portraitUrl"];
      }
      const card = parseCharacterCard({
        scenario,
        firstMessage,
        exampleDialogue,
        creatorNotes,
        tags: listFromCsv(tags),
      });
      const cardFields: ReadonlyArray<readonly [string, string]> = [
        ["scenario", card.scenario],
        ["firstMessage", card.firstMessage],
        ["exampleDialogue", card.exampleDialogue],
        ["creatorNotes", card.creatorNotes],
      ];
      for (const [key, value] of cardFields) {
        if (value.length > 0) nextMetadata[key] = value;
        else delete nextMetadata[key];
      }
      delete nextMetadata["first_mes"];
      delete nextMetadata["mes_example"];
      delete nextMetadata["creator_notes"];
      if (card.tags.length > 0) nextMetadata["tags"] = [...card.tags];
      else delete nextMetadata["tags"];
      const updated = await app.client.updateCharacter(character.id, {
        name: trimmed,
        description: description.trim(),
        personality: {
          ...character.personality,
          traits: [...listFromCsv(traits)],
          temperament: temperament.trim().length > 0 ? temperament.trim() : null,
        },
        currentState: {
          ...character.currentState,
          status: trimmedStatus,
          conditions: [...listFromCsv(conditions)],
        },
        metadata: nextMetadata,
        expectedVersion: character.version,
      });
      toast.notify({ tone: "success", title: t("Character updated"), description: updated.name });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit character")}
      description={t(
        "Stored record v{version}. Comma-separated lists are trimmed and de-duplicated.",
        { version: character.version },
      )}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Current state")}</span>
        <input
          className="input"
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          required
          maxLength={64}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Conditions (comma separated)")}</span>
        <input
          className="input"
          name="conditions"
          value={conditions}
          onChange={(event) => setConditions(event.target.value)}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Personality traits (comma separated)")}</span>
        <input
          className="input"
          name="traits"
          value={traits}
          onChange={(event) => setTraits(event.target.value)}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Temperament")}</span>
        <input
          className="input"
          name="temperament"
          value={temperament}
          onChange={(event) => setTemperament(event.target.value)}
          maxLength={200}
          autoComplete="off"
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Portrait URL (optional)")}</span>
        <input
          className="input"
          name="portraitUrl"
          type="url"
          value={portraitUrl}
          onChange={(event) => setPortraitUrl(event.target.value)}
          maxLength={2000}
          placeholder="https://…"
          autoComplete="off"
        />
        <span className="field__hint">
          {t(
            "Stored in character metadata as portraitUrl. Only http(s), root-relative or base64 image URLs are rendered; otherwise a monogram is shown.",
          )}
        </span>
      </label>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
      <fieldset className="character-card-fields">
        <legend>{t("Character card")}</legend>
        <p className="field__hint">
          {t(
            "Card fields are optional, stored in character metadata and injected into narrative prompts.",
          )}
        </p>
        <label className="field">
          <span className="field__label">{t("Tags (comma separated)")}</span>
          <input
            className="input"
            name="tags"
            value={tags}
            onChange={(event) => setTags(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Scenario")}</span>
          <textarea
            className="textarea"
            name="scenario"
            value={scenario}
            onChange={(event) => setScenario(event.target.value)}
            rows={2}
            maxLength={4000}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Greeting")}</span>
          <textarea
            className="textarea"
            name="firstMessage"
            value={firstMessage}
            onChange={(event) => setFirstMessage(event.target.value)}
            rows={3}
            maxLength={8000}
          />
          <span className="field__hint">
            {t("Optional opening message that can be inserted into a new or empty chat.")}
          </span>
        </label>
        <label className="field">
          <span className="field__label">{t("Example dialogue")}</span>
          <textarea
            className="textarea"
            name="exampleDialogue"
            value={exampleDialogue}
            onChange={(event) => setExampleDialogue(event.target.value)}
            rows={3}
            maxLength={12000}
          />
        </label>
        <label className="field">
          <span className="field__label">{t("Creator notes")}</span>
          <textarea
            className="textarea"
            name="creatorNotes"
            value={creatorNotes}
            onChange={(event) => setCreatorNotes(event.target.value)}
            rows={2}
            maxLength={4000}
          />
        </label>
      </fieldset>
    </FormDialog>
  );
}

export function EditLocationDialog({
  location,
  parentOptions,
  onClose,
  onUpdated,
}: EditDialogProps<LocationDto> & {
  readonly location: LocationDto;
  readonly parentOptions: readonly { readonly id: string; readonly name: string }[];
}) {
  const app = useApp();
  const toast = useToast();
  const [name, setName] = useState(location.name);
  const [description, setDescription] = useState(location.description);
  const [locationType, setLocationType] = useState<LocationTypeDto>(location.locationType);
  const [parentId, setParentId] = useState(location.parentId ?? "");

  async function submit(): Promise<FormSubmitResult> {
    const trimmed = name.trim();
    if (trimmed.length === 0) return { ok: false, message: t("A location name is required.") };
    try {
      const updated = await app.client.updateLocation(location.id, {
        name: trimmed,
        description: description.trim(),
        locationType,
        parentId: parentId.length > 0 ? parentId : null,
        expectedVersion: location.version,
      });
      toast.notify({ tone: "success", title: t("Location updated"), description: updated.name });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit location")}
      description={t(
        "Stored record v{version}. A location cannot be its own parent or create a cycle.",
        { version: location.version },
      )}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <label className="field">
        <span className="field__label">{t("Name")}</span>
        <input
          className="input"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          maxLength={160}
          autoComplete="off"
        />
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">{t("Type")}</span>
          <select
            className="select"
            name="locationType"
            value={locationType}
            onChange={(event) => setLocationType(event.target.value as LocationTypeDto)}
          >
            {LOCATION_TYPE_OPTIONS.map((type) => (
              <option key={type} value={type}>
                {t(type)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">{t("Parent location")}</span>
          <select
            className="select"
            name="parentId"
            value={parentId}
            onChange={(event) => setParentId(event.target.value)}
          >
            <option value="">{t("None (top level)")}</option>
            {parentOptions
              .filter((option) => option.id !== location.id)
              .map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <label className="field">
        <span className="field__label">{t("Description")}</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={3}
          maxLength={2000}
        />
      </label>
    </FormDialog>
  );
}

export function EditRelationshipDialog({
  relationship,
  sourceLabel,
  targetLabel,
  onClose,
  onUpdated,
}: EditDialogProps<RelationshipDto> & {
  readonly relationship: RelationshipDto;
  readonly sourceLabel: string;
  readonly targetLabel: string;
}) {
  const app = useApp();
  const toast = useToast();
  const [attributes, setAttributes] = useState(prettyJson(relationship.attributes));
  const [metadata, setMetadata] = useState(prettyJson(relationship.metadata));

  async function submit(): Promise<FormSubmitResult> {
    const parsedAttributes = parseJsonObjectInput(attributes);
    if (parsedAttributes === null) {
      return { ok: false, message: t("Attributes must be a valid JSON object.") };
    }
    const parsedMetadata = parseJsonObjectInput(metadata);
    if (parsedMetadata === null) {
      return { ok: false, message: t("Metadata must be a valid JSON object.") };
    }
    try {
      const updated = await app.client.updateRelationship(relationship.id, {
        attributes: parsedAttributes,
        metadata: parsedMetadata,
        expectedVersion: relationship.version,
      });
      toast.notify({
        tone: "success",
        title: t("Relationship updated"),
        description: t(updated.relationshipType),
      });
      onUpdated(updated);
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Edit relationship")}
      description={t(
        "Stored record v{version}. Type, direction and endpoints are fixed by the domain contract; attributes and metadata can be updated.",
        { version: relationship.version },
      )}
      submitLabel={t("Save changes")}
      onClose={onClose}
      onSubmit={submit}
    >
      <InlineNotice
        tone="info"
        title={t("{type}: {source} to {target}", {
          type: t(relationship.relationshipType),
          source: sourceLabel,
          target: targetLabel,
        })}
      >
        {relationship.directed ? t("Directed relation") : t("Undirected relation")}
      </InlineNotice>
      <label className="field">
        <span className="field__label">{t("Attributes (JSON object)")}</span>
        <textarea
          className="textarea mono"
          name="attributes"
          value={attributes}
          onChange={(event) => setAttributes(event.target.value)}
          rows={4}
          spellCheck={false}
        />
      </label>
      <label className="field">
        <span className="field__label">{t("Metadata (JSON object)")}</span>
        <textarea
          className="textarea mono"
          name="metadata"
          value={metadata}
          onChange={(event) => setMetadata(event.target.value)}
          rows={4}
          spellCheck={false}
        />
      </label>
    </FormDialog>
  );
}

export function ArchiveEntityDialog({
  entityKind,
  entityName,
  onConfirm,
  onClose,
}: {
  readonly entityKind: string;
  readonly entityName: string;
  readonly onConfirm: () => Promise<void>;
  readonly onClose: () => void;
}) {
  async function submit(): Promise<FormSubmitResult> {
    try {
      await onConfirm();
      return { ok: true };
    } catch (error) {
      return mutationFailureView(error);
    }
  }

  return (
    <FormDialog
      open
      title={t("Archive {kind}", { kind: t(entityKind) })}
      description={t(
        'Archive "{name}"? Archived records are preserved and excluded from active lists and selections. This action cannot be undone through the current API.',
        { name: entityName },
      )}
      submitLabel={t("Archive (verb)")}
      onClose={onClose}
      onSubmit={submit}
    >
      <InlineNotice tone="warning" title={t("Preserved, not deleted")}>
        {t(
          "The record keeps its stored fields and event history, but archived entities reject further edits and archived worlds or stories reject new child records.",
        )}
      </InlineNotice>
    </FormDialog>
  );
}
