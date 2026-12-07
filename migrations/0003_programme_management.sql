ALTER TABLE intake_settings ADD COLUMN capacity INTEGER NOT NULL DEFAULT 1000 CHECK (capacity > 0);

ALTER TABLE applications ADD COLUMN accepted_at TEXT;
ALTER TABLE applications ADD COLUMN consulting INTEGER NOT NULL DEFAULT 0 CHECK (consulting IN (0, 1));
ALTER TABLE applications ADD COLUMN assessment_priority INTEGER NOT NULL DEFAULT 0;
ALTER TABLE applications ADD COLUMN development_priority INTEGER NOT NULL DEFAULT 0;
ALTER TABLE applications ADD COLUMN latitude REAL CHECK (latitude BETWEEN -90 AND 90);
ALTER TABLE applications ADD COLUMN longitude REAL CHECK (longitude BETWEEN -180 AND 180);
ALTER TABLE applications ADD COLUMN share_exact INTEGER NOT NULL DEFAULT 0 CHECK (share_exact IN (0, 1));
ALTER TABLE applications ADD COLUMN publication_mode TEXT NOT NULL DEFAULT 'hidden'
  CHECK (publication_mode IN ('hidden', 'community', 'exact'));
ALTER TABLE applications ADD COLUMN public_latitude REAL CHECK (public_latitude BETWEEN -90 AND 90);
ALTER TABLE applications ADD COLUMN public_longitude REAL CHECK (public_longitude BETWEEN -180 AND 180);
ALTER TABLE applications ADD COLUMN public_id TEXT;
ALTER TABLE applications ADD COLUMN public_community TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN public_website TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN legacy_online INTEGER NOT NULL DEFAULT 0 CHECK (legacy_online IN (0, 1));
ALTER TABLE applications ADD COLUMN tracking_hash TEXT;
ALTER TABLE applications ADD COLUMN tracking_cipher TEXT;
ALTER TABLE applications ADD COLUMN tracking_revoked INTEGER NOT NULL DEFAULT 0 CHECK (tracking_revoked IN (0, 1));
CREATE UNIQUE INDEX applications_tracking ON applications (tracking_hash) WHERE tracking_hash IS NOT NULL;
CREATE UNIQUE INDEX applications_legacy_online ON applications (legacy_online) WHERE legacy_online = 1;

-- One site already published in the static directory. Deduplicate a matching completed record.
UPDATE applications SET legacy_online = 1 WHERE reference = (
  SELECT reference FROM applications
  WHERE status = 'Completed' AND lower(trim(business_name)) = 'slush up'
    AND lower(rtrim(website, '/')) IN ('https://slushuptt.com', 'http://slushuptt.com')
  ORDER BY created_at, reference LIMIT 1
);

UPDATE applications
SET accepted_at = COALESCE((
  SELECT created_at FROM status_history
  WHERE application_reference = applications.reference
    AND status IN ('Approved', 'In development', 'Awaiting acceptance', 'Completed')
    AND id > COALESCE((
      SELECT max(id) FROM status_history
      WHERE application_reference = applications.reference
        AND status NOT IN ('Approved', 'In development', 'Awaiting acceptance', 'Completed')
    ), 0)
  ORDER BY id LIMIT 1
), updated_at)
WHERE status IN ('Approved', 'In development', 'Awaiting acceptance', 'Completed');

CREATE VIEW programme_capacity AS
WITH counts AS (
  SELECT
    1 + count(*) FILTER (WHERE status = 'Completed' AND legacy_online = 0) AS completed,
    count(*) FILTER (WHERE status IN ('Approved', 'In development', 'Awaiting acceptance')) AS accepted,
    count(*) FILTER (WHERE status IN ('Submitted', 'Under review', 'Waitlisted')) AS awaiting
  FROM applications
), totals AS (
  SELECT *, completed + accepted + awaiting AS occupied FROM counts
)
SELECT capacity, occupied, capacity - occupied AS remaining, completed, accepted, awaiting,
  is_open = 1 AND occupied < capacity AS open,
  CASE WHEN is_open = 0 THEN 'suspended' WHEN occupied >= capacity THEN 'full' ELSE 'open' END AS availability,
  is_open, announcement
FROM intake_settings CROSS JOIN totals WHERE id = 1;

UPDATE intake_settings SET capacity = max(
  coalesce(submission_limit, 1000), (SELECT occupied FROM programme_capacity)
);

CREATE VIEW programme_queues AS
SELECT reference, 'assessment' AS queue,
  row_number() OVER (ORDER BY assessment_priority, created_at, reference) AS position
FROM applications WHERE status IN ('Submitted', 'Under review', 'Waitlisted')
UNION ALL
SELECT reference, 'development' AS queue,
  row_number() OVER (ORDER BY development_priority, coalesce(accepted_at, updated_at), reference) AS position
FROM applications WHERE status IN ('Approved', 'In development', 'Awaiting acceptance');

CREATE TRIGGER programme_capacity_insert BEFORE INSERT ON applications
WHEN NEW.status NOT IN ('Rejected', 'Withdrawn')
  AND (SELECT remaining FROM programme_capacity) <= 0
BEGIN
  SELECT RAISE(ABORT, 'Programme capacity has been reached');
END;

CREATE TRIGGER programme_capacity_restore BEFORE UPDATE OF status ON applications
WHEN OLD.status IN ('Rejected', 'Withdrawn') AND NEW.status NOT IN ('Rejected', 'Withdrawn')
  AND (SELECT remaining FROM programme_capacity) <= 0
BEGIN
  SELECT RAISE(ABORT, 'Programme capacity has been reached');
END;

CREATE TRIGGER programme_capacity_configure BEFORE UPDATE OF capacity ON intake_settings
WHEN NEW.capacity < (SELECT occupied FROM programme_capacity)
BEGIN
  SELECT RAISE(ABORT, 'Capacity cannot be lower than occupied places');
END;

CREATE TRIGGER completed_place_permanent BEFORE UPDATE OF status ON applications
WHEN OLD.status = 'Completed' AND NEW.status <> OLD.status
BEGIN
  SELECT RAISE(ABORT, 'Completed programme places are permanent');
END;

CREATE TRIGGER completed_place_retained BEFORE DELETE ON applications
WHEN OLD.status = 'Completed'
BEGIN
  SELECT RAISE(ABORT, 'Completed programme places are permanent');
END;

CREATE TRIGGER application_accepted AFTER UPDATE OF status ON applications
WHEN NEW.status IN ('Approved', 'In development', 'Awaiting acceptance', 'Completed')
  AND OLD.status NOT IN ('Approved', 'In development', 'Awaiting acceptance', 'Completed')
BEGIN
  UPDATE applications SET accepted_at = NEW.updated_at WHERE reference = NEW.reference;
END;

CREATE TRIGGER application_consultation AFTER UPDATE OF consulting ON applications
WHEN NEW.consulting = 1 AND OLD.consulting = 0 AND NEW.status = 'Approved'
BEGIN
  INSERT INTO status_history (application_reference, status, created_at)
    VALUES (NEW.reference, 'In consultation', NEW.updated_at);
END;

CREATE TRIGGER application_publication BEFORE UPDATE OF publication_mode, public_latitude,
  public_longitude, public_website, share_exact, latitude, longitude ON applications
WHEN NEW.publication_mode <> 'hidden' AND (
  NEW.status <> 'Completed' OR NEW.public_id IS NULL OR NEW.public_community = '' OR NEW.public_website = '' OR
  (NEW.publication_mode = 'exact' AND (NEW.share_exact <> 1 OR NEW.latitude IS NULL OR NEW.longitude IS NULL)) OR
  (NEW.publication_mode = 'community' AND (NEW.public_latitude IS NULL OR NEW.public_longitude IS NULL))
)
BEGIN
  SELECT RAISE(ABORT, 'Publication requires deployment, an approved location and a website');
END;

CREATE TABLE programme_audit (
  id INTEGER PRIMARY KEY,
  reference TEXT,
  event TEXT NOT NULL,
  previous TEXT NOT NULL,
  current TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE TRIGGER audit_programme_settings AFTER UPDATE OF capacity, is_open ON intake_settings
WHEN OLD.capacity <> NEW.capacity OR OLD.is_open <> NEW.is_open
BEGIN
  INSERT INTO programme_audit (event, previous, current)
    VALUES ('intake', json_object('capacity', OLD.capacity, 'enabled', OLD.is_open),
      json_object('capacity', NEW.capacity, 'enabled', NEW.is_open));
END;

CREATE TRIGGER audit_application_status AFTER UPDATE OF status, consulting ON applications
WHEN OLD.status <> NEW.status OR OLD.consulting <> NEW.consulting
BEGIN
  INSERT INTO programme_audit (reference, event, previous, current)
    VALUES (NEW.reference, 'status',
      CASE WHEN OLD.status = 'Approved' AND OLD.consulting = 1 THEN 'In consultation' ELSE OLD.status END,
      CASE WHEN NEW.status = 'Approved' AND NEW.consulting = 1 THEN 'In consultation' ELSE NEW.status END);
END;

CREATE TRIGGER audit_application_queue AFTER UPDATE OF assessment_priority, development_priority ON applications
WHEN OLD.assessment_priority <> NEW.assessment_priority OR OLD.development_priority <> NEW.development_priority
BEGIN
  INSERT INTO programme_audit (reference, event, previous, current)
    VALUES (NEW.reference, 'queue',
      json_object('assessment', OLD.assessment_priority, 'development', OLD.development_priority),
      json_object('assessment', NEW.assessment_priority, 'development', NEW.development_priority));
END;

CREATE TABLE application_mail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reference TEXT NOT NULL REFERENCES applications(reference) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('confirmation', 'recovery')),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  due_at INTEGER NOT NULL DEFAULT (unixepoch()),
  attempts INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'pending' CHECK (state IN ('pending', 'sent', 'failed', 'cancelled'))
) STRICT;

CREATE INDEX application_mail_due ON application_mail (state, due_at, id);
CREATE INDEX application_mail_reference ON application_mail (reference, kind, created_at);

CREATE TRIGGER application_confirmation AFTER INSERT ON applications
WHEN NEW.tracking_hash IS NOT NULL
BEGIN
  INSERT INTO application_mail (reference, kind) VALUES (NEW.reference, 'confirmation');
END;

ALTER TABLE applications ADD COLUMN tracking_revision INTEGER NOT NULL DEFAULT 0;

CREATE TRIGGER application_tracking_reset AFTER UPDATE OF tracking_hash, tracking_revoked ON applications
WHEN OLD.tracking_revision = NEW.tracking_revision AND (
  (OLD.tracking_hash IS NOT NULL AND NEW.tracking_hash IS NULL)
  OR (OLD.tracking_revoked = 0 AND NEW.tracking_revoked = 1)
)
BEGIN
  UPDATE application_mail SET state = 'cancelled' WHERE reference = NEW.reference AND state = 'pending';
END;

CREATE TRIGGER application_tracking_reissue AFTER UPDATE OF tracking_revision ON applications
WHEN OLD.tracking_revision <> NEW.tracking_revision AND NEW.tracking_revoked = 0
BEGIN
  UPDATE application_mail SET state = 'cancelled' WHERE reference = NEW.reference AND state = 'pending';
  INSERT INTO application_mail (reference, kind) VALUES (NEW.reference, 'confirmation');
END;
