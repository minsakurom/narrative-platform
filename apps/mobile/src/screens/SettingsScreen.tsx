import { StyleSheet, Text, View } from "react-native";
import {
  ActionButton,
  Card,
  ChipButton,
  SectionHeader,
  type ThemedProps,
} from "../components/MobileUi";
import type { ConnectionState } from "../hooks/useBackendConnection";
import { LANGUAGES, type Language } from "../i18n";
import type { MobilePreferences } from "../preferences";
import { OverviewScreen } from "./OverviewScreen";
import { SystemScreen } from "./SystemScreen";
import { APP_PALETTES, DENSITIES, PALETTE_THEMES, type AppPalette, type Density } from "../theme";

interface SettingsScreenProps extends ThemedProps {
  readonly section: "preferences" | "diagnostics";
  readonly onChangeSection: (section: "preferences" | "diagnostics") => void;
  readonly preferences: MobilePreferences;
  readonly onUpdatePreferences: (patch: Partial<MobilePreferences>) => void;
  readonly onResetPreferences: () => void;
  readonly connectionState: ConnectionState;
  readonly apiBaseUrl: string;
  readonly onRefreshBackend: () => void;
}

const PALETTE_LABELS: Readonly<Record<AppPalette, string>> = {
  obsidian: "Obsidian",
  basalt: "Basalt",
  umber: "Umber",
  tide: "Tide",
};

const DENSITY_LABELS: Readonly<Record<Density, string>> = {
  compact: "Compact",
  balanced: "Balanced",
  spacious: "Spacious",
};

const LANGUAGE_LABELS: Readonly<Record<Language, string>> = {
  en: "English",
  es: "Español",
};

export function SettingsScreen({
  section,
  onChangeSection,
  preferences,
  onUpdatePreferences,
  onResetPreferences,
  connectionState,
  apiBaseUrl,
  onRefreshBackend,
  theme,
  density,
  t,
}: SettingsScreenProps) {
  return (
    <View style={{ gap: density.gap }}>
      <View style={styles.rowWrap}>
        <ChipButton
          label={t("Preferences")}
          active={section === "preferences"}
          onPress={() => onChangeSection("preferences")}
          theme={theme}
          density={density}
        />
        <ChipButton
          label={t("Diagnostics")}
          active={section === "diagnostics"}
          onPress={() => onChangeSection("diagnostics")}
          theme={theme}
          density={density}
        />
      </View>

      {section === "preferences" ? (
        <Card theme={theme} density={density}>
          <SectionHeader
            eyebrow={t("Settings")}
            title={t("Preferences")}
            theme={theme}
            right={
              <ActionButton
                label={t("Reset preferences")}
                onPress={onResetPreferences}
                theme={theme}
                density={density}
                variant="secondary"
              />
            }
          />
          <Text style={[styles.hint, { color: theme.muted }]}>
            {t("Settings and diagnostics stay separated from creative and analytical workspaces.")}
          </Text>

          <View style={styles.group}>
            <Text style={[styles.groupLabel, { color: theme.text }]}>{t("Interface palette")}</Text>
            <View style={styles.rowWrap}>
              {APP_PALETTES.map((paletteId) => {
                const preview = PALETTE_THEMES[paletteId];
                const active = preferences.palette === paletteId;
                return (
                  <View
                    key={paletteId}
                    style={[
                      styles.paletteOption,
                      {
                        borderColor: active ? theme.accent : theme.border,
                        backgroundColor: preview.surface,
                      },
                    ]}
                  >
                    <View style={styles.swatchRow}>
                      <View style={[styles.swatch, { backgroundColor: preview.background }]} />
                      <View style={[styles.swatch, { backgroundColor: preview.accent }]} />
                      <View style={[styles.swatch, { backgroundColor: preview.sage }]} />
                      <View style={[styles.swatch, { backgroundColor: preview.terracotta }]} />
                    </View>
                    <ChipButton
                      label={t(PALETTE_LABELS[paletteId])}
                      active={active}
                      onPress={() => onUpdatePreferences({ palette: paletteId })}
                      theme={theme}
                      density={density}
                    />
                  </View>
                );
              })}
            </View>
          </View>

          <View style={styles.group}>
            <Text style={[styles.groupLabel, { color: theme.text }]}>
              {t("Interface language")}
            </Text>
            <View style={styles.rowWrap}>
              {LANGUAGES.map((lang) => (
                <ChipButton
                  key={lang}
                  label={t(LANGUAGE_LABELS[lang])}
                  active={preferences.language === lang}
                  onPress={() => onUpdatePreferences({ language: lang })}
                  theme={theme}
                  density={density}
                />
              ))}
            </View>
          </View>

          <View style={styles.group}>
            <Text style={[styles.groupLabel, { color: theme.text }]}>{t("Interface density")}</Text>
            <View style={styles.rowWrap}>
              {DENSITIES.map((d) => (
                <ChipButton
                  key={d}
                  label={t(DENSITY_LABELS[d])}
                  active={preferences.density === d}
                  onPress={() => onUpdatePreferences({ density: d })}
                  theme={theme}
                  density={density}
                />
              ))}
            </View>
          </View>

          <Text style={[styles.note, { color: theme.muted }]}>
            {t("Preferences are saved locally on this device.")}
          </Text>
        </Card>
      ) : (
        <View style={{ gap: density.gap }}>
          <OverviewScreen
            state={connectionState}
            apiBaseUrl={apiBaseUrl}
            onRefresh={onRefreshBackend}
            theme={theme}
            density={density}
            t={t}
          />
          <SystemScreen
            state={connectionState}
            onRefresh={onRefreshBackend}
            theme={theme}
            density={density}
            t={t}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  rowWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  hint: {
    fontSize: 13,
    lineHeight: 19,
  },
  group: {
    gap: 8,
    paddingTop: 6,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: "700",
  },
  paletteOption: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 8,
    gap: 8,
  },
  swatchRow: {
    flexDirection: "row",
    gap: 4,
  },
  swatch: {
    width: 16,
    height: 10,
    borderRadius: 3,
  },
  note: {
    fontSize: 12,
    paddingTop: 6,
  },
});
