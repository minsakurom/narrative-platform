import type {
  CharacterDto,
  EventDto,
  LocationDto,
  RelationshipDto,
  SessionDto,
  StoryDto,
  UniverseDto,
  WorldDto,
} from "@narrative/contracts";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { createMobileApiClient } from "./src/api/client";
import { ConnectionBadge } from "./src/components/ConnectionBadge";
import { ChipButton, EmptyNotice } from "./src/components/MobileUi";
import { useBackendConnection } from "./src/hooks/useBackendConnection";
import { translateMobile } from "./src/i18n";
import {
  MOBILE_ENVIRONMENTS,
  createDefaultMobileContext,
  createDefaultMobilePreferences,
  loadMobileContext,
  loadMobilePreferences,
  saveMobileContext,
  saveMobilePreferences,
  type MobileEnvironment,
  type MobileNavigationContext,
  type MobilePreferences,
} from "./src/preferences";
import { ArchiveScreen } from "./src/screens/ArchiveScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { ObservatoryScreen } from "./src/screens/ObservatoryScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { StudioScreen } from "./src/screens/StudioScreen";
import { DENSITY_METRICS, PALETTE_THEMES } from "./src/theme";

const ENV_LABELS: Readonly<Record<MobileEnvironment, string>> = {
  home: "Home",
  studio: "Studio",
  observatory: "Observatory",
  archive: "Archive",
  settings: "Settings",
};

export default function App() {
  const apiSetup = useMemo(() => createMobileApiClient(), []);
  const client = apiSetup.ok ? apiSetup.client : null;
  const { state: connectionState, refresh: refreshConnection } = useBackendConnection(client);
  const { width } = useWindowDimensions();
  const isWide = width >= 760;

  const [preferences, setPreferences] = useState<MobilePreferences>(() => loadMobilePreferences());
  const [navContext, setNavContext] = useState<MobileNavigationContext>(() => loadMobileContext());

  const [universes, setUniverses] = useState<readonly UniverseDto[]>([]);
  const [worlds, setWorlds] = useState<readonly WorldDto[]>([]);
  const [stories, setStories] = useState<readonly StoryDto[]>([]);
  const [characters, setCharacters] = useState<readonly CharacterDto[]>([]);
  const [locations, setLocations] = useState<readonly LocationDto[]>([]);
  const [relationships, setRelationships] = useState<readonly RelationshipDto[]>([]);
  const [sessions, setSessions] = useState<readonly SessionDto[]>([]);
  const [events, setEvents] = useState<readonly EventDto[]>([]);

  const theme = PALETTE_THEMES[preferences.palette];
  const density = DENSITY_METRICS[preferences.density];
  const t = useCallback(
    (key: string, vars?: Readonly<Record<string, string | number>>): string =>
      translateMobile(preferences.language, key, vars),
    [preferences.language],
  );

  const updatePreferences = useCallback((patch: Partial<MobilePreferences>): void => {
    setPreferences((prev) => {
      const next: MobilePreferences = { ...prev, ...patch };
      saveMobilePreferences(next);
      return next;
    });
  }, []);

  const resetPreferences = useCallback((): void => {
    const defaults = createDefaultMobilePreferences();
    saveMobilePreferences(defaults);
    setPreferences(defaults);
  }, []);

  const updateContext = useCallback(
    (updater: (prev: MobileNavigationContext) => MobileNavigationContext): void => {
      setNavContext((prev) => {
        const next = updater(prev);
        saveMobileContext(next);
        return next;
      });
    },
    [],
  );

  const selectedWorld = useMemo(
    () => worlds.find((w) => w.id === navContext.selectedWorldId) ?? null,
    [worlds, navContext.selectedWorldId],
  );

  const loadWorkspaceData = useCallback(async (): Promise<void> => {
    if (client === null) return;
    try {
      const [uniRes, worldRes] = await Promise.all([
        client.listUniverses({ limit: 100 }),
        client.listWorlds({ limit: 100 }),
      ]);
      setUniverses(uniRes.items);
      setWorlds(worldRes.items);

      const targetWorldId =
        navContext.selectedWorldId &&
        worldRes.items.some((w) => w.id === navContext.selectedWorldId)
          ? navContext.selectedWorldId
          : (worldRes.items[0]?.id ?? null);

      if (targetWorldId !== navContext.selectedWorldId) {
        updateContext((prev) => ({ ...prev, selectedWorldId: targetWorldId }));
      }

      if (targetWorldId !== null) {
        const [stRes, chRes, locRes, relRes, sessRes, evtRes] = await Promise.all([
          client.listStories({ worldId: targetWorldId, limit: 100 }),
          client.listCharacters({ worldId: targetWorldId, limit: 100 }),
          client.listLocations({ worldId: targetWorldId, limit: 100 }),
          client.listRelationships({ worldId: targetWorldId, limit: 100 }),
          client.listSessions({ worldId: targetWorldId, limit: 100 }),
          client.listEvents({ worldId: targetWorldId, limit: 50 }),
        ]);
        setStories(stRes.items);
        setCharacters(chRes.items);
        setLocations(locRes.items);
        setRelationships(relRes.items);
        setSessions(sessRes.items);
        setEvents(evtRes.items);
      } else {
        const evtRes = await client.listEvents({ limit: 25 });
        setStories([]);
        setCharacters([]);
        setLocations([]);
        setRelationships([]);
        setSessions([]);
        setEvents(evtRes.items);
      }
    } catch {
      // Backend error state surfaces through useBackendConnection
    }
  }, [client, navContext.selectedWorldId, updateContext]);

  useEffect(() => {
    if (connectionState.status === "connected") {
      void loadWorkspaceData();
    }
  }, [connectionState.status, loadWorkspaceData]);

  const handleRefreshAll = useCallback((): void => {
    refreshConnection();
    void loadWorkspaceData();
  }, [refreshConnection, loadWorkspaceData]);

  const selectWorld = useCallback(
    (worldId: string | null): void => {
      updateContext((prev) => ({ ...prev, selectedWorldId: worldId }));
    },
    [updateContext],
  );

  const navigateEnvironment = useCallback(
    (env: MobileEnvironment): void => {
      updateContext((prev) => ({ ...prev, environment: env }));
    },
    [updateContext],
  );

  const renderMainContent = () => {
    if (!apiSetup.ok) {
      return (
        <EmptyNotice
          title={t("Invalid mobile configuration")}
          message={apiSetup.message}
          theme={theme}
        />
      );
    }

    if (navContext.environment === "home") {
      return (
        <HomeScreen
          connectionState={connectionState}
          worlds={worlds}
          selectedWorld={selectedWorld}
          recentEvents={events}
          onSelectWorld={(id) => selectWorld(id)}
          onNavigate={navigateEnvironment}
          onRefresh={handleRefreshAll}
          theme={theme}
          density={density}
          t={t}
        />
      );
    }

    if (navContext.environment === "studio") {
      return (
        <StudioScreen
          section={navContext.sections.studio}
          onChangeSection={(sec) =>
            updateContext((prev) => ({
              ...prev,
              sections: { ...prev.sections, studio: sec },
            }))
          }
          client={client}
          universes={universes}
          worlds={worlds}
          selectedWorld={selectedWorld}
          stories={stories}
          characters={characters}
          locations={locations}
          onSelectWorld={(id) => selectWorld(id)}
          onMutated={loadWorkspaceData}
          theme={theme}
          density={density}
          t={t}
        />
      );
    }

    if (navContext.environment === "observatory") {
      return (
        <ObservatoryScreen
          section={navContext.sections.observatory}
          onChangeSection={(sec) =>
            updateContext((prev) => ({
              ...prev,
              sections: { ...prev.sections, observatory: sec },
            }))
          }
          client={client}
          selectedWorld={selectedWorld}
          stories={stories}
          characters={characters}
          locations={locations}
          relationships={relationships}
          events={events}
          sessions={sessions}
          onMutated={loadWorkspaceData}
          theme={theme}
          density={density}
          t={t}
        />
      );
    }

    if (navContext.environment === "archive") {
      return (
        <ArchiveScreen
          section={navContext.sections.archive}
          onChangeSection={(sec) =>
            updateContext((prev) => ({
              ...prev,
              sections: { ...prev.sections, archive: sec },
            }))
          }
          client={client}
          selectedWorld={selectedWorld}
          stories={stories}
          characters={characters}
          locations={locations}
          events={events}
          sessions={sessions}
          onMutated={loadWorkspaceData}
          theme={theme}
          density={density}
          t={t}
        />
      );
    }

    return (
      <SettingsScreen
        section={navContext.sections.settings}
        onChangeSection={(sec) =>
          updateContext((prev) => ({
            ...prev,
            sections: { ...prev.sections, settings: sec },
          }))
        }
        preferences={preferences}
        onUpdatePreferences={updatePreferences}
        onResetPreferences={resetPreferences}
        connectionState={connectionState}
        apiBaseUrl={apiSetup.apiBaseUrl}
        onRefreshBackend={handleRefreshAll}
        theme={theme}
        density={density}
        t={t}
      />
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <StatusBar style="light" />
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomColor: theme.border,
            paddingHorizontal: density.pad,
            paddingVertical: Math.max(10, density.pad - 4),
          },
        ]}
      >
        <View style={styles.brandBlock}>
          <Text style={[styles.eyebrow, { color: theme.accent }]}>{t("NARRATIVE PLATFORM")}</Text>
          <Text style={[styles.brandTitle, { color: theme.text }]}>
            {t(ENV_LABELS[navContext.environment])}
          </Text>
        </View>
        <ConnectionBadge state={connectionState} configured={apiSetup.ok} theme={theme} t={t} />
      </View>

      {navContext.environment !== "settings" && worlds.length > 0 ? (
        <View
          style={[
            styles.worldBar,
            {
              backgroundColor: theme.surface,
              borderBottomColor: theme.border,
              paddingHorizontal: density.pad,
            },
          ]}
        >
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.worldBarRow}>
              <Text style={[styles.worldLabel, { color: theme.muted }]}>{t("World")}:</Text>
              {worlds.map((world) => (
                <ChipButton
                  key={world.id}
                  label={world.name}
                  active={selectedWorld?.id === world.id}
                  onPress={() => selectWorld(world.id)}
                  theme={theme}
                  density={density}
                />
              ))}
              {selectedWorld ? (
                <ChipButton
                  label={t("Clear world")}
                  onPress={() => selectWorld(null)}
                  theme={theme}
                  density={density}
                />
              ) : null}
            </View>
          </ScrollView>
        </View>
      ) : null}

      <View style={[styles.bodyRow, isWide ? styles.bodyRowWide : null]}>
        {isWide ? (
          <View
            style={[
              styles.rail,
              {
                backgroundColor: theme.surface,
                borderRightColor: theme.border,
                padding: density.pad,
              },
            ]}
          >
            {MOBILE_ENVIRONMENTS.map((env) => {
              const active = navContext.environment === env;
              return (
                <Pressable
                  key={env}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => navigateEnvironment(env)}
                  style={[
                    styles.railItem,
                    {
                      backgroundColor: active ? theme.surfaceAlt : "transparent",
                      borderColor: active ? theme.accent : "transparent",
                    },
                  ]}
                >
                  <Text style={[styles.railText, { color: active ? theme.text : theme.muted }]}>
                    {t(ENV_LABELS[env])}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { padding: density.pad, gap: density.gap }]}
        >
          {renderMainContent()}
        </ScrollView>
      </View>

      {!isWide ? (
        <View
          style={[
            styles.bottomNav,
            {
              backgroundColor: theme.surface,
              borderTopColor: theme.border,
            },
          ]}
        >
          {MOBILE_ENVIRONMENTS.map((env) => {
            const active = navContext.environment === env;
            return (
              <Pressable
                key={env}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => navigateEnvironment(env)}
                style={styles.bottomNavItem}
              >
                <View
                  style={[
                    styles.bottomIndicator,
                    { backgroundColor: active ? theme.accent : "transparent" },
                  ]}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.bottomNavText, { color: active ? theme.accent : theme.muted }]}
                >
                  {t(ENV_LABELS[env])}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export { createDefaultMobileContext };

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  brandBlock: {
    gap: 2,
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
  },
  brandTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  worldBar: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  worldBarRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  worldLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  bodyRow: {
    flex: 1,
  },
  bodyRowWide: {
    flexDirection: "row",
  },
  rail: {
    width: 196,
    borderRightWidth: 1,
    gap: 6,
  },
  railItem: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  railText: {
    fontSize: 14,
    fontWeight: "700",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 28,
  },
  bottomNav: {
    borderTopWidth: 1,
    flexDirection: "row",
  },
  bottomNavItem: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 4,
    gap: 4,
  },
  bottomIndicator: {
    width: 24,
    height: 3,
    borderRadius: 2,
  },
  bottomNavText: {
    fontSize: 11,
    fontWeight: "700",
  },
});
