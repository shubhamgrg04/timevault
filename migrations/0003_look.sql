-- The envelope color and seal shape a person picked, e.g. "pink.star".
-- Null for capsules sealed before this existed; they get a stable look from their id.
ALTER TABLE submissions ADD COLUMN look TEXT;
