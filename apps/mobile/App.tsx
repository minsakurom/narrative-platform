import { useMemo, useState } from "react";
import { APPLICATION_NAME, CONTRACT_VERSION } from "@narrative/contracts";
import { StatusBar } from "expo-status-bar";
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from "react-native";
import { createMobileApiClient } from "./src/api/client";
import { ConnectionBadge } from "./src/components/ConnectionBadge";
import { useBackendConnection } from "./src/hooks/useBackendConnection";
import { OverviewScreen } from "./src/screens/OverviewScreen";
import { SystemScreen } from "./src/screens/SystemScreen";
import { colors } from "./src/theme";

type MobileScreen = "overview" | "system";

export default function App() {
  const setup = useMemo(() => createMobileApiClient(), []);
  const [screen, setScreen] = useState<MobileScreen>("overview");
  const { state, refresh } = useBackendConnection(setup.ok ? setup.client : null);
  const apiBaseUrl = setup.ok ? setup.apiBaseUrl : "Not configured";

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.shell}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>NARRATIVE SIMULATION PLATFORM · MOBILE</Text>
            <Text style={styles.title}>Narrative Platform</Text>
          </View>
          <ConnectionBadge state={state} configured={setup.ok} />
        </View>

        <View style={styles.tabs} accessibilityLabel="Primary navigation">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: screen === "overview" }}
            onPress={() => setScreen("overview")}
            style={[styles.tab, screen === "overview" ? styles.tabActive : null]}
          >
            <Text style={[styles.tabText, screen === "overview" ? styles.tabTextActive : null]}>
              Overview
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: screen === "system" }}
            onPress={() => setScreen("system")}
            style={[styles.tab, screen === "system" ? styles.tabActive : null]}
          >
            <Text style={[styles.tabText, screen === "system" ? styles.tabTextActive : null]}>
              System
            </Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {!setup.ok ? (
            <View style={styles.card} testID="config-error">
              <Text style={styles.label}>CONFIGURATION ERROR</Text>
              <Text style={styles.subheading}>Invalid mobile configuration</Text>
              <Text style={styles.errorMessage}>{setup.message}</Text>
            </View>
          ) : screen === "system" ? (
            <SystemScreen state={state} apiBaseUrl={apiBaseUrl} onRefresh={refresh} />
          ) : (
            <OverviewScreen state={state} apiBaseUrl={apiBaseUrl} onRefresh={refresh} />
          )}
        </ScrollView>

        <Text style={styles.footer}>
          Project Foundation · {APPLICATION_NAME} · contracts v{CONTRACT_VERSION}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  shell: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  headerText: {
    flexShrink: 1,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.1,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "800",
    marginTop: 2,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  tabActive: {
    backgroundColor: "rgba(143, 107, 255, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(183, 148, 255, 0.4)",
  },
  tabText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  tabTextActive: {
    color: colors.text,
  },
  content: {
    padding: 18,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 18,
    gap: 8,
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
  },
  errorMessage: {
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    color: colors.muted,
    fontSize: 10,
    textAlign: "center",
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
});
