import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MigrationError, SQLITE_MIGRATIONS, runSqliteMigrations } from "../../src/index.js";

describe("SQLite migrations", () => {
  it("initializes a clean database and records checksums idempotently", () => {
    const sqlite = new Database(":memory:");
    try {
      const firstRun = runSqliteMigrations(sqlite);
      expect(firstRun).toHaveLength(SQLITE_MIGRATIONS.length);
      expect(firstRun[0]?.version).toBe(1);
      expect(firstRun[0]?.name).toBe("0001_initial_domain_schema");

      const secondRun = runSqliteMigrations(sqlite);
      expect(secondRun).toEqual(firstRun);

      const tables = sqlite
        .prepare<[], { name: string }>(
          "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name ASC",
        )
        .all()
        .map((row) => row.name);
      expect(tables).toEqual(
        expect.arrayContaining([
          "schema_migrations",
          "universes",
          "worlds",
          "characters",
          "locations",
          "relationships",
          "stories",
          "sessions",
          "events",
          "ai_providers",
          "narrative_continuities",
          "memory_inheritances",
          "continuity_migration_review",
        ]),
      );

      const triggers = sqlite
        .prepare<[], { name: string }>(
          "SELECT name FROM sqlite_master WHERE type = 'trigger' ORDER BY name ASC",
        )
        .all()
        .map((row) => row.name);
      expect(triggers).toEqual([
        "trg_canon_proposals_scope_insert",
        "trg_canon_proposals_scope_update",
        "trg_conversations_continuity_validate_insert",
        "trg_conversations_continuity_validate_update",
        "trg_events_prevent_delete",
        "trg_events_prevent_update",
        "trg_memory_inheritances_immutable_delete",
        "trg_memory_inheritances_immutable_update",
        "trg_memory_inheritances_same_world_insert",
        "trg_narrative_continuities_parent_same_world_insert",
        "trg_narrative_continuities_parent_same_world_update",
        "trg_narrative_memories_continuity_insert",
        "trg_narrative_memories_continuity_update",
      ]);
    } finally {
      sqlite.close();
    }
  });

  it("migrates pre-continuity data to a main continuity without losing information", () => {
    const sqlite = new Database(":memory:");
    try {
      // Apply only the pre-2.2 schema (versions 1-6), then seed legacy data.
      const legacyMigrations = SQLITE_MIGRATIONS.slice(0, 6);
      runSqliteMigrations(sqlite, legacyMigrations);

      const now = "2026-01-02T03:04:05.000Z";
      sqlite
        .prepare(
          "INSERT INTO universes (id, name, description, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?)",
        )
        .run("u1", "Cosmos", "Cosmos description", "{}", now, now, 1);
      sqlite
        .prepare(
          "INSERT INTO worlds (id, universe_id, name, description, canon_version, world_configuration_json, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("w1", "u1", "Legacy World", "Legacy lore", 2, "{}", "{}", now, now, 1);
      sqlite
        .prepare(
          "INSERT INTO characters (id, world_id, name, description, personality_json, attributes_json, current_state_json, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("c1", "w1", "Legacy Hero", "Hero bio", "{}", "{}", "{}", "{}", now, now, 1);
      sqlite
        .prepare(
          "INSERT INTO conversations (id, world_id, character_id, title, scene, status, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "conv-alt",
          "w1",
          "c1",
          "Alternate timeline draft",
          "A fork experiment scene",
          "active",
          JSON.stringify({ timeline: "alternate" }),
          now,
          now,
          1,
        );
      sqlite
        .prepare(
          "INSERT INTO messages (id, conversation_id, sequence, role, author_name, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("m1", "conv-alt", 1, "user", "User", "First legacy message", "{}", now);
      sqlite
        .prepare(
          "INSERT INTO messages (id, conversation_id, sequence, role, author_name, content, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("m2", "conv-alt", 2, "assistant", "Legacy Hero", "Second legacy message", "{}", now);
      sqlite
        .prepare(
          "INSERT INTO narrative_memories (id, conversation_id, world_id, character_id, kind, content, keywords_json, covered_from_sequence, covered_to_sequence, message_count, created_at, updated_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "mem1",
          "conv-alt",
          "w1",
          "c1",
          "conversation_summary",
          "Legacy summary",
          '["legacy"]',
          1,
          2,
          2,
          now,
          now,
          1,
        );
      sqlite
        .prepare(
          "INSERT INTO canon_proposals (id, conversation_id, world_id, message_id, summary, changes_json, status, created_at, resolved_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "prop1",
          "conv-alt",
          "w1",
          "m2",
          "Legacy canon proposal",
          JSON.stringify([{ kind: "update_world_description", description: "Legacy canon" }]),
          "pending",
          now,
          null,
          1,
        );
      sqlite
        .prepare(
          "INSERT INTO relationships (id, world_id, source_entity_type, source_entity_id, target_entity_type, target_entity_id, relationship_type, directed, canonical_key, attributes_json, metadata_json, created_at, modified_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "rel1",
          "w1",
          "character",
          "c1",
          "character",
          "c1",
          "ally",
          0,
          "character:c1|ally|character:c1",
          "{}",
          "{}",
          now,
          now,
        );
      // A second world plus more conversations verify that deterministic main
      // continuity ids and review ids remain unique across multiple rows.
      sqlite
        .prepare(
          "INSERT INTO worlds (id, universe_id, name, description, canon_version, world_configuration_json, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("w2", "u1", "Second Legacy World", "More lore", 1, "{}", "{}", now, now, 1);
      sqlite
        .prepare(
          "INSERT INTO characters (id, world_id, name, description, personality_json, attributes_json, current_state_json, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run("c2", "w2", "Second Hero", "Second bio", "{}", "{}", "{}", "{}", now, now, 1);
      sqlite
        .prepare(
          "INSERT INTO conversations (id, world_id, character_id, title, scene, status, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "conv-alt2",
          "w1",
          "c1",
          "Fork memory notes",
          "Another scene",
          "active",
          "{}",
          now,
          now,
          1,
        );
      sqlite
        .prepare(
          "INSERT INTO conversations (id, world_id, character_id, title, scene, status, metadata_json, created_at, modified_at, version) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        )
        .run(
          "conv-other",
          "w2",
          "c2",
          "Harbor notes",
          "Calm harbor scene",
          "active",
          "{}",
          now,
          now,
          1,
        );

      // Run the 2.2 migration (version 7) against the populated legacy database.
      const applied = runSqliteMigrations(sqlite);
      expect(applied.map((migration) => migration.version)).toContain(7);

      const main = sqlite
        .prepare<[string], { id: string; type: string; status: string; world_id: string }>(
          "SELECT id, type, status, world_id FROM narrative_continuities WHERE world_id = ?",
        )
        .get("w1");
      expect(main).toBeDefined();
      expect(main?.type).toBe("main");
      expect(main?.status).toBe("active");

      // Every pre-existing conversation is assigned to the main continuity even
      // when indicators suggest an alternate branch; those indicators are only
      // recorded for human review, never used to reclassify data.
      const conversation = sqlite
        .prepare<[string], { continuity_id: string; title: string }>(
          "SELECT continuity_id, title FROM conversations WHERE id = ?",
        )
        .get("conv-alt");
      expect(conversation?.continuity_id).toBe(main?.id);
      expect(conversation?.title).toBe("Alternate timeline draft");

      const mainContinuities = sqlite
        .prepare<[], { id: string; world_id: string }>(
          "SELECT id, world_id FROM narrative_continuities WHERE type = 'main' ORDER BY world_id ASC",
        )
        .all();
      expect(mainContinuities.map((row) => row.world_id)).toEqual(["w1", "w2"]);
      expect(new Set(mainContinuities.map((row) => row.id)).size).toBe(2);
      expect(mainContinuities.every((row) => row.id !== main?.id || row.world_id === "w1")).toBe(
        true,
      );
      const otherMain = mainContinuities.find((row) => row.world_id === "w2");
      const otherConversation = sqlite
        .prepare<[string], { continuity_id: string }>(
          "SELECT continuity_id FROM conversations WHERE id = ?",
        )
        .get("conv-other");
      expect(otherConversation?.continuity_id).toBe(otherMain?.id);

      const review = sqlite
        .prepare<
          [],
          {
            id: string;
            world_id: string;
            conversation_id: string;
            indicator: string;
            resolved: number;
          }
        >(
          "SELECT id, world_id, conversation_id, indicator, resolved FROM continuity_migration_review ORDER BY conversation_id ASC",
        )
        .all();
      expect(review.map((row) => row.conversation_id)).toEqual(["conv-alt", "conv-alt2"]);
      expect(new Set(review.map((row) => row.id)).size).toBe(2);
      expect(review.every((row) => row.world_id === "w1" && row.resolved === 0)).toBe(true);

      const memory = sqlite
        .prepare<
          [string],
          {
            continuity_id: string;
            scope: string;
            shared: number;
            shared_at: string | null;
            experienced_by_character_id: string;
            remembered_by_character_id: string;
            metadata_json: string;
            content: string;
          }
        >(
          "SELECT continuity_id, scope, shared, shared_at, experienced_by_character_id, remembered_by_character_id, metadata_json, content FROM narrative_memories WHERE id = ?",
        )
        .get("mem1");
      expect(memory).toMatchObject({
        continuity_id: main?.id,
        scope: "individual",
        shared: 0,
        shared_at: null,
        experienced_by_character_id: "c1",
        remembered_by_character_id: "c1",
        metadata_json: "{}",
        content: "Legacy summary",
      });

      const proposal = sqlite
        .prepare<
          [string],
          {
            origin_continuity_id: string;
            scope_type: string;
            continuity_id: string | null;
            status: string;
            summary: string;
          }
        >(
          "SELECT origin_continuity_id, scope_type, continuity_id, status, summary FROM canon_proposals WHERE id = ?",
        )
        .get("prop1");
      expect(proposal).toMatchObject({
        origin_continuity_id: main?.id,
        scope_type: "world",
        continuity_id: null,
        status: "pending",
        summary: "Legacy canon proposal",
      });

      // Messages, sequences and relationships are untouched by the migration.
      const messages = sqlite
        .prepare<[string], { id: string; sequence: number; content: string }>(
          "SELECT id, sequence, content FROM messages WHERE conversation_id = ? ORDER BY sequence ASC",
        )
        .all("conv-alt");
      expect(messages).toEqual([
        { id: "m1", sequence: 1, content: "First legacy message" },
        { id: "m2", sequence: 2, content: "Second legacy message" },
      ]);
      const relationship = sqlite
        .prepare<[string], { id: string; relationship_type: string }>(
          "SELECT id, relationship_type FROM relationships WHERE id = ?",
        )
        .get("rel1");
      expect(relationship).toEqual({ id: "rel1", relationship_type: "ally" });

      // Re-running migrations is a no-op and no conversation is left without
      // a continuity.
      const rerun = runSqliteMigrations(sqlite);
      expect(rerun).toEqual(applied);
      const orphans = sqlite
        .prepare<[], { count: number }>(
          "SELECT count(*) AS count FROM conversations WHERE continuity_id IS NULL",
        )
        .get();
      expect(orphans?.count).toBe(0);

      // The 2.2 schema still accepts a second distinct memory per conversation
      // (the legacy one-summary-per-conversation uniqueness rule was removed).
      expect(() =>
        sqlite
          .prepare(
            "INSERT INTO narrative_memories (id, conversation_id, world_id, character_id, kind, content, keywords_json, covered_from_sequence, covered_to_sequence, message_count, created_at, updated_at, version, continuity_id, scope, shared, shared_at, sharing_justification, experienced_by_character_id, remembered_by_character_id, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          )
          .run(
            "mem2",
            "conv-alt",
            "w1",
            "c1",
            "conversation_summary",
            "Second memory in the same conversation",
            "[]",
            1,
            2,
            2,
            now,
            now,
            1,
            main?.id,
            "collective",
            1,
            now,
            "shared lore",
            "c1",
            "c1",
            "{}",
          ),
      ).not.toThrow();
    } finally {
      sqlite.close();
    }
  });

  it("rejects modified migration SQL via checksum verification", () => {
    const sqlite = new Database(":memory:");
    try {
      runSqliteMigrations(sqlite);
      const tampered = SQLITE_MIGRATIONS.map((migration) => ({
        ...migration,
        sql: `${migration.sql}\n-- tampered`,
      }));
      expect(() => runSqliteMigrations(sqlite, tampered)).toThrow(MigrationError);
    } finally {
      sqlite.close();
    }
  });
});
