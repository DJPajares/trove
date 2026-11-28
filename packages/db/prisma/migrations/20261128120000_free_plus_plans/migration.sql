-- Paid becomes Plus (PRD 42). Credit periods are found by plan key, so renaming
-- both keeps each account's monthly anchor and current-period balance.
UPDATE "trove"."user_entitlements" SET "plan_key" = 'plus' WHERE "plan_key" = 'paid';
UPDATE "trove"."ai_credit_periods" SET "plan_key" = 'plus' WHERE "plan_key" = 'paid';

-- Each run snapshots its grounded-place limit, like its day limit. Earlier
-- reservations were made under the single structural limit of 24.
ALTER TABLE "trove"."ai_credit_actions"
  ADD COLUMN "max_real_place_items" INTEGER NOT NULL DEFAULT 24,
  ADD CONSTRAINT "ai_credit_action_real_place_limit"
    CHECK ("max_real_place_items" > 0 AND "max_real_place_items" <= 24);
ALTER TABLE "trove"."ai_generation_runs" ADD COLUMN "max_real_place_items" INTEGER;
