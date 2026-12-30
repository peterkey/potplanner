ALTER TABLE "bills" ADD COLUMN "due_day" integer;--> statement-breakpoint
ALTER TABLE "debts" ADD COLUMN "due_day" integer;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "kind" varchar(20);--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "bill_id" integer;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "previous_due_date" timestamp;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "new_due_date" timestamp;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "principal_pence" integer;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD COLUMN "reverses_id" integer;--> statement-breakpoint
ALTER TABLE "transfer_history" ADD CONSTRAINT "transfer_history_reverses_id_unique" UNIQUE("reverses_id");