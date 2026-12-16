CREATE TABLE "aggregator_increment_submissions" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "aggregator_increment_submissions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"aggregator_id" integer NOT NULL,
	"payload_hash" varchar(64) NOT NULL CONSTRAINT "aggregator_increment_submissions_payload_hash_key" UNIQUE,
	"status" text NOT NULL,
	"aggregates_count" integer,
	"fn_status" integer,
	"fn_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aggregator_increment_submissions_status_check" CHECK ("status" IN ('IN_PROGRESS', 'SENT', 'MOCKED', 'FAILED', 'UNKNOWN'))
);
--> statement-breakpoint
ALTER TABLE "aggregator_increment_submissions" ADD CONSTRAINT "aggregator_increment_submissions_ass5xEIj0fFs_fkey" FOREIGN KEY ("aggregator_id") REFERENCES "aggregators"("id") ON DELETE RESTRICT;