CREATE TABLE referral_sources (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 100 AND name = trim(name)),
  code TEXT COLLATE NOCASE UNIQUE CHECK (
    length(code) BETWEEN 2 AND 32
    AND instr(code, char(0)) = 0
    AND code NOT GLOB '*[^A-Z0-9_-]*'
    AND code = upper(code) COLLATE BINARY
  ),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
  sort_order INTEGER NOT NULL DEFAULT 100 CHECK (sort_order BETWEEN 0 AND 1000000),
  allows_details INTEGER NOT NULL DEFAULT 0 CHECK (allows_details IN (0, 1))
) STRICT;

INSERT INTO referral_sources (id, name, code, sort_order, allows_details) VALUES
  (1, 'Facebook', NULL, 10, 0),
  (2, 'Instagram', NULL, 20, 0),
  (3, 'LinkedIn', NULL, 30, 0),
  (4, 'WhatsApp', NULL, 40, 0),
  (5, 'Google / Search engine', NULL, 50, 0),
  (6, 'Shane Mahabirsingh', 'MAHABIRSINGH', 60, 0),
  (7, 'Other', NULL, 70, 1);

ALTER TABLE applications ADD COLUMN referral_source_id INTEGER
  REFERENCES referral_sources(id) ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE applications ADD COLUMN referral_other TEXT NOT NULL DEFAULT ''
  CHECK (length(referral_other) <= 200 AND (referral_other = '' OR referral_source_id IS NOT NULL));

-- Preserve all original text and attribute only exact, recognizable historical answers.
UPDATE applications
SET referral_source_id = (
  SELECT id FROM referral_sources
  WHERE name = trim(applications.referral, char(9,10,11,12,13,32)) COLLATE NOCASE
)
WHERE referral <> '';

CREATE INDEX applications_referral_source ON applications (referral_source_id);

CREATE TRIGGER application_referral_details_insert
BEFORE INSERT ON applications
WHEN NEW.referral_other <> '' AND NOT EXISTS (
  SELECT 1 FROM referral_sources WHERE id = NEW.referral_source_id AND allows_details = 1
)
BEGIN
  SELECT RAISE(ABORT, 'Referral source does not accept details');
END;
