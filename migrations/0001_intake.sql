CREATE TABLE intake_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  is_open INTEGER NOT NULL DEFAULT 0 CHECK (is_open IN (0, 1)),
  announcement TEXT NOT NULL DEFAULT '' CHECK (length(announcement) <= 300),
  submission_limit INTEGER CHECK (submission_limit > 0),
  received INTEGER NOT NULL DEFAULT 0 CHECK (received >= 0)
) STRICT;

INSERT INTO intake_settings (id) VALUES (1);

CREATE TABLE applications (
  reference TEXT PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  business_key TEXT NOT NULL UNIQUE,
  applicant_name TEXT NOT NULL,
  business_name TEXT NOT NULL,
  email TEXT NOT NULL,
  telephone TEXT NOT NULL,
  location TEXT NOT NULL,
  industry TEXT NOT NULL,
  description TEXT NOT NULL,
  website TEXT NOT NULL,
  social TEXT NOT NULL,
  requirements TEXT NOT NULL,
  referral TEXT NOT NULL,
  academic_interest INTEGER NOT NULL CHECK (academic_interest IN (0, 1)),
  acknowledgement_version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status IN (
    'Submitted', 'Under review', 'Approved', 'Rejected', 'Waitlisted',
    'In development', 'Awaiting acceptance', 'Completed', 'Withdrawn'
  )),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX applications_created ON applications (created_at DESC, reference);
CREATE INDEX applications_status_created ON applications (status, created_at DESC, reference);

CREATE TABLE status_history (
  id INTEGER PRIMARY KEY,
  application_reference TEXT NOT NULL REFERENCES applications(reference) ON DELETE CASCADE,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
) STRICT;

CREATE INDEX status_history_reference ON status_history (application_reference, id);

CREATE TABLE administrative_notes (
  id INTEGER PRIMARY KEY,
  application_reference TEXT NOT NULL REFERENCES applications(reference) ON DELETE CASCADE,
  note TEXT NOT NULL CHECK (length(note) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
) STRICT;

CREATE INDEX administrative_notes_reference ON administrative_notes (application_reference, id);

CREATE TRIGGER application_received
AFTER INSERT ON applications
BEGIN
  UPDATE intake_settings SET received = received + 1 WHERE id = 1;
  INSERT INTO status_history (application_reference, status, created_at)
    VALUES (NEW.reference, NEW.status, NEW.created_at);
END;

CREATE TRIGGER application_status_changed
AFTER UPDATE OF status ON applications
WHEN OLD.status <> NEW.status
BEGIN
  INSERT INTO status_history (application_reference, status, created_at)
    VALUES (NEW.reference, NEW.status, NEW.updated_at);
END;
