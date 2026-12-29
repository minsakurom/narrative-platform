import type { EventDto, WorldDto } from "@narrative/contracts";
import { StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  Card,
  ChipButton,
  EmptyNotice,
  SectionHeader,
  type ThemedProps,
} from "../components/MobileUi";
import type { ConnectionState } from "../hooks/useBackendConnection";
import type { MobileEnvironment } from "../preferences";

interface HomeScreenProps extends ThemedProps {
  readonly connectionState: ConnectionState;
  readonly worlds: readonly WorldDto[];
  readonly selectedWorld: WorldDto | null;
  readonly recentEvents: readonly EventDto[];
  readonly onSelectWorld: (worldId: string) => void;
  readonly onNavigate: (env: MobileEnvironment) => void;
  readonly onRefresh: () => void;
}

export function HomeScreen({
  connectionState,
  worlds,
  selectedWorld,
  recentEvents,
  onSelectWorld,
  onNavigate,
  onRefresh,
  theme,
  density,
  t,
}: HomeScreenProps) {
  return (
    <View style={[styles.stack, { gap: density.gap }]}>
      <Card theme={theme} density={density}>
        <SectionHeader
          eyebrow={t("NARRATIVE PLATFORM")}
          title={t("Worlds persist. Perspectives change.")}
          theme={theme}
          right={
            <ActionButton
              label={t("Refresh")}
              onPress={onRefresh}
              theme={theme}
              density={density}
              variant="secondary"
            />
          }
        />
        <Text style={[styles.body, { color: theme.muted, fontSize: density.bodyFont }]}>
          {connectionState.status === "connected"
            ? `${t("Backend:")} ${connectionState.health.version} (${connectionState.systemInfo.environment})`
            : connectionState.status === "checking"
              ? t("Checking backend connection")
              : t("No backend connection yet")}
        </Text>

        {selectedWorld ? (
          <View
            style={[
              styles.resumeBox,
              { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
            ]}
          >
            <Text style={[styles.label, { color: theme.accent }]}>{t("Selected world")}</Text>
            <Text style={[styles.worldName, { color: theme.text }]}>{selectedWorld.name}</Text>
            <Text style={[styles.body, { color: theme.muted, fontSize: density.smallFont }]}>
              {selectedWorld.description.length > 0
                ? selectedWorld.description
                : t("canon v{n}", { n: selectedWorld.canonVersion })}
            </Text>
            <View style={styles.rowWrap}>
              <ActionButton
                label={t("Continue working")}
                onPress={() => onNavigate("studio")}
                theme={theme}
                density={density}
              />
              <ActionButton
                label={t("Open Observatory")}
                onPress={() => onNavigate("observatory")}
                theme={theme}
                density={density}
                variant="secondary"
              />
            </View>
          </View>
        ) : (
          <EmptyNotice
            title={worlds.length === 0 ? t("No worlds yet") : t("No world selected")}
            message={t("Create a universe and a world in Studio to begin.")}
            theme={theme}
          />
        )}
      </Card>

      <Card theme={theme} density={density}>
        <SectionHeader title={t("Quick access")} theme={theme} />
        <View style={styles.envList}>
          <View
            style={[
              styles.envItem,
              { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
            ]}
          >
            <Text style={[styles.envTitle, { color: theme.text }]}>{t("Studio")}</Text>
            <Text style={[styles.envDesc, { color: theme.muted }]}>
              {t("Construct universes, worlds, stories, characters, and locations.")}
            </Text>
            <ActionButton
              label={t("Open Studio")}
              onPress={() => onNavigate("studio")}
              theme={theme}
              density={density}
              variant="secondary"
            />
          </View>

          <View
            style={[
              styles.envItem,
              { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
            ]}
          >
            <Text style={[styles.envTitle, { color: theme.text }]}>{t("Observatory")}</Text>
            <Text style={[styles.envDesc, { color: theme.muted }]}>
              {t("Inspect relationships, immutable events, and world activity.")}
            </Text>
            <ActionButton
              label={t("Open Observatory")}
              onPress={() => onNavigate("observatory")}
              theme={theme}
              density={density}
              variant="secondary"
            />
          </View>

          <View
            style={[
              styles.envItem,
              { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
            ]}
          >
            <Text style={[styles.envTitle, { color: theme.text }]}>{t("Archive")}</Text>
            <Text style={[styles.envDesc, { color: theme.muted }]}>
              {t("Consult archived records, sessions, lifecycle controls, and recovery.")}
            </Text>
            <ActionButton
              label={t("Open Archive")}
              onPress={() => onNavigate("archive")}
              theme={theme}
              density={density}
              variant="secondary"
            />
          </View>
        </View>
      </Card>

      <Card theme={theme} density={density}>
        <SectionHeader
          title={t("Recent worlds")}
          theme={theme}
          right={
            <Text style={[styles.meta, { color: theme.muted }]}>
              {t("{count} world(s)", { count: worlds.length })}
            </Text>
          }
        />
        {worlds.length === 0 ? (
          <Text style={[styles.body, { color: theme.muted }]}>{t("No worlds yet")}</Text>
        ) : (
          <View style={styles.rowWrap}>
            {worlds.slice(0, 6).map((world) => (
              <ChipButton
                key={world.id}
                label={world.name}
                active={selectedWorld?.id === world.id}
                onPress={() => onSelectWorld(world.id)}
                theme={theme}
                density={density}
              />
            ))}
          </View>
        )}
      </Card>

      <Card theme={theme} density={density}>
        <SectionHeader
          title={t("Recent events")}
          theme={theme}
          right={
            <Text style={[styles.meta, { color: theme.muted }]}>
              {t("{count} event(s)", { count: recentEvents.length })}
            </Text>
          }
        />
        {recentEvents.length === 0 ? (
          <Text style={[styles.body, { color: theme.muted }]}>{t("No events recorded yet.")}</Text>
        ) : (
          <View style={styles.eventList}>
            {recentEvents.slice(0, 5).map((evt) => (
              <View
                key={evt.id}
                style={[
                  styles.eventRow,
                  { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                ]}
              >
                <Text style={[styles.eventType, { color: theme.text }]}>{evt.eventType}</Text>
                <Text style={[styles.mono, { color: theme.accent }]}>
                  {t("seq {n}", { n: evt.sequence })}
                </Text>
              </View>
            ))}
          </View>
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: {},
  body: {
    lineHeight: 20,
  },
  resumeBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  worldName: {
    fontSize: 17,
    fontWeight: "700",
  },
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  envList: {
    gap: 10,
  },
  envItem: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 6,
    alignItems: "flex-start",
  },
  envTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  envDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  meta: {
    fontSize: 12,
    fontWeight: "600",
  },
  eventList: {
    gap: 8,
  },
  eventRow: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  eventType: {
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  mono: {
    fontFamily: "monospace",
    fontSize: 11,
    fontWeight: "700",
  },
});
