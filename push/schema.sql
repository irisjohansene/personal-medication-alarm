CREATE TABLE IF NOT EXISTS alerts (
  device TEXT NOT NULL,
  id TEXT NOT NULL,
  due INTEGER NOT NULL,
  subscription TEXT NOT NULL,
  kind TEXT NOT NULL,
  PRIMARY KEY (device, id)
);
CREATE INDEX IF NOT EXISTS alerts_due ON alerts(due);
