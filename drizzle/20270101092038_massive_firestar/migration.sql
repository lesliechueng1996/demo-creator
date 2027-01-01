CREATE TABLE "job" (
	"id" text PRIMARY KEY,
	"deck_id" text NOT NULL,
	"type" text NOT NULL,
	"status" text NOT NULL,
	"progress_current" integer DEFAULT 0 NOT NULL,
	"progress_total" integer DEFAULT 0 NOT NULL,
	"error" text,
	"payload" jsonb DEFAULT '{}' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"started_at" timestamp,
	"finished_at" timestamp
);
--> statement-breakpoint
CREATE INDEX "job_deckId_createdAt_idx" ON "job" ("deck_id","created_at");--> statement-breakpoint
CREATE INDEX "job_status_createdAt_idx" ON "job" ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "job_deck_mutating_inflight_uidx" ON "job" ("deck_id") WHERE "status" in ('queued', 'running') and "type" in ('outline', 'generate_deck', 'generate_slide', 'inpaint');