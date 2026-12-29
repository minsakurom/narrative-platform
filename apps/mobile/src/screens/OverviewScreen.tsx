import { APPLICATION_NAME } from "@narrative/contracts";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorPanel } from "../components/ErrorPanel";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { DENSITY_METRICS, PALETTE_THEMES, type DensityMetrics, type PaletteTheme } from "../theme";

interface OverviewScreenProps {
  readonly state: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefresh: () => void;
  readonly theme?: PaletteTheme;
  readonly density?: DensityMetrics;
  readonly t?: (key: string, vars?: Readonly<Record<string, string | number>>) => string;
}

const defaultT = (key: string): string => key;

export function OverviewScreen({
  state,
  apiBaseUrl,
  onRefresh,
  theme = PALETTE_THEMES.obsidian,
  density = DENSITY_METRICS.balanced,
  t = defaultT,
}: OverviewScreenProps) {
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
        <Text style={[styles.label, { color: theme.accent }]}>{t("APPLICATION IDENTITY")}</Text>
        <Text style={[styles.heading, { color: theme.text }]}>{t("Narrative Platform")}</Text>
        <Text style={[styles.body, { color: theme.muted, fontSize: density.bodyFont }]}>
          {t(
            "Modular narrative creation and simulation platform connecting the mobile client to shared contracts.",
          )}
        </Text>
        <View style={styles.row}>
          <Text style={[styles.key, { color: theme.muted }]}>{t("Application id")}</Text>
          <Text style={[styles.value, { color: theme.text }]}>{APPLICATION_NAME}</Text>
        </View>
        <View style={styles.row}>
          <Text style={[styles.key, { color: theme.muted }]}>{t("Backend version")}</Text>
          <Text style={[styles.value, { color: theme.text }]} testID="health-version">
            {state.status === "connected" ? state.health.version : t("Pending")}
          </Text>
        </View>
      </View>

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
            <Text style={[styles.label, { color: theme.accent }]}>{t("BACKEND CONNECTION")}</Text>
            <Text style={[styles.subheading, { color: theme.text }]}>{t("System status")}</Text>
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

        <View style={styles.row}>
          <Text style={[styles.key, { color: theme.muted }]}>{t("Backend URL")}</Text>
          <Text style={[styles.value, styles.mono, { color: theme.text }]} testID="backend-url">
            {apiBaseUrl}
          </Text>
        </View>

        {state.status === "connected" ? (
          <>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Health status")}</Text>
              <Text style={[styles.value, { color: theme.text }]}>{state.health.status}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Server timestamp")}</Text>
              <Text style={[styles.value, styles.mono, { color: theme.text }]}>
                {state.health.timestamp}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.key, { color: theme.muted }]}>{t("Last checked")}</Text>
              <Text style={[styles.value, styles.mono, { color: theme.text }]}>
                {state.checkedAt}
              </Text>
            </View>
          </>
        ) : null}

        {state.status === "checking" ? (
          <Text style={[styles.notice, { color: theme.muted }]}>
            {t("Contacting the backend and validating shared contracts...")}
          </Text>
        ) : null}

        {state.status === "error" ? (
          <ErrorPanel failure={state.error} onRetry={onRefresh} theme={theme} t={t} />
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
    gap: 8,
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
  heading: {
    fontSize: 22,
    fontWeight: "700",
  },
  subheading: {
    fontSize: 18,
    fontWeight: "700",
  },
  body: {
    lineHeight: 20,
    marginBottom: 4,
  },
  row: {
    gap: 2,
    paddingTop: 6,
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
  notice: {
    marginTop: 6,
    fontSize: 13,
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
