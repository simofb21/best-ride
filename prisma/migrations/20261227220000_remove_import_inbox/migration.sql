-- Preserve any unreviewed rides on installations that used the old inbox.
DO $$
BEGIN
  IF to_regclass('public.bryton_rides') IS NOT NULL THEN
    LOCK TABLE "bryton_rides" IN ACCESS EXCLUSIVE MODE;
    IF NOT EXISTS (SELECT 1 FROM "bryton_rides") THEN
      DROP TABLE "bryton_rides";
    END IF;
  END IF;
END $$;
