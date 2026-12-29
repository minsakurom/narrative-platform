import { Pressable, StyleSheet, Text, View } from "react-native";
import type { ConnectionFailure } from "../hooks/useBackendConnection";
import { PALETTE_THEMES, type PaletteTheme } from "../theme";

interface ErrorPanelProps {
  readonly failure: ConnectionFailure;
  readonly onRetry: () => void;
  readonly title?: string;
  readonly theme?: PaletteTheme;
  readonly t?: (key: string, vars?: Readonly<Record<string, string | number>>) => string;
}

const defaultT = (key: string): string => key;

export function ErrorPanel({
  failure,
  onRetry,
  title,
  theme = PALETTE_THEMES.obsidian,
  t = defaultT,
}: ErrorPanelProps) {
  const details = [
    t("Kind: {kind}", { kind: failure.kind }),
    failure.status !== undefined ? t("HTTP {status}", { status: failure.status }) : null,
    failure.code !== undefined ? t("Code: {code}", { code: failure.code }) : null,
    failure.requestId !== undefined ? t("Request: {id}", { id: failure.requestId }) : null,
  ]
    .filter((part): part is string => part !== null)
    .join(" · ");

  return (
    <View
      style={[
        styles.panel,
        {
          borderColor: theme.terracotta,
          backgroundColor: theme.surfaceAlt,
        },
      ]}
      testID="connection-error"
    >
      <Text style={[styles.title, { color: theme.danger }]}>
        {title ?? t("Backend connection failed")}
      </Text>
      <Text style={[styles.message, { color: theme.text }]}>{failure.message}</Text>
      <Text style={[styles.details, { color: theme.muted }]}>{details}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: theme.accentStrong },
          pressed ? styles.buttonPressed : null,
        ]}
      >
        <Text style={[styles.buttonText, { color: theme.onAccent }]}>{t("Retry connection")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 12,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
  },
  message: {
    fontSize: 14,
    lineHeight: 20,
  },
  details: {
    fontSize: 12,
    lineHeight: 18,
  },
  button: {
    alignSelf: "flex-start",
    marginTop: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: "700",
  },
});
