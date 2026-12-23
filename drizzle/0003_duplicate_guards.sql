ALTER TABLE "equipment" ADD COLUMN "serial_key" text;--> statement-breakpoint
ALTER TABLE "services" ADD COLUMN "dedupe_key" text;--> statement-breakpoint
CREATE UNIQUE INDEX "equipment_serial_key_unique" ON "equipment" USING btree ("serial_key");--> statement-breakpoint
CREATE UNIQUE INDEX "services_dedupe_key_unique" ON "services" USING btree ("dedupe_key");