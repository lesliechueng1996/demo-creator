CREATE TABLE "storage_cleanup" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"object_key" text NOT NULL CONSTRAINT "storage_cleanup_objectKey_uidx" UNIQUE,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "storage_cleanup_userId_idx" ON "storage_cleanup" ("user_id");