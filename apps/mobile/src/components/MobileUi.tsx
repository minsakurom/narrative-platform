import type { ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import type { DensityMetrics, PaletteTheme } from "../theme";

export type Translator = (key: string, vars?: Readonly<Record<string, string | number>>) => string;

export interface ThemedProps {
  readonly theme: PaletteTheme;
  readonly density: DensityMetrics;
  readonly t: Translator;
}

export function Card({
  theme,
  density,
  children,
}: {
  readonly theme: PaletteTheme;
  readonly density: DensityMetrics;
  readonly children: ReactNode;
}) {
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
          padding: density.pad,
          gap: Math.max(8, density.gap - 2),
        },
      ]}
    >
      {children}
    </View>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  theme,
  right,
}: {
  readonly eyebrow?: string;
  readonly title: string;
  readonly theme: PaletteTheme;
  readonly right?: ReactNode;
}) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.flex}>
        {eyebrow ? <Text style={[styles.eyebrow, { color: theme.accent }]}>{eyebrow}</Text> : null}
        <Text style={[styles.title, { color: theme.text }]}>{title}</Text>
      </View>
      {right ?? null}
    </View>
  );
}

export function ChipButton({
  label,
  active = false,
  onPress,
  theme,
  density,
  disabled = false,
  testID,
}: {
  readonly label: string;
  readonly active?: boolean;
  readonly onPress: () => void;
  readonly theme: PaletteTheme;
  readonly density: DensityMetrics;
  readonly disabled?: boolean;
  readonly testID?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? theme.accent : theme.border,
          backgroundColor: active ? theme.accent : theme.surfaceAlt,
          paddingHorizontal: density.controlPadX,
          paddingVertical: Math.max(6, density.controlPadY - 2),
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.chipText,
          {
            color: active ? theme.onAccent : theme.text,
            fontSize: density.smallFont,
          },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ActionButton({
  label,
  onPress,
  theme,
  density,
  variant = "primary",
  disabled = false,
  testID,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly theme: PaletteTheme;
  readonly density: DensityMetrics;
  readonly variant?: "primary" | "secondary" | "danger";
  readonly disabled?: boolean;
  readonly testID?: string;
}) {
  const backgroundColor =
    variant === "primary"
      ? theme.accent
      : variant === "danger"
        ? theme.surfaceAlt
        : theme.surfaceAlt;
  const borderColor =
    variant === "primary" ? theme.accent : variant === "danger" ? theme.terracotta : theme.border;
  const textColor =
    variant === "primary" ? theme.onAccent : variant === "danger" ? theme.danger : theme.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor,
          borderColor,
          paddingHorizontal: density.controlPadX,
          paddingVertical: density.controlPadY,
          opacity: disabled ? 0.48 : pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text style={[styles.buttonText, { color: textColor, fontSize: density.smallFont }]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyNotice({
  title,
  message,
  theme,
}: {
  readonly title: string;
  readonly message: string;
  readonly theme: PaletteTheme;
}) {
  return (
    <View
      style={[
        styles.emptyBox,
        {
          borderColor: theme.border,
          backgroundColor: theme.surfaceAlt,
        },
      ]}
    >
      <Text style={[styles.emptyTitle, { color: theme.text }]}>{title}</Text>
      <Text style={[styles.emptyMessage, { color: theme.muted }]}>{message}</Text>
    </View>
  );
}

export function InlineBanner({
  message,
  tone = "error",
  theme,
}: {
  readonly message: string;
  readonly tone?: "error" | "ok" | "info";
  readonly theme: PaletteTheme;
}) {
  const borderColor =
    tone === "error" ? theme.terracotta : tone === "ok" ? theme.sage : theme.border;
  const color = tone === "error" ? theme.danger : tone === "ok" ? theme.ok : theme.text;

  return (
    <View
      style={[
        styles.banner,
        {
          borderColor,
          backgroundColor: theme.surfaceAlt,
        },
      ]}
    >
      <Text style={[styles.bannerText, { color }]}>{message}</Text>
    </View>
  );
}

export function FieldInput({
  label,
  value,
  onChangeText,
  placeholder,
  multiline = false,
  theme,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (next: string) => void;
  readonly placeholder?: string;
  readonly multiline?: boolean;
  readonly theme: PaletteTheme;
}) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: theme.muted }]}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.muted}
        multiline={multiline}
        style={[
          styles.input,
          multiline ? styles.textarea : null,
          {
            color: theme.text,
            backgroundColor: theme.background,
            borderColor: theme.border,
          },
        ]}
      />
    </View>
  );
}

export function FormModal({
  visible,
  title,
  onClose,
  theme,
  density,
  t,
  children,
}: {
  readonly visible: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly theme: PaletteTheme;
  readonly density: DensityMetrics;
  readonly t: Translator;
  readonly children: ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View
          style={[
            styles.modalCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              padding: density.pad,
            },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>{title}</Text>
            <ActionButton
              label={t("Close")}
              onPress={onClose}
              theme={theme}
              density={density}
              variant="secondary"
            />
          </View>
          <ScrollView contentContainerStyle={styles.modalBody}>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: 12,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  title: {
    fontSize: 17,
    fontWeight: "700",
  },
  chip: {
    borderWidth: 1,
    borderRadius: 999,
  },
  chipText: {
    fontWeight: "700",
  },
  button: {
    borderWidth: 1,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    fontWeight: "700",
  },
  emptyBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    gap: 4,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  emptyMessage: {
    fontSize: 13,
    lineHeight: 19,
  },
  banner: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bannerText: {
    fontSize: 13,
    lineHeight: 18,
  },
  field: {
    gap: 5,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  textarea: {
    minHeight: 72,
    textAlignVertical: "top",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    maxHeight: "88%",
    borderWidth: 1,
    borderRadius: 14,
    gap: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    flex: 1,
  },
  modalBody: {
    gap: 12,
    paddingBottom: 6,
  },
});
