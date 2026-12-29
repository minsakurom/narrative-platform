import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorPanel } from "../components/ErrorPanel";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { DENSITY_METRICS, PALETTE_THEMES, type DensityMetrics, type PaletteTheme } from "../theme";

interface SystemScreenProps {
  readonly state: ConnectionState;
  readonly onRefresh: () => void;
  readonly theme?: PaletteTheme;
  readonly density?: DensityMetrics;
  readonly t?: (key: string, vars?: Readonly<Record<string, string | number>>) => string;
}

const defaultT = (key: string): string => key;

export function SystemScreen({
  state,
  onRefresh,
  theme = PALETTE_THEMES.obsidian,
  density = DENSITY_METRICS.balanced,
  t = defaultT,
}: SystemScreenProps) {
  return (
    <View style={[styles.container, { gap: density.gap }]}>
      <View
        style={[
          styles.card,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            padding: density.pad,
          },
        ]}
      >
        <View style={styles.cardHeader}>
          <View style={styles.flex}>
            <Text style={[styles.label, { color: theme.accent }]}>{t("SYSTEM INFORMATION")}</Text>
            <Text style={[styles.subheading, { color: theme.text }]}>
              {t("Runtime and capabilities")}
            </Text>
          </View>
          {state.status === "connected" ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRefresh}
              style={({ pressed }) => [
                styles.secondaryButton,
                { borderColor: theme.border, backgroundColor: theme.surfaceAlt },
                pressed ? styles.pressed : null,
              ]}
            >
              <Text style={[styles.secondaryButtonText, { color: theme.text }]}>
                {t("Refresh")}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {state.status === "checking" ? (
          <Text style={[styles.notice, { color: theme.muted }]}>
            {t("Loading system information...")}
          </Text>
        ) : null}

        {state.status === "error" ? (
          <ErrorPanel
            failure={state.error}
            onRetry={onRefresh}
            title={t("System information unavailable")}
            theme={theme}
            t={t}
          />
        ) : null}

        {state.status === "connected" ? (
          <View style={styles.content} testID="system-info">
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Application")}</Text>
              <Text style={[styles.value, styles.mono, { color: theme.text }]}>
                {state.systemInfo.application}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Version")}</Text>
              <Text style={[styles.value, { color: theme.text }]}>{state.systemInfo.version}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Runtime")}</Text>
              <Text
                style={[styles.value, styles.mono, { color: theme.text }]}
                testID="system-runtime"
              >
                {state.systemInfo.runtimeVersion}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Environment")}</Text>
              <Text style={[styles.value, { color: theme.text }]} testID="system-environment">
                {state.systemInfo.environment}
              </Text>
            </View>

            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t("Capabilities")}</Text>
            <View style={styles.capabilities} testID="capability-list">
              {state.systemInfo.capabilities.map((capability) => (
                <View
                  key={capability.id}
                  style={[
                    styles.capabilityCard,
                    {
                      borderColor: theme.border,
                      backgroundColor: theme.surfaceAlt,
                    },
                  ]}
                >
                  <View style={styles.capabilityHead}>
                    <Text style={[styles.capabilityTitle, { color: theme.text }]}>
                      {capability.name}
                    </Text>
                    <View
                      style={[
                        styles.pill,
                        {
                          borderColor:
                            capability.status === "available" ? theme.sage : theme.border,
                          backgroundColor: theme.surface,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color: capability.status === "available" ? theme.ok : theme.muted,
                          },
                        ]}
                      >
                        {t(capability.status)}
                      </Text>
                    </View>
                  </View>
                  <Text style={[styles.body, { color: theme.muted }]}>
                    {capability.description}
                  </Text>
                  <Text style={[styles.mono, { color: theme.accent }]}>{capability.id}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 12,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
  },
  subheading: {
    fontSize: 18,
    fontWeight: "700",
  },
  notice: {
    fontSize: 13,
  },
  content: {
    gap: 10,
  },
  row: {
    gap: 2,
    paddingTop: 4,
  },
  key: {
    fontSize: 12,
  },
  value: {
    fontSize: 14,
    fontWeight: "600",
  },
  mono: {
    fontFamily: "monospace",
    fontSize: 12,
  },
  sectionTitle: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "700",
  },
  capabilities: {
    gap: 8,
  },
  capabilityCard: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    gap: 5,
  },
  capabilityHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  capabilityTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
  },
  body: {
    fontSize: 13,
    lineHeight: 19,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  secondaryButton: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  secondaryButtonText: {
    fontSize: 12,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
});
