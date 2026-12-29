import type {
  CharacterDto,
  LocationDto,
  LocationTypeDto,
  StoryDto,
  StoryStatusDto,
  UniverseDto,
  WorldDto,
} from "@narrative/contracts";
import type { NarrativeApiClient } from "@narrative/shared";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  Card,
  ChipButton,
  EmptyNotice,
  FieldInput,
  FormModal,
  InlineBanner,
  SectionHeader,
  type ThemedProps,
} from "../components/MobileUi";

const LOCATION_TYPES: readonly LocationTypeDto[] = [
  "region",
  "settlement",
  "building",
  "room",
  "landmark",
  "other",
];
const EDITABLE_STORY_STATUSES: readonly Exclude<StoryStatusDto, "archived">[] = [
  "draft",
  "in_progress",
  "completed",
];

type StudioSection = "worlds" | "stories" | "characters" | "locations";

type ModalMode =
  | { readonly kind: "universe"; readonly target: UniverseDto | null }
  | { readonly kind: "world"; readonly target: WorldDto | null }
  | { readonly kind: "story"; readonly target: StoryDto | null }
  | { readonly kind: "character"; readonly target: CharacterDto | null }
  | { readonly kind: "location"; readonly target: LocationDto | null }
  | null;

interface StudioScreenProps extends ThemedProps {
  readonly section: StudioSection;
  readonly onChangeSection: (section: StudioSection) => void;
  readonly client: NarrativeApiClient | null;
  readonly universes: readonly UniverseDto[];
  readonly worlds: readonly WorldDto[];
  readonly selectedWorld: WorldDto | null;
  readonly stories: readonly StoryDto[];
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly onSelectWorld: (worldId: string) => void;
  readonly onMutated: () => Promise<void>;
}

export function StudioScreen({
  section,
  onChangeSection,
  client,
  universes,
  worlds,
  selectedWorld,
  stories,
  characters,
  locations,
  onSelectWorld,
  onMutated,
  theme,
  density,
  t,
}: StudioScreenProps) {
  const [modal, setModal] = useState<ModalMode>(null);
  const [nameInput, setNameInput] = useState("");
  const [descInput, setDescInput] = useState("");
  const [universeIdInput, setUniverseIdInput] = useState("");
  const [storyStatusInput, setStoryStatusInput] =
    useState<Exclude<StoryStatusDto, "archived">>("draft");
  const [charStatusInput, setCharStatusInput] = useState("active");
  const [charLocationIdInput, setCharLocationIdInput] = useState<string | null>(null);
  const [locationTypeInput, setLocationTypeInput] = useState<LocationTypeDto>("region");
  const [parentLocationIdInput, setParentLocationIdInput] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const openModal = (next: Exclude<ModalMode, null>): void => {
    setErrorText(null);
    if (next.kind === "universe") {
      setNameInput(next.target?.name ?? "");
      setDescInput(next.target?.description ?? "");
    } else if (next.kind === "world") {
      setNameInput(next.target?.name ?? "");
      setDescInput(next.target?.description ?? "");
      setUniverseIdInput(next.target?.universeId ?? universes[0]?.id ?? "");
    } else if (next.kind === "story") {
      setNameInput(next.target?.name ?? "");
      setDescInput(next.target?.description ?? "");
      const st = next.target?.status;
      setStoryStatusInput(
        st === "in_progress" || st === "completed" || st === "draft" ? st : "draft",
      );
    } else if (next.kind === "character") {
      setNameInput(next.target?.name ?? "");
      setDescInput(next.target?.description ?? "");
      setCharStatusInput(next.target?.currentState.status ?? "active");
      setCharLocationIdInput(next.target?.currentState.locationId ?? null);
    } else {
      setNameInput(next.target?.name ?? "");
      setDescInput(next.target?.description ?? "");
      setLocationTypeInput(next.target?.locationType ?? "region");
      setParentLocationIdInput(next.target?.parentId ?? null);
    }
    setModal(next);
  };

  const runAction = async (fn: () => Promise<void>, closeAfter = false): Promise<void> => {
    setBusy(true);
    setErrorText(null);
    try {
      await fn();
      await onMutated();
      if (closeAfter) setModal(null);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (): Promise<void> => {
    if (client === null || modal === null) return;
    const trimmedName = nameInput.trim();
    if (trimmedName.length === 0) {
      setErrorText(t("Name is required."));
      return;
    }
    const trimmedDesc = descInput.trim();

    await runAction(async () => {
      if (modal.kind === "universe") {
        if (modal.target) {
          await client.updateUniverse(modal.target.id, {
            name: trimmedName,
            description: trimmedDesc,
            expectedVersion: modal.target.version,
          });
        } else {
          await client.createUniverse({ name: trimmedName, description: trimmedDesc });
        }
      } else if (modal.kind === "world") {
        if (modal.target) {
          await client.updateWorld(modal.target.id, {
            name: trimmedName,
            description: trimmedDesc,
            expectedVersion: modal.target.version,
          });
        } else {
          if (universeIdInput.length === 0) throw new Error(t("Create a universe first."));
          const created = await client.createWorld({
            universeId: universeIdInput,
            name: trimmedName,
            description: trimmedDesc,
          });
          onSelectWorld(created.id);
        }
      } else if (modal.kind === "story") {
        if (modal.target) {
          await client.updateStory(modal.target.id, {
            name: trimmedName,
            description: trimmedDesc,
            status: storyStatusInput,
            expectedVersion: modal.target.version,
          });
        } else {
          if (!selectedWorld) throw new Error(t("Select a world first to manage world records."));
          await client.createStory({
            worldId: selectedWorld.id,
            name: trimmedName,
            description: trimmedDesc,
            status: storyStatusInput,
          });
        }
      } else if (modal.kind === "character") {
        if (modal.target) {
          await client.updateCharacter(modal.target.id, {
            name: trimmedName,
            description: trimmedDesc,
            currentState: {
              status: charStatusInput.trim() || "active",
              locationId: charLocationIdInput,
            },
            expectedVersion: modal.target.version,
          });
        } else {
          if (!selectedWorld) throw new Error(t("Select a world first to manage world records."));
          await client.createCharacter({
            worldId: selectedWorld.id,
            name: trimmedName,
            description: trimmedDesc,
            currentState: {
              status: charStatusInput.trim() || "active",
              locationId: charLocationIdInput,
            },
          });
        }
      } else {
        if (modal.target) {
          await client.updateLocation(modal.target.id, {
            name: trimmedName,
            description: trimmedDesc,
            locationType: locationTypeInput,
            parentId: parentLocationIdInput,
            expectedVersion: modal.target.version,
          });
        } else {
          if (!selectedWorld) throw new Error(t("Select a world first to manage world records."));
          await client.createLocation({
            worldId: selectedWorld.id,
            name: trimmedName,
            description: trimmedDesc,
            locationType: locationTypeInput,
            parentId: parentLocationIdInput,
          });
        }
      }
    }, true);
  };

  const renderNeedsWorld = (message: string) => (
    <EmptyNotice title={t("No world selected")} message={message} theme={theme} />
  );

  return (
    <View style={{ gap: density.gap }}>
      <View style={styles.rowWrap}>
        {(["worlds", "stories", "characters", "locations"] as const).map((sec) => (
          <ChipButton
            key={sec}
            label={t(sec.charAt(0).toUpperCase() + sec.slice(1))}
            active={section === sec}
            onPress={() => onChangeSection(sec)}
            theme={theme}
            density={density}
          />
        ))}
      </View>

      {errorText ? <InlineBanner message={errorText} tone="error" theme={theme} /> : null}

      {section === "worlds" ? (
        <>
          <Card theme={theme} density={density}>
            <SectionHeader
              eyebrow={t("Studio")}
              title={t("Worlds")}
              theme={theme}
              right={
                <ActionButton
                  label={t("New world")}
                  disabled={client === null || universes.length === 0}
                  onPress={() => openModal({ kind: "world", target: null })}
                  theme={theme}
                  density={density}
                />
              }
            />
            {worlds.length === 0 ? (
              <EmptyNotice
                title={t("No worlds yet")}
                message={t("Create a universe and a world in Studio to begin.")}
                theme={theme}
              />
            ) : (
              worlds.map((world) => {
                const selected = selectedWorld?.id === world.id;
                return (
                  <View
                    key={world.id}
                    style={[
                      styles.itemCard,
                      {
                        borderColor: selected ? theme.accent : theme.border,
                        backgroundColor: theme.surfaceAlt,
                      },
                    ]}
                  >
                    <View style={styles.itemHead}>
                      <Text style={[styles.itemTitle, { color: theme.text }]}>{world.name}</Text>
                      <Text style={[styles.mono, { color: theme.muted }]}>
                        {t("v{n}", { n: world.version })}
                      </Text>
                    </View>
                    <Text style={[styles.itemDesc, { color: theme.muted }]}>
                      {world.description || t("No description")}
                    </Text>
                    <View style={styles.rowWrap}>
                      <ChipButton
                        label={selected ? t("Selected world") : t("Select world")}
                        active={selected}
                        onPress={() => onSelectWorld(world.id)}
                        theme={theme}
                        density={density}
                      />
                      <ActionButton
                        label={t("Edit")}
                        onPress={() => openModal({ kind: "world", target: world })}
                        theme={theme}
                        density={density}
                        variant="secondary"
                        disabled={client === null || busy}
                      />
                      <ActionButton
                        label={t("ArchiveAction")}
                        onPress={() =>
                          void runAction(async () => {
                            if (client) await client.archiveWorld(world.id);
                          })
                        }
                        theme={theme}
                        density={density}
                        variant="danger"
                        disabled={client === null || busy}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </Card>

          <Card theme={theme} density={density}>
            <SectionHeader
              eyebrow={t("Studio")}
              title={t("Universes")}
              theme={theme}
              right={
                <ActionButton
                  label={t("New universe")}
                  disabled={client === null}
                  onPress={() => openModal({ kind: "universe", target: null })}
                  theme={theme}
                  density={density}
                  variant="secondary"
                />
              }
            />
            {universes.length === 0 ? (
              <EmptyNotice
                title={t("No universes yet")}
                message={t("Create a universe and a world in Studio to begin.")}
                theme={theme}
              />
            ) : (
              universes.map((u) => (
                <View
                  key={u.id}
                  style={[
                    styles.itemCard,
                    { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                  ]}
                >
                  <View style={styles.itemHead}>
                    <Text style={[styles.itemTitle, { color: theme.text }]}>{u.name}</Text>
                    <Text style={[styles.mono, { color: theme.muted }]}>
                      {t("v{n}", { n: u.version })}
                    </Text>
                  </View>
                  <Text style={[styles.itemDesc, { color: theme.muted }]}>
                    {u.description || t("No description")}
                  </Text>
                  <View style={styles.rowWrap}>
                    <ActionButton
                      label={t("Edit")}
                      onPress={() => openModal({ kind: "universe", target: u })}
                      theme={theme}
                      density={density}
                      variant="secondary"
                      disabled={client === null || busy}
                    />
                    <ActionButton
                      label={t("ArchiveAction")}
                      onPress={() =>
                        void runAction(async () => {
                          if (client) await client.archiveUniverse(u.id);
                        })
                      }
                      theme={theme}
                      density={density}
                      variant="danger"
                      disabled={client === null || busy}
                    />
                  </View>
                </View>
              ))
            )}
          </Card>
        </>
      ) : null}

      {section === "stories" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Studio")}
            title={t("Stories")}
            theme={theme}
            right={
              <ActionButton
                label={t("New story")}
                disabled={client === null || selectedWorld === null}
                onPress={() => openModal({ kind: "story", target: null })}
                theme={theme}
                density={density}
              />
            }
          />
          {selectedWorld === null ? (
            renderNeedsWorld(t("Select a world first to manage world records."))
          ) : stories.length === 0 ? (
            <EmptyNotice
              title={t("No stories in this world")}
              message={selectedWorld.name}
              theme={theme}
            />
          ) : (
            stories.map((story) => (
              <View
                key={story.id}
                style={[
                  styles.itemCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <View style={styles.itemHead}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{story.name}</Text>
                  <Text style={[styles.mono, { color: theme.accent }]}>{t(story.status)}</Text>
                </View>
                <Text style={[styles.itemDesc, { color: theme.muted }]}>
                  {story.description || t("No description")}
                </Text>
                <View style={styles.rowWrap}>
                  <ActionButton
                    label={t("Edit")}
                    onPress={() => openModal({ kind: "story", target: story })}
                    theme={theme}
                    density={density}
                    variant="secondary"
                    disabled={client === null || busy}
                  />
                  <ActionButton
                    label={t("ArchiveAction")}
                    onPress={() =>
                      void runAction(async () => {
                        if (client) await client.archiveStory(story.id);
                      })
                    }
                    theme={theme}
                    density={density}
                    variant="danger"
                    disabled={client === null || busy || story.status === "archived"}
                  />
                </View>
              </View>
            ))
          )}
        </Card>
      ) : null}

      {section === "characters" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Studio")}
            title={t("Characters")}
            theme={theme}
            right={
              <ActionButton
                label={t("New character")}
                disabled={client === null || selectedWorld === null}
                onPress={() => openModal({ kind: "character", target: null })}
                theme={theme}
                density={density}
              />
            }
          />
          {selectedWorld === null ? (
            renderNeedsWorld(t("Select a world first to manage world records."))
          ) : characters.length === 0 ? (
            <EmptyNotice
              title={t("No characters in this world")}
              message={selectedWorld.name}
              theme={theme}
            />
          ) : (
            characters.map((ch) => {
              const loc = locations.find((l) => l.id === ch.currentState.locationId);
              return (
                <View
                  key={ch.id}
                  style={[
                    styles.itemCard,
                    { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                  ]}
                >
                  <View style={styles.itemHead}>
                    <Text style={[styles.itemTitle, { color: theme.text }]}>{ch.name}</Text>
                    <Text style={[styles.mono, { color: theme.accent }]}>
                      {ch.currentState.status}
                    </Text>
                  </View>
                  <Text style={[styles.itemDesc, { color: theme.muted }]}>
                    {ch.description || t("No description")}
                    {loc ? ` · ${loc.name}` : ""}
                  </Text>
                  <View style={styles.rowWrap}>
                    <ActionButton
                      label={t("Edit")}
                      onPress={() => openModal({ kind: "character", target: ch })}
                      theme={theme}
                      density={density}
                      variant="secondary"
                      disabled={client === null || busy}
                    />
                    <ActionButton
                      label={t("ArchiveAction")}
                      onPress={() =>
                        void runAction(async () => {
                          if (client) await client.archiveCharacter(ch.id);
                        })
                      }
                      theme={theme}
                      density={density}
                      variant="danger"
                      disabled={client === null || busy}
                    />
                  </View>
                </View>
              );
            })
          )}
        </Card>
      ) : null}

      {section === "locations" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Studio")}
            title={t("Locations")}
            theme={theme}
            right={
              <ActionButton
                label={t("New location")}
                disabled={client === null || selectedWorld === null}
                onPress={() => openModal({ kind: "location", target: null })}
                theme={theme}
                density={density}
              />
            }
          />
          {selectedWorld === null ? (
            renderNeedsWorld(t("Select a world first to manage world records."))
          ) : locations.length === 0 ? (
            <EmptyNotice
              title={t("No locations in this world")}
              message={selectedWorld.name}
              theme={theme}
            />
          ) : (
            locations.map((loc) => (
              <View
                key={loc.id}
                style={[
                  styles.itemCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <View style={styles.itemHead}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{loc.name}</Text>
                  <Text style={[styles.mono, { color: theme.accent }]}>{t(loc.locationType)}</Text>
                </View>
                <Text style={[styles.itemDesc, { color: theme.muted }]}>
                  {loc.description || t("No description")}
                </Text>
                <View style={styles.rowWrap}>
                  <ActionButton
                    label={t("Edit")}
                    onPress={() => openModal({ kind: "location", target: loc })}
                    theme={theme}
                    density={density}
                    variant="secondary"
                    disabled={client === null || busy}
                  />
                  <ActionButton
                    label={t("ArchiveAction")}
                    onPress={() =>
                      void runAction(async () => {
                        if (client) await client.archiveLocation(loc.id);
                      })
                    }
                    theme={theme}
                    density={density}
                    variant="danger"
                    disabled={client === null || busy}
                  />
                </View>
              </View>
            ))
          )}
        </Card>
      ) : null}

      <FormModal
        visible={modal !== null}
        title={
          modal === null ? "" : modal.target ? t(`Edit ${modal.kind}`) : t(`New ${modal.kind}`)
        }
        onClose={() => setModal(null)}
        theme={theme}
        density={density}
        t={t}
      >
        {modal?.kind === "world" && modal.target === null ? (
          <View style={styles.modalFieldGroup}>
            <Text style={[styles.label, { color: theme.muted }]}>{t("Select universe")}</Text>
            <View style={styles.rowWrap}>
              {universes.map((u) => (
                <ChipButton
                  key={u.id}
                  label={u.name}
                  active={universeIdInput === u.id}
                  onPress={() => setUniverseIdInput(u.id)}
                  theme={theme}
                  density={density}
                />
              ))}
            </View>
          </View>
        ) : null}

        <FieldInput label={t("Name")} value={nameInput} onChangeText={setNameInput} theme={theme} />
        <FieldInput
          label={t("Description")}
          value={descInput}
          onChangeText={setDescInput}
          multiline
          theme={theme}
        />

        {modal?.kind === "story" ? (
          <View style={styles.modalFieldGroup}>
            <Text style={[styles.label, { color: theme.muted }]}>{t("Status")}</Text>
            <View style={styles.rowWrap}>
              {EDITABLE_STORY_STATUSES.map((st) => (
                <ChipButton
                  key={st}
                  label={t(st)}
                  active={storyStatusInput === st}
                  onPress={() => setStoryStatusInput(st)}
                  theme={theme}
                  density={density}
                />
              ))}
            </View>
          </View>
        ) : null}

        {modal?.kind === "character" ? (
          <>
            <FieldInput
              label={t("Status")}
              value={charStatusInput}
              onChangeText={setCharStatusInput}
              theme={theme}
            />
            <View style={styles.modalFieldGroup}>
              <Text style={[styles.label, { color: theme.muted }]}>{t("Location")}</Text>
              <View style={styles.rowWrap}>
                <ChipButton
                  label={t("None")}
                  active={charLocationIdInput === null}
                  onPress={() => setCharLocationIdInput(null)}
                  theme={theme}
                  density={density}
                />
                {locations.map((loc) => (
                  <ChipButton
                    key={loc.id}
                    label={loc.name}
                    active={charLocationIdInput === loc.id}
                    onPress={() => setCharLocationIdInput(loc.id)}
                    theme={theme}
                    density={density}
                  />
                ))}
              </View>
            </View>
          </>
        ) : null}

        {modal?.kind === "location" ? (
          <>
            <View style={styles.modalFieldGroup}>
              <Text style={[styles.label, { color: theme.muted }]}>{t("Location type")}</Text>
              <View style={styles.rowWrap}>
                {LOCATION_TYPES.map((lt) => (
                  <ChipButton
                    key={lt}
                    label={t(lt)}
                    active={locationTypeInput === lt}
                    onPress={() => setLocationTypeInput(lt)}
                    theme={theme}
                    density={density}
                  />
                ))}
              </View>
            </View>
            <View style={styles.modalFieldGroup}>
              <Text style={[styles.label, { color: theme.muted }]}>{t("Parent location")}</Text>
              <View style={styles.rowWrap}>
                <ChipButton
                  label={t("None")}
                  active={parentLocationIdInput === null}
                  onPress={() => setParentLocationIdInput(null)}
                  theme={theme}
                  density={density}
                />
                {locations
                  .filter((l) => l.id !== modal.target?.id)
                  .map((loc) => (
                    <ChipButton
                      key={loc.id}
                      label={loc.name}
                      active={parentLocationIdInput === loc.id}
                      onPress={() => setParentLocationIdInput(loc.id)}
                      theme={theme}
                      density={density}
                    />
                  ))}
              </View>
            </View>
          </>
        ) : null}

        <View style={styles.rowWrap}>
          <ActionButton
            label={modal?.target ? t("Save") : t("Create")}
            onPress={() => void handleSubmit()}
            disabled={busy}
            theme={theme}
            density={density}
          />
          <ActionButton
            label={t("Cancel")}
            onPress={() => setModal(null)}
            theme={theme}
            density={density}
            variant="secondary"
          />
        </View>
      </FormModal>
    </View>
  );
}

const styles = StyleSheet.create({
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  itemCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  itemHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: "700",
    flex: 1,
  },
  itemDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  mono: {
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "700",
  },
  modalFieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
});
