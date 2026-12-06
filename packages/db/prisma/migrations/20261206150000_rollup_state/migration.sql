-- When reports were last rebuilt (one row, id 'stats').
CREATE TABLE "rollup_state" (
    "id" TEXT NOT NULL,
    "rebuiltAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "rollup_state_pkey" PRIMARY KEY ("id")
);
