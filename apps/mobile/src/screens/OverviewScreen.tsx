import { APPLICATION_NAME } from "@narrative/contracts";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorPanel } from "../components/ErrorPanel";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { colors } from "../theme";

interface OverviewScreenProps {
  readonly state: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefresh: () => void;
}

export function OverviewScreen({ state, apiBaseUrl, onRefresh }: OverviewScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.label}>APPLICATION IDENTITY</Text>
        <Text style={styles.heading}>Narrative Platform</Text>
        <Text style={styles.body}>
          Modular narrative creation and simulation platform. This foundation build connects the
          mobile client to the shared backend contracts.
        </Text>
        <View style={styles.row}>
          <Text style={styles.key}>Application id</Text>
          <Text style={styles.value}>{APPLICATION_NAME}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.key}>Backend version</Text>
          <Text style={styles.value} testID="health-version">
            {state.status === "connected" ? state.health.version : "Pending"}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.flex}>
            <Text style={styles.label}>BACKEND CONNECTION</Text>
            <Text style={styles.subheading}>System status</Text>
          </View>
          {state.status === "connected" ? (
            <Pressable
              accessibilityRole="button"
              onPress={onRefresh}
              style={({ pressed }) => [styles.secondaryButton, pressed ? styles.pressed : null]}
            >
              <Text style={styles.secondaryButtonText}>Refresh</Text>
            </Pressable>
          ) : null}
        </View>

        <View style={styles.row}>
          <Text style={styles.key}>Backend URL</Text>
          <Text style={[styles.value, styles.mono]} testID="backend-url">
            {apiBaseUrl}
          </Text>
        </View>

        {state.status === "connected" ? (
          <>
            <View style={styles.row}>
              <Text style={styles.key}>Health status</Text>
              <Text style={styles.value}>{state.health.status}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Server timestamp</Text>
              <Text style={[styles.value, styles.mono]}>{state.health.timestamp}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Last checked</Text>
              <Text style={[styles.value, styles.mono]}>{state.checkedAt}</Text>
            </View>
          </>
        ) : null}

        {state.status === "checking" ? (
          <Text style={styles.notice}>
            Contacting the backend and validating shared contracts...
          </Text>
        ) : null}

        {state.status === "error" ? <ErrorPanel failure={state.error} onRetry={onRefresh} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 18,
    gap: 8,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  flex: {
    flex: 1,
  },
  label: {
    color: colors.accent,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
    marginTop: 2,
  },
  subheading: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 2,
  },
  body: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 6,
  },
  row: {
    gap: 2,
    marginTop: 6,
  },
  key: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  value: {
    color: colors.text,
    fontSize: 14,
  },
  mono: {
    fontSize: 12,
    lineHeight: 18,
  },
  notice: {
    marginTop: 10,
    padding: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: "rgba(183, 148, 255, 0.4)",
    backgroundColor: "rgba(183, 148, 255, 0.14)",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  secondaryButtonText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.75,
  },
});
