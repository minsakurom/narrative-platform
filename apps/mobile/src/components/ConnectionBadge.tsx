import { StyleSheet, Text, View } from "react-native";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { PALETTE_THEMES, type PaletteTheme } from "../theme";

interface ConnectionBadgeProps {
  readonly state: ConnectionState;
  readonly configured: boolean;
  readonly theme?: PaletteTheme;
  readonly t?: (key: string, vars?: Readonly<Record<string, string | number>>) => string;
}

const defaultT = (key: string): string => key;

export function ConnectionBadge({
  state,
  configured,
  theme = PALETTE_THEMES.obsidian,
  t = defaultT,
}: ConnectionBadgeProps) {
  const rawLabel = !configured
    ? "Not configured"
    : state.status === "connected"
      ? "Connected"
      : state.status === "error"
        ? "Unavailable"
        : "Checking";
  const label = t(rawLabel);
  const dotColor =
    !configured || state.status === "error"
      ? theme.danger
      : state.status === "connected"
        ? theme.ok
        : theme.pending;

  return (
    <View
      style={[
        styles.badge,
        {
          borderColor: theme.border,
          backgroundColor: theme.surfaceAlt,
        },
      ]}
      accessibilityLabel={`${t("Backend connection")}: ${label}`}
      testID="connection-status"
    >
      <View style={[styles.dot, { backgroundColor: dotColor }]} />
      <Text style={[styles.text, { color: theme.text }]}>
        {t("Backend:")} {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    fontSize: 12,
    fontWeight: "700",
  },
});
