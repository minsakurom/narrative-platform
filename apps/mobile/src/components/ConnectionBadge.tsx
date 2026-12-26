import { StyleSheet, Text, View } from "react-native";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { colors } from "../theme";

interface ConnectionBadgeProps {
  readonly state: ConnectionState;
  readonly configured: boolean;
}

export function ConnectionBadge({ state, configured }: ConnectionBadgeProps) {
  const label = !configured
    ? "Not configured"
    : state.status === "connected"
      ? "Connected"
      : state.status === "error"
        ? "Unavailable"
        : "Checking";
  const dotColor =
    !configured || state.status === "error"
      ? colors.danger
      : state.status === "connected"
        ? colors.ok
        : colors.pending;

  return (
    <View
      style={styles.badge}
      accessibilityLabel={`Backend connection: ${label}`}
      testID="connection-status"
    >
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={styles.text}>Backend: {label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "700",
  },
});
