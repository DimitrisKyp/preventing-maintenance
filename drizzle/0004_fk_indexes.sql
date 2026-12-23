CREATE INDEX "audit_user_idx" ON "audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "services_created_by_idx" ON "services" USING btree ("created_by");