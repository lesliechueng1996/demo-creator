CREATE TABLE "asset" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"deck_id" text,
	"slide_version_id" text,
	"object_key" text NOT NULL UNIQUE,
	"mime_type" text NOT NULL,
	"width" integer,
	"height" integer,
	"byte_size" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "command" (
	"id" text PRIMARY KEY,
	"deck_id" text NOT NULL,
	"seq" integer NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"inverse_payload" jsonb NOT NULL,
	"affected_version_ids" jsonb DEFAULT '[]' NOT NULL,
	"undone_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "command_deckId_seq_uidx" UNIQUE("deck_id","seq")
);
--> statement-breakpoint
CREATE TABLE "deck" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"folder_id" text,
	"title" text NOT NULL,
	"template_id" text,
	"canvas_width" integer DEFAULT 1920 NOT NULL,
	"canvas_height" integer DEFAULT 1080 NOT NULL,
	"system_prompt" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'drafting' NOT NULL,
	"brief" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "folder" (
	"id" text PRIMARY KEY,
	"user_id" text NOT NULL,
	"parent_id" text,
	"name" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "slide" (
	"id" text PRIMARY KEY,
	"deck_id" text NOT NULL,
	"order" integer NOT NULL,
	"locked" boolean DEFAULT false NOT NULL,
	"hidden" boolean DEFAULT false NOT NULL,
	"outline" jsonb NOT NULL,
	"current_version_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "slide_version" (
	"id" text PRIMARY KEY,
	"slide_id" text NOT NULL,
	"version" integer NOT NULL,
	"content_key" text,
	"composed_key" text,
	"thumbnail_key" text,
	"prompt" text,
	"source" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "slide_version_slideId_version_uidx" UNIQUE("slide_id","version")
);
--> statement-breakpoint
CREATE INDEX "asset_userId_idx" ON "asset" ("user_id");--> statement-breakpoint
CREATE INDEX "asset_deckId_idx" ON "asset" ("deck_id");--> statement-breakpoint
CREATE INDEX "asset_slideVersionId_idx" ON "asset" ("slide_version_id");--> statement-breakpoint
CREATE INDEX "command_deckId_seq_idx" ON "command" ("deck_id","seq");--> statement-breakpoint
CREATE INDEX "deck_userId_updatedAt_idx" ON "deck" ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "deck_folderId_idx" ON "deck" ("folder_id");--> statement-breakpoint
CREATE INDEX "folder_userId_idx" ON "folder" ("user_id");--> statement-breakpoint
CREATE INDEX "folder_userId_parentId_idx" ON "folder" ("user_id","parent_id");--> statement-breakpoint
CREATE INDEX "slide_deckId_order_idx" ON "slide" ("deck_id","order");