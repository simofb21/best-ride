CREATE TABLE "bryton_rides" (
  "userId" INTEGER NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "sourceId" VARCHAR(64) NOT NULL,
  "activityDate" TIMESTAMP(3) NOT NULL,
  "session" JSONB NOT NULL,
  PRIMARY KEY ("userId", "sourceId")
);
