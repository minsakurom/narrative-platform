import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ConnectionFailure } from "../hooks/useBackendConnection";
import { colors } from "../theme";

interface ErrorPanelProps {
  readonly failure: ConnectionFailure;
  readonly onRetry: () => void;
  readonly title?: string;
}

export function ErrorPanel({
  failure,
  onRetry,
  title = "Backend connection failed",
}: ErrorPanelProps) {
  const details = [
    `Kind: ${failure.kind}`,
    failure.status !== undefined ? `HTTP ${failure.status}` : null,
    failure.code !== undefined ? `Code: ${failure.code}` : null,
    failure.requestId !== undefined ? `Request: ${failure.requestId}` : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <View style={styles.panel} testID="connection-error">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{failure.message}</Text>
      <Text style={styles.details}>{details}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [styles.button, pressed ? styles.buttonPressed : null]}
      >
        <Text style={styles.buttonText}>Retry connection</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 16,
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(255, 143, 163, 0.45)",
    backgroundColor: "rgba(255, 143, 163, 0.08)",
    gap: 8,
  },
  title: {
    color: colors.danger,
    fontSize: 16,
    fontWeight: "700",
  },
  message: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  details: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: colors.accentStrong,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
