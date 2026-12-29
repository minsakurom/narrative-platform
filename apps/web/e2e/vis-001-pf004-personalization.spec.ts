import { expect, test, type Page } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  openEnvironment,
  seedWorld,
  selectWorkspaceWorld,
} from "./helpers";

const PREFERENCES_KEY = "narrative.vis001.preferences.v1";

/** English interface phrases that must never surface in the Spanish UI. */
const FORBIDDEN_ENGLISH = [
  "Home",
  "Studio",
  "Observatory",
  "Archive",
  "Settings",
  "Overview",
  "System",
  "Worlds",
  "Stories",
  "Characters",
  "Locations",
  "Relationships",
  "Timeline",
  "Analysis",
  "Simulations",
  "Library",
  "Versions",
  "Sessions",
  "Event history",
  "Appearance",
  "Density",
  "Navigation",
  "Workspace",
  "Accessibility",
  "Connected",
  "Save changes",
  "New world",
  "New universe",
  "New story",
  "New character",
  "New location",
  "Search worlds",
  "Search stories",
  "Search characters",
  "Search locations",
  "Select a world",
  "Global navigation",
  "Entry experience",
  "World context",
  "Interface palette",
  "Interface language",
  "Hide inspector",
  "Show activity",
  "Refresh workspace",
  "Close dialog",
  "Edit world",
  "Edit universe",
  "Edit story",
  "Edit relationship",
  "Archive world",
  "Archive universe",
  "Archive story",
  "Archive relationship",
  "No worlds yet",
  "No universe yet",
  "No stories in this world",
  "Stored worlds",
  "Stored stories",
  "Appearance, density, navigation and accessibility are back to defaults.",
];

const FORBIDDEN_PATTERN = new RegExp(
  `\\b(?:${FORBIDDEN_ENGLISH.map((phrase) => phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`,
);

async function expectSpanishText(page: Page, context: string): Promise<void> {
  // User-entered records (names, descriptions, payloads) are intentionally stored
  // verbatim and may legitimately contain English words from other fixtures.
  // Strip data-bearing regions so the scan judges interface chrome only.
  const text = await page.evaluate(() => {
    const clone = document.body.cloneNode(true) as HTMLElement;
    for (const selector of [
      ".data-table tbody",
      ".universe-strip",
      ".world-select",
      ".toast-region",
      ".inspector-details",
      ".activity-panel",
      ".event-feed",
      ".json-block",
      "pre",
      "code",
    ]) {
      clone.querySelectorAll(selector).forEach((node) => node.remove());
    }
    return clone.innerText;
  });
  expect(text, `${context}: Spanish UI still exposes English chrome`).not.toMatch(
    FORBIDDEN_PATTERN,
  );
  expect(text, `${context}: raw interpolation or missing value leaked`).not.toMatch(
    /\{[a-zA-Z0-9_]+\}|\bundefined\b|\[object Object\]/,
  );
}

async function readTheme(page: Page) {
  return page.evaluate(() => {
    const app = document.querySelector<HTMLElement>(".app");
    if (app === null) throw new Error("App shell missing");
    const style = getComputedStyle(app);
    return {
      background: style.backgroundColor,
      color: style.color,
      tokenBackground: style.getPropertyValue("--color-bg").trim(),
      tokenSurface: style.getPropertyValue("--color-surface").trim(),
      tokenAction: style.getPropertyValue("--color-action").trim(),
      rootPalette: document.documentElement.dataset.palette ?? null,
      appPalette: app.dataset.palette ?? null,
      rootLang: document.documentElement.lang,
      appLang: app.getAttribute("lang"),
    };
  });
}

const PALETTE_EXPECTATIONS = {
  obsidian: {
    background: "rgb(11, 10, 18)",
    hex: "#0b0a12",
    surfaceHex: "#141221",
    actionHex: "#a78bfa",
    action: "rgb(167, 139, 250)",
  },
  basalt: {
    background: "rgb(11, 16, 32)",
    hex: "#0b1020",
    surfaceHex: "#131a2e",
    actionHex: "#a5b4fc",
    action: "rgb(165, 180, 252)",
  },
  umber: {
    background: "rgb(19, 13, 21)",
    hex: "#130d15",
    surfaceHex: "#1f1622",
    actionHex: "#d0a8ff",
    action: "rgb(208, 168, 255)",
  },
  tide: {
    background: "rgb(9, 17, 22)",
    hex: "#091116",
    surfaceHex: "#101e26",
    actionHex: "#a5c8ff",
    action: "rgb(165, 200, 255)",
  },
} as const;

type PaletteId = keyof typeof PALETTE_EXPECTATIONS;

async function expectPalette(
  page: Page,
  palette: PaletteId,
  controlsVisible = false,
): Promise<void> {
  const expected = PALETTE_EXPECTATIONS[palette];
  await expect.poll(async () => (await readTheme(page)).rootPalette).toBe(palette);
  const theme = await readTheme(page);
  expect(theme.appPalette).toBe(palette);
  expect(theme.background, `${palette} rendered background`).toBe(expected.background);
  expect(theme.tokenBackground.toLowerCase(), `${palette} --color-bg`).toBe(expected.hex);
  expect(theme.tokenSurface.toLowerCase(), `${palette} --color-surface`).toBe(expected.surfaceHex);
  expect(theme.tokenAction.toLowerCase(), `${palette} --color-action`).toBe(expected.actionHex);
  if (controlsVisible) {
    await expect(page.getByTestId(`palette-${palette}`)).toHaveAttribute("aria-pressed", "true");
  }
}

async function storedPreferences(page: Page) {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as Record<string, unknown>);
  }, PREFERENCES_KEY);
}

test.describe("PF-004 Spanish interface and persistence", () => {
  test("switches the whole application to Spanish, scans every route for English leftovers and persists", async ({
    page,
    request,
  }) => {
    test.setTimeout(180_000);
    const seed = await seedWorld(request, "PF004 i18n");

    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    await openEnvironment(page, "Settings");
    await expect(page.locator("h1")).toHaveText("Appearance");
    await expect(page.getByTestId("language-en")).toHaveAttribute("aria-pressed", "true");
    await page.getByTestId("language-es").click();

    await expect(page.getByTestId("language-es")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("language-en")).toHaveAttribute("aria-pressed", "false");
    const theme = await readTheme(page);
    expect(theme.rootLang).toBe("es");
    expect(theme.appLang).toBe("es");
    await expect(page.locator("h1")).toHaveText("Apariencia");
    await expect(page.getByRole("heading", { name: "Paleta de la interfaz" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Idioma de la interfaz" })).toBeVisible();

    await expect(page.getByRole("complementary", { name: "Navegación global" })).toBeVisible();
    for (const label of ["Inicio", "Estudio", "Observatorio", "Archivo", "Configuración"]) {
      await expect(page.getByRole("link", { name: label, exact: true }).first()).toBeVisible();
    }

    const preferences = await storedPreferences(page);
    expect((preferences?.appearance as { readonly language?: string } | undefined)?.language).toBe(
      "es",
    );

    await expectSpanishText(page, "Settings · Apariencia");

    // Every route must render Spanish chrome, headings and controls.
    const routes: readonly { readonly hash: string; readonly heading: string | null }[] = [
      { hash: "/#/home", heading: null },
      { hash: "/#/studio/worlds", heading: "Mundos" },
      { hash: "/#/studio/stories", heading: "Historias" },
      { hash: "/#/studio/characters", heading: "Personajes" },
      { hash: "/#/studio/locations", heading: "Ubicaciones" },
      { hash: "/#/observatory/relationships", heading: "Relaciones" },
      { hash: "/#/observatory/timeline", heading: "Línea temporal" },
      { hash: "/#/observatory/events", heading: "Eventos" },
      { hash: "/#/observatory/analysis", heading: "Análisis" },
      { hash: "/#/observatory/simulations", heading: "Simulaciones" },
      { hash: "/#/archive/library", heading: "Biblioteca" },
      { hash: "/#/archive/versions", heading: "Versiones" },
      { hash: "/#/archive/events", heading: "Historial de eventos" },
      { hash: "/#/archive/sessions", heading: "Sesiones" },
      { hash: "/#/settings/appearance", heading: "Apariencia" },
      { hash: "/#/settings/density", heading: "Densidad" },
      { hash: "/#/settings/navigation", heading: "Navegación" },
      { hash: "/#/settings/workspace", heading: "Espacio de trabajo" },
      { hash: "/#/settings/accessibility", heading: "Accesibilidad" },
      { hash: "/#/overview", heading: null },
      { hash: "/#/system", heading: null },
    ];
    for (const route of routes) {
      await page.goto(route.hash);
      await expect(page.locator("h1").first(), `${route.hash} h1`).toBeVisible();
      if (route.heading !== null) {
        await expect(page.locator("h1").first(), `${route.hash} heading`).toHaveText(route.heading);
      }
      await expectSpanishText(page, route.hash);
    }

    // Component reference is a documentation surface: assert its translated entry points.
    await page.goto("/#/settings/reference");
    await expect(page.locator("h1").first()).toContainText("Referencia de componentes");
    await expect(
      page.getByText("Appearance, density, navigation and accessibility").first(),
    ).toHaveCount(0);

    // The archived-style seeded records keep their own data but are labelled in Spanish.
    await page.goto("/#/studio/worlds");
    await expect(page.getByRole("heading", { name: "Mundos", level: 1 })).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(seed.world.name) })).toBeVisible();
    await page
      .getByRole("button", { name: /^Editar mundo / })
      .first()
      .click();
    const dialog = page.getByRole("dialog", { name: "Editar mundo" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("Registro almacenado v1");
    await expect(dialog.getByRole("button", { name: "Guardar cambios" })).toBeVisible();
    await expectSpanishText(page, "Edit world dialog · Spanish");
    await dialog.getByRole("button", { name: "Cerrar diálogo" }).click();
    await expect(dialog).toBeHidden();

    // Full reload restores Spanish from localStorage.
    await page.reload();
    await expect(page.locator("h1").first()).toHaveText("Mundos");
    await expect(page.locator(".app")).toHaveAttribute("lang", "es");
    expect((await readTheme(page)).rootLang).toBe("es");
    await expectSpanishText(page, "reloaded Studio · Spanish");

    // Switch back to English and verify the choice also survives a reload.
    await page.goto("/#/settings/appearance");
    await expect(page.locator("h1")).toHaveText("Apariencia");
    await page.getByTestId("language-en").click();
    await expect(page.locator("h1")).toHaveText("Appearance");
    await expect(page.locator(".app")).toHaveAttribute("lang", "en");
    expect((await readTheme(page)).rootLang).toBe("en");
    expect(
      ((await storedPreferences(page))?.appearance as { readonly language?: string } | undefined)
        ?.language,
    ).toBe("en");
    await page.reload();
    await expect(page.locator("h1")).toHaveText("Appearance");
    await expect(page.getByRole("navigation", { name: "Global" })).toBeVisible();
  });
});

test.describe("PF-004 palette presets", () => {
  test("restyles semantic tokens for every preset, persists across reloads and returns to Obsidian", async ({
    page,
  }) => {
    await page.goto("/#/settings/appearance");
    await expect(page.locator("h1")).toHaveText("Appearance");
    await expectPalette(page, "obsidian", true);
    const initial = await readTheme(page);
    expect(initial.background).toBe(PALETTE_EXPECTATIONS.obsidian.background);
    expect(initial.tokenBackground).toBe(PALETTE_EXPECTATIONS.obsidian.hex);
    expect(initial.color).toBe("rgb(244, 241, 255)");

    for (const palette of ["basalt", "umber", "tide"] as const) {
      await page.getByTestId(`palette-${palette}`).click();
      await expectPalette(page, palette, true);
      const stored = await storedPreferences(page);
      expect((stored?.appearance as { readonly palette?: string } | undefined)?.palette).toBe(
        palette,
      );

      await page.reload();
      await expect(page.locator("h1")).toHaveText("Appearance");
      await expectPalette(page, palette, true);
    }

    // The active palette also themes working views, not only Settings.
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expectPalette(page, "tide");
    await expect(page.locator(".global-nav")).toBeVisible();
    const navBackground = await page
      .locator(".global-nav")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    expect(navBackground).not.toBe(PALETTE_EXPECTATIONS.obsidian.background);

    // Restore the default palette and confirm the original tokens are intact.
    await page.goto("/#/settings/appearance");
    await page.getByTestId("palette-obsidian").click();
    await expectPalette(page, "obsidian", true);
    expect((await readTheme(page)).color).toBe("rgb(244, 241, 255)");
    await page.reload();
    await expectPalette(page, "obsidian", true);
    const restored = await readTheme(page);
    expect(restored.background).toBe(initial.background);
    expect(restored.color).toBe(initial.color);
    expect(restored.tokenSurface).toBe(initial.tokenSurface);
  });
});

test.describe("PF-004 desktop adaptation with Spanish and alternate palette", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("keeps Spanish chrome and the tide palette without horizontal overflow on every workspace", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const seed = await seedWorld(request, "PF004 desktop");
    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await selectWorkspaceWorld(page, seed.world.id);

    await openEnvironment(page, "Settings");
    await page.getByTestId("language-es").click();
    await page.getByTestId("palette-tide").click();
    await expectPalette(page, "tide", true);
    await expect(page.locator("h1")).toHaveText("Apariencia");

    for (const hash of [
      "/#/home",
      "/#/studio/worlds",
      "/#/studio/stories",
      "/#/observatory/relationships",
      "/#/archive/library",
      "/#/settings/appearance",
      "/#/settings/reference",
      "/#/overview",
      "/#/system",
    ]) {
      await page.goto(hash);
      await expect(page.locator("h1").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
    }

    await page.goto("/#/studio/worlds");
    await expect(page.getByRole("row", { name: new RegExp(seed.world.name) })).toBeVisible();
    await expectPalette(page, "tide");
    await expectSpanishText(page, "desktop Studio · Spanish/tide");
    await expectNoHorizontalOverflow(page);
  });
});

test.describe("PF-004 mobile adaptation with Spanish and alternate palette", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("navigates the Spanish workspace with the umber palette without horizontal overflow", async ({
    page,
    request,
  }) => {
    test.setTimeout(120_000);
    const seed = await seedWorld(request, "PF004 mobile");

    await page.goto("/#/settings/appearance");
    await expect(page.locator("h1")).toHaveText("Appearance");
    await expectNoHorizontalOverflow(page);
    await page.getByTestId("language-es").click();
    await page.getByTestId("palette-umber").click();
    await expect(page.locator("h1")).toHaveText("Apariencia");
    await expectPalette(page, "umber", true);
    await expectNoHorizontalOverflow(page);
    await expectSpanishText(page, "mobile Settings · Spanish/umber");

    await page.goto("/#/studio/worlds");
    await expect(page.getByTestId("studio-view")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    const worldSelect = page.getByLabel("Mundo del espacio de trabajo");
    await expect(worldSelect).toBeEnabled();
    await worldSelect.selectOption(seed.world.id);
    await expect(page.getByTestId("selected-world-id")).toHaveText(seed.world.id);
    await expect(page.getByRole("row", { name: new RegExp(seed.world.name) })).toBeVisible();
    await expectPalette(page, "umber");
    await expectSpanishText(page, "mobile Studio · Spanish/umber");
    await expectNoHorizontalOverflow(page);

    // Primary navigation stays reachable and translated on the compact viewport.
    await page.getByRole("link", { name: "Inicio", exact: true }).first().click();
    await expect(page).toHaveURL(/#\/home$/);
    await expectNoHorizontalOverflow(page);
    await expectSpanishText(page, "mobile Home · Spanish/umber");

    await page.getByRole("link", { name: "Observatorio", exact: true }).first().click();
    await expect(page).toHaveURL(/#\/observatory\//);
    await expect(page.locator("h1").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectSpanishText(page, "mobile Observatory · Spanish/umber");

    await page.getByRole("link", { name: "Archivo", exact: true }).first().click();
    await expect(page).toHaveURL(/#\/archive\//);
    await expect(page.locator("h1").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectSpanishText(page, "mobile Archive · Spanish/umber");

    await page.reload();
    await expect(page.locator(".app")).toHaveAttribute("lang", "es");
    await expectPalette(page, "umber");
    await expectNoHorizontalOverflow(page);
  });
});
