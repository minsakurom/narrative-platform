import { Pressable, StyleSheet, Text, View } from "react-native";
import { ErrorPanel } from "../components/ErrorPanel";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { colors } from "../theme";

interface SystemScreenProps {
  readonly state: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefresh: () => void;
}

export function SystemScreen({ state, apiBaseUrl, onRefresh }: SystemScreenProps) {
  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={styles.flex}>
            <Text style={styles.label}>SYSTEM INFORMATION</Text>
            <Text style={styles.subheading}>Runtime and capabilities</Text>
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

        <Text style={styles.body}>
          Fetched from <Text style={styles.inlineMono}>{apiBaseUrl}</Text> through the shared API
          client and validated against shared contracts.
        </Text>

        {state.status === "checking" ? (
          <Text style={styles.notice}>Loading system information...</Text>
        ) : null}

        {state.status === "error" ? (
          <ErrorPanel
            failure={state.error}
            onRetry={onRefresh}
            title="System information unavailable"
          />
        ) : null}

        {state.status === "connected" ? (
          <View style={styles.details} testID="system-info">
            <View style={styles.row}>
              <Text style={styles.key}>Application</Text>
              <Text style={styles.value}>{state.systemInfo.application}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Version</Text>
              <Text style={styles.value}>{state.systemInfo.version}</Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Runtime</Text>
              <Text style={[styles.value, styles.mono]} testID="system-runtime">
                {state.systemInfo.runtimeVersion}
              </Text>
            </View>
            <View style={styles.row}>
              <Text style={styles.key}>Environment</Text>
              <Text style={styles.value} testID="system-environment">
                {state.systemInfo.environment}
              </Text>
            </View>

            <Text style={styles.sectionTitle}>Capabilities</Text>
            <View style={styles.capabilities} testID="capability-list">
              {state.systemInfo.capabilities.map((capability) => (
                <View key={capability.id} style={styles.capability}>
                  <View style={styles.capabilityHeader}>
                    <Text style={styles.capabilityName}>{capability.name}</Text>
                    <Text
                      style={[
                        styles.pill,
                        capability.status === "available"
                          ? styles.pillAvailable
                          : styles.pillPlanned,
                      ]}
                    >
                      {capability.status}
                    </Text>
                  </View>
                  <Text style={styles.capabilityDescription}>{capability.description}</Text>
                  <Text style={styles.capabilityId}>{capability.id}</Text>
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
  subheading: {
    color: colors.text,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 2,
  },
  body: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  inlineMono: {
    color: colors.text,
    fontSize: 12,
  },
  notice: {
    marginTop: 8,
    padding: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.muted,
    fontSize: 13,
  },
  details: {
    marginTop: 6,
    gap: 4,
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
  sectionTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "700",
    marginTop: 16,
    marginBottom: 4,
  },
  capabilities: {
    gap: 10,
  },
  capability: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 12,
    backgroundColor: "rgba(11, 9, 20, 0.45)",
    gap: 6,
  },
  capabilityHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  capabilityName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
    flex: 1,
  },
  capabilityDescription: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  capabilityId: {
    color: colors.accent,
    fontSize: 11,
  },
  pill: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: "hidden",
  },
  pillAvailable: {
    color: colors.ok,
    backgroundColor: "rgba(110, 231, 183, 0.15)",
  },
  pillPlanned: {
    color: colors.pending,
    backgroundColor: "rgba(248, 212, 119, 0.15)",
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
