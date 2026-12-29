import type {
  CharacterDto,
  EventDto,
  LocationDto,
  SessionDto,
  SessionLifecycleActionDto,
  SessionRecoveryResponse,
  StoryDto,
  WorldDto,
} from "@narrative/contracts";
import type { NarrativeApiClient } from "@narrative/shared";
import { useCallback, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  Card,
  ChipButton,
  EmptyNotice,
  FormModal,
  InlineBanner,
  SectionHeader,
  type ThemedProps,
} from "../components/MobileUi";

type ArchiveSection = "library" | "events" | "sessions";

interface ArchiveScreenProps extends ThemedProps {
  readonly section: ArchiveSection;
  readonly onChangeSection: (section: ArchiveSection) => void;
  readonly client: NarrativeApiClient | null;
  readonly selectedWorld: WorldDto | null;
  readonly stories: readonly StoryDto[];
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly events: readonly EventDto[];
  readonly sessions: readonly SessionDto[];
  readonly onMutated: () => Promise<void>;
}

const LIFECYCLE_ACTIONS: Readonly<
  Record<SessionDto["status"], readonly SessionLifecycleActionDto[]>
> = {
  Created: ["start", "archive"],
  Active: ["continue", "pause", "finish", "archive"],
  Paused: ["resume", "finish", "archive"],
  Completed: ["archive"],
  Archived: [],
};

const ACTION_LABEL: Readonly<Record<SessionLifecycleActionDto, string>> = {
  start: "Start",
  continue: "Continue",
  pause: "Pause",
  resume: "Resume",
  finish: "Finish",
  archive: "ArchiveAction",
};

export function ArchiveScreen({
  section,
  onChangeSection,
  client,
  selectedWorld,
  stories,
  characters,
  locations,
  events,
  sessions,
  onMutated,
  theme,
  density,
  t,
}: ArchiveScreenProps) {
  const [includeArchived, setIncludeArchived] = useState(true);
  const [archivedWorlds, setArchivedWorlds] = useState<readonly WorldDto[]>([]);
  const [catalogStories, setCatalogStories] = useState<readonly StoryDto[]>([]);
  const [catalogChars, setCatalogChars] = useState<readonly CharacterDto[]>([]);
  const [catalogLocations, setCatalogLocations] = useState<readonly LocationDto[]>([]);
  const [recovery, setRecovery] = useState<SessionRecoveryResponse | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [storyIdInput, setStoryIdInput] = useState("");
  const [moveSession, setMoveSession] = useState<SessionDto | null>(null);
  const [moveCharId, setMoveCharId] = useState("");
  const [moveLocId, setMoveLocId] = useState("");

  const loadLibrary = useCallback(async (): Promise<void> => {
    if (client === null) return;
    try {
      const worldRes = await client.listWorlds({ includeArchived: true, limit: 100 });
      setArchivedWorlds(worldRes.items);
      if (selectedWorld !== null) {
        const [stRes, chRes, locRes] = await Promise.all([
          client.listStories({ worldId: selectedWorld.id, limit: 100 }),
          client.listCharacters({
            worldId: selectedWorld.id,
            includeArchived: true,
            limit: 100,
          }),
          client.listLocations({
            worldId: selectedWorld.id,
            includeArchived: true,
            limit: 100,
          }),
        ]);
        setCatalogStories(stRes.items);
        setCatalogChars(chRes.items);
        setCatalogLocations(locRes.items);
      } else {
        setCatalogStories([]);
        setCatalogChars([]);
        setCatalogLocations([]);
      }
    } catch {
      // Errors surface via main connection/actions cleanly
    }
  }, [client, selectedWorld]);

  useEffect(() => {
    if (section === "library") {
      void loadLibrary();
    }
  }, [section, loadLibrary]);

  const handleCreateSession = async (): Promise<void> => {
    if (client === null || selectedWorld === null) return;
    if (storyIdInput.length === 0) {
      setErrorText(t("Select a story first."));
      return;
    }
    setBusy(true);
    setErrorText(null);
    setFeedback(null);
    try {
      await client.createSession({ storyId: storyIdInput, worldId: selectedWorld.id });
      await onMutated();
      setSessionModalOpen(false);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleLifecycle = async (
    session: SessionDto,
    action: SessionLifecycleActionDto,
  ): Promise<void> => {
    if (client === null) return;
    setBusy(true);
    setErrorText(null);
    setFeedback(null);
    try {
      const res = await client.executeSessionLifecycle(session.id, action, {
        expectedVersion: session.version,
        actor: { kind: "human", id: "mobile-user" },
      });
      setFeedback(`${res.session.status} · ${t("seq {n}", { n: res.events[0]?.sequence ?? 0 })}`);
      await onMutated();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async (sessionId: string): Promise<void> => {
    if (client === null) return;
    setBusy(true);
    setErrorText(null);
    try {
      const result = await client.recoverSession(sessionId);
      setRecovery(result);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleMoveCharacter = async (): Promise<void> => {
    if (client === null || moveSession === null) return;
    const ch = characters.find((c) => c.id === moveCharId);
    if (!ch || moveLocId.length === 0) return;
    setBusy(true);
    setErrorText(null);
    setFeedback(null);
    try {
      const res = await client.executeSessionInteraction(moveSession.id, {
        type: "character.move",
        payload: {
          characterId: ch.id,
          locationId: moveLocId,
          expectedVersion: ch.version,
        },
        actor: { kind: "human", id: "mobile-user" },
      });
      setFeedback(`${res.interactionType} · ${t("seq {n}", { n: res.events[0]?.sequence ?? 0 })}`);
      setMoveSession(null);
      await onMutated();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const visibleWorlds = includeArchived
    ? archivedWorlds
    : archivedWorlds.filter((w) => w.archivedAt === null);

  return (
    <View style={{ gap: density.gap }}>
      <View style={styles.rowWrap}>
        {(["library", "events", "sessions"] as const).map((sec) => (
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
      {feedback ? <InlineBanner message={feedback} tone="ok" theme={theme} /> : null}

      {section === "library" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Archive")}
            title={t("Catalog (including archived)")}
            theme={theme}
          />
          <View style={styles.rowWrap}>
            <ChipButton
              label={t("Include archived")}
              active={includeArchived}
              onPress={() => setIncludeArchived(true)}
              theme={theme}
              density={density}
            />
            <ChipButton
              label={t("Active only")}
              active={!includeArchived}
              onPress={() => setIncludeArchived(false)}
              theme={theme}
              density={density}
            />
          </View>
          {visibleWorlds.length === 0 ? (
            <EmptyNotice
              title={t("No worlds yet")}
              message={t("Create a universe and a world in Studio to begin.")}
              theme={theme}
            />
          ) : (
            visibleWorlds.map((w) => (
              <View
                key={w.id}
                style={[
                  styles.itemCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <View style={styles.itemHead}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{w.name}</Text>
                  <Text
                    style={[
                      styles.mono,
                      { color: w.archivedAt !== null ? theme.terracotta : theme.ok },
                    ]}
                  >
                    {w.archivedAt !== null ? t("Archived") : t("Active")}
                  </Text>
                </View>
              </View>
            ))
          )}
          {selectedWorld !== null ? (
            <View style={styles.catalogCounts}>
              <Text style={[styles.meta, { color: theme.muted }]}>
                {selectedWorld.name}: {t("Stories")} ({catalogStories.length}) · {t("Characters")} (
                {catalogChars.length}) · {t("Locations")} ({catalogLocations.length})
              </Text>
            </View>
          ) : null}
        </Card>
      ) : null}

      {section === "events" ? (
        <Card theme={theme} density={density}>
          <SectionHeader eyebrow={t("Archive")} title={t("Event history")} theme={theme} />
          {events.length === 0 ? (
            <EmptyNotice
              title={t("No events recorded yet.")}
              message={selectedWorld?.name ?? t("All worlds")}
              theme={theme}
            />
          ) : (
            events.map((evt) => (
              <View
                key={evt.id}
                style={[
                  styles.itemCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <View style={styles.itemHead}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>{evt.eventType}</Text>
                  <Text style={[styles.mono, { color: theme.accent }]}>
                    {t("seq {n}", { n: evt.sequence })}
                  </Text>
                </View>
                <Text style={[styles.mono, { color: theme.muted }]}>{evt.recordedAt}</Text>
              </View>
            ))
          )}
        </Card>
      ) : null}

      {section === "sessions" ? (
        <>
          <Card theme={theme} density={density}>
            <SectionHeader
              eyebrow={t("Archive")}
              title={t("Sessions")}
              theme={theme}
              right={
                <ActionButton
                  label={t("New session")}
                  onPress={() => {
                    setErrorText(null);
                    setStoryIdInput(stories[0]?.id ?? "");
                    setSessionModalOpen(true);
                  }}
                  disabled={client === null || selectedWorld === null || stories.length === 0}
                  theme={theme}
                  density={density}
                />
              }
            />
            {selectedWorld === null ? (
              <EmptyNotice
                title={t("No world selected")}
                message={t("Select a world first to manage world records.")}
                theme={theme}
              />
            ) : sessions.length === 0 ? (
              <EmptyNotice
                title={t("No sessions found")}
                message={t("No active sessions")}
                theme={theme}
              />
            ) : (
              sessions.map((sess) => {
                const story = stories.find((s) => s.id === sess.storyId);
                const actions = LIFECYCLE_ACTIONS[sess.status];
                return (
                  <View
                    key={sess.id}
                    style={[
                      styles.itemCard,
                      { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                    ]}
                  >
                    <View style={styles.itemHead}>
                      <Text style={[styles.itemTitle, { color: theme.text }]}>
                        {story?.name ?? sess.id.slice(0, 8)}
                      </Text>
                      <Text style={[styles.mono, { color: theme.accent }]}>{t(sess.status)}</Text>
                    </View>
                    <Text style={[styles.mono, { color: theme.muted }]}>
                      {t("v{n}", { n: sess.version })} · {sess.id.slice(0, 8)}
                    </Text>
                    <View style={styles.rowWrap}>
                      {actions.map((action) => (
                        <ActionButton
                          key={action}
                          label={t(ACTION_LABEL[action])}
                          onPress={() => void handleLifecycle(sess, action)}
                          theme={theme}
                          density={density}
                          variant={action === "archive" ? "danger" : "secondary"}
                          disabled={busy || client === null}
                        />
                      ))}
                      {sess.status === "Active" && characters.length > 0 && locations.length > 0 ? (
                        <ActionButton
                          label={t("character.move")}
                          onPress={() => {
                            setMoveCharId(characters[0]?.id ?? "");
                            setMoveLocId(locations[0]?.id ?? "");
                            setMoveSession(sess);
                          }}
                          theme={theme}
                          density={density}
                          variant="primary"
                          disabled={busy || client === null}
                        />
                      ) : null}
                      <ActionButton
                        label={t("Recovery check")}
                        onPress={() => void handleRecover(sess.id)}
                        theme={theme}
                        density={density}
                        variant="secondary"
                        disabled={busy || client === null}
                      />
                    </View>
                  </View>
                );
              })
            )}
          </Card>

          {recovery !== null ? (
            <Card theme={theme} density={density}>
              <SectionHeader
                eyebrow={t("Archive")}
                title={t("Recovery check")}
                theme={theme}
                right={
                  <Text
                    style={[styles.mono, { color: recovery.consistent ? theme.ok : theme.danger }]}
                  >
                    {recovery.consistent ? t("Consistent") : t("Inconsistent")}
                  </Text>
                }
              />
              <Text style={[styles.meta, { color: theme.muted }]}>
                {t("next seq {n}", { n: recovery.nextSequence })} · {t("Event count")}:{" "}
                {recovery.events.length}
              </Text>
            </Card>
          ) : null}
        </>
      ) : null}

      <FormModal
        visible={sessionModalOpen}
        title={t("New session")}
        onClose={() => setSessionModalOpen(false)}
        theme={theme}
        density={density}
        t={t}
      >
        <Text style={[styles.meta, { color: theme.muted }]}>{t("Select story")}</Text>
        <View style={styles.rowWrap}>
          {stories.map((st) => (
            <ChipButton
              key={st.id}
              label={st.name}
              active={storyIdInput === st.id}
              onPress={() => setStoryIdInput(st.id)}
              theme={theme}
              density={density}
            />
          ))}
        </View>
        <View style={styles.rowWrap}>
          <ActionButton
            label={t("Create")}
            onPress={() => void handleCreateSession()}
            disabled={busy || storyIdInput.length === 0}
            theme={theme}
            density={density}
          />
          <ActionButton
            label={t("Cancel")}
            onPress={() => setSessionModalOpen(false)}
            theme={theme}
            density={density}
            variant="secondary"
          />
        </View>
      </FormModal>

      <FormModal
        visible={moveSession !== null}
        title={t("character.move")}
        onClose={() => setMoveSession(null)}
        theme={theme}
        density={density}
        t={t}
      >
        <Text style={[styles.meta, { color: theme.muted }]}>{t("Character")}</Text>
        <View style={styles.rowWrap}>
          {characters.map((ch) => (
            <ChipButton
              key={ch.id}
              label={ch.name}
              active={moveCharId === ch.id}
              onPress={() => setMoveCharId(ch.id)}
              theme={theme}
              density={density}
            />
          ))}
        </View>
        <Text style={[styles.meta, { color: theme.muted }]}>{t("Location")}</Text>
        <View style={styles.rowWrap}>
          {locations.map((loc) => (
            <ChipButton
              key={loc.id}
              label={loc.name}
              active={moveLocId === loc.id}
              onPress={() => setMoveLocId(loc.id)}
              theme={theme}
              density={density}
            />
          ))}
        </View>
        <View style={styles.rowWrap}>
          <ActionButton
            label={t("Send interaction")}
            onPress={() => void handleMoveCharacter()}
            disabled={busy || moveCharId.length === 0 || moveLocId.length === 0}
            theme={theme}
            density={density}
          />
          <ActionButton
            label={t("Cancel")}
            onPress={() => setMoveSession(null)}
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
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  meta: {
    fontSize: 12,
  },
  mono: {
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "700",
  },
  catalogCounts: {
    paddingTop: 6,
  },
});
