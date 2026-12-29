import type {
  CharacterDto,
  EventDto,
  RelationshipDto,
  RelationshipTypeDto,
  SessionDto,
  StoryDto,
  WorldDto,
  LocationDto,
} from "@narrative/contracts";
import type { NarrativeApiClient } from "@narrative/shared";
import { useState } from "react";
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

const RELATIONSHIP_TYPES: readonly RelationshipTypeDto[] = [
  "ally",
  "rival",
  "family",
  "mentor",
  "knows",
  "self",
];

type ObservatorySection = "relationships" | "events" | "analysis";

interface ObservatoryScreenProps extends ThemedProps {
  readonly section: ObservatorySection;
  readonly onChangeSection: (section: ObservatorySection) => void;
  readonly client: NarrativeApiClient | null;
  readonly selectedWorld: WorldDto | null;
  readonly stories: readonly StoryDto[];
  readonly characters: readonly CharacterDto[];
  readonly locations: readonly LocationDto[];
  readonly relationships: readonly RelationshipDto[];
  readonly events: readonly EventDto[];
  readonly sessions: readonly SessionDto[];
  readonly onMutated: () => Promise<void>;
}

export function ObservatoryScreen({
  section,
  onChangeSection,
  client,
  selectedWorld,
  stories,
  characters,
  locations,
  relationships,
  events,
  sessions,
  onMutated,
  theme,
  density,
  t,
}: ObservatoryScreenProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [sourceId, setSourceId] = useState("");
  const [targetId, setTargetId] = useState("");
  const [relType, setRelType] = useState<RelationshipTypeDto>("ally");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const characterName = (id: string): string =>
    characters.find((c) => c.id === id)?.name ?? id.slice(0, 8);

  const distinctEventTypes = Array.from(new Set(events.map((e) => e.eventType)));
  const visibleEvents =
    eventFilter === "all" ? events : events.filter((e) => e.eventType === eventFilter);

  const openCreateModal = (): void => {
    setErrorText(null);
    setSourceId(characters[0]?.id ?? "");
    setTargetId(characters[1]?.id ?? characters[0]?.id ?? "");
    setRelType("ally");
    setModalOpen(true);
  };

  const handleCreateRelationship = async (): Promise<void> => {
    if (client === null || selectedWorld === null) return;
    if (sourceId.length === 0 || targetId.length === 0) {
      setErrorText(t("At least two characters are required."));
      return;
    }
    setBusy(true);
    setErrorText(null);
    try {
      await client.createRelationship({
        worldId: selectedWorld.id,
        relationshipType: relType,
        sourceEntityId: sourceId,
        targetEntityId: targetId,
      });
      await onMutated();
      setModalOpen(false);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const handleArchiveRelationship = async (id: string): Promise<void> => {
    if (client === null) return;
    setBusy(true);
    setErrorText(null);
    try {
      await client.archiveRelationship(id);
      await onMutated();
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : t("Operation failed"));
    } finally {
      setBusy(false);
    }
  };

  const directedCount = relationships.filter((r) => r.directed).length;
  const undirectedCount = relationships.length - directedCount;

  return (
    <View style={{ gap: density.gap }}>
      <View style={styles.rowWrap}>
        {(["relationships", "events", "analysis"] as const).map((sec) => (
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

      {selectedWorld === null ? (
        <EmptyNotice
          title={t("No world selected")}
          message={t("Select a world first to manage world records.")}
          theme={theme}
        />
      ) : null}

      {selectedWorld !== null && section === "relationships" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Observatory")}
            title={t("Relationship list")}
            theme={theme}
            right={
              <ActionButton
                label={t("New relationship")}
                onPress={openCreateModal}
                disabled={client === null || characters.length < 1}
                theme={theme}
                density={density}
              />
            }
          />
          {relationships.length === 0 ? (
            <EmptyNotice
              title={t("No relationships in this world")}
              message={selectedWorld.name}
              theme={theme}
            />
          ) : (
            relationships.map((rel) => (
              <View
                key={rel.id}
                style={[
                  styles.itemCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <View style={styles.itemHead}>
                  <Text style={[styles.itemTitle, { color: theme.text }]}>
                    {characterName(rel.sourceEntityId)} {rel.directed ? "→" : "↔"}{" "}
                    {characterName(rel.targetEntityId)}
                  </Text>
                  <Text style={[styles.mono, { color: theme.accent }]}>
                    {t(rel.relationshipType)}
                  </Text>
                </View>
                <Text style={[styles.meta, { color: theme.muted }]}>
                  {rel.directed ? t("Directed") : t("Undirected")} · {t("v{n}", { n: rel.version })}
                </Text>
                <View style={styles.rowWrap}>
                  <ActionButton
                    label={t("ArchiveAction")}
                    onPress={() => void handleArchiveRelationship(rel.id)}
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

      {selectedWorld !== null && section === "events" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Observatory")}
            title={t("Immutable event log")}
            theme={theme}
          />
          <View style={styles.rowWrap}>
            <ChipButton
              label={t("All types")}
              active={eventFilter === "all"}
              onPress={() => setEventFilter("all")}
              theme={theme}
              density={density}
            />
            {distinctEventTypes.map((typeName) => (
              <ChipButton
                key={typeName}
                label={typeName}
                active={eventFilter === typeName}
                onPress={() => setEventFilter(typeName)}
                theme={theme}
                density={density}
              />
            ))}
          </View>
          {visibleEvents.length === 0 ? (
            <EmptyNotice
              title={t("No events in Observatory")}
              message={t("No events recorded yet.")}
              theme={theme}
            />
          ) : (
            visibleEvents.map((evt) => (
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
                <Text style={[styles.mono, { color: theme.muted }]}>{evt.occurredAt}</Text>
              </View>
            ))
          )}
        </Card>
      ) : null}

      {selectedWorld !== null && section === "analysis" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Observatory")}
            title={t("World counts & summary")}
            theme={theme}
          />
          <View style={styles.statsGrid}>
            {[
              { label: t("Story count"), value: stories.length },
              { label: t("Character count"), value: characters.length },
              { label: t("Location count"), value: locations.length },
              { label: t("Relationship count"), value: relationships.length },
              { label: t("Directed"), value: directedCount },
              { label: t("Undirected"), value: undirectedCount },
              { label: t("Event count"), value: events.length },
              { label: t("Session count"), value: sessions.length },
            ].map((stat) => (
              <View
                key={stat.label}
                style={[
                  styles.statCard,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <Text style={[styles.statValue, { color: theme.accent }]}>{stat.value}</Text>
                <Text style={[styles.statLabel, { color: theme.muted }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        </Card>
      ) : null}

      <FormModal
        visible={modalOpen}
        title={t("New relationship")}
        onClose={() => setModalOpen(false)}
        theme={theme}
        density={density}
        t={t}
      >
        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.muted }]}>{t("Type")}</Text>
          <View style={styles.rowWrap}>
            {RELATIONSHIP_TYPES.map((rt) => (
              <ChipButton
                key={rt}
                label={t(rt)}
                active={relType === rt}
                onPress={() => setRelType(rt)}
                theme={theme}
                density={density}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.muted }]}>{t("Source character")}</Text>
          <View style={styles.rowWrap}>
            {characters.map((ch) => (
              <ChipButton
                key={ch.id}
                label={ch.name}
                active={sourceId === ch.id}
                onPress={() => setSourceId(ch.id)}
                theme={theme}
                density={density}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <Text style={[styles.label, { color: theme.muted }]}>{t("Target character")}</Text>
          <View style={styles.rowWrap}>
            {characters.map((ch) => (
              <ChipButton
                key={ch.id}
                label={ch.name}
                active={targetId === ch.id}
                onPress={() => setTargetId(ch.id)}
                theme={theme}
                density={density}
              />
            ))}
          </View>
        </View>

        <View style={styles.rowWrap}>
          <ActionButton
            label={t("Create")}
            onPress={() => void handleCreateRelationship()}
            disabled={busy}
            theme={theme}
            density={density}
          />
          <ActionButton
            label={t("Cancel")}
            onPress={() => setModalOpen(false)}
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
    gap: 6,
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
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  statCard: {
    minWidth: "46%",
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "700",
  },
  statLabel: {
    fontSize: 12,
  },
  group: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
  },
});
