-- M2. Neuer Inserat-Status für die Vorabprüfung.
-- Eigene Datei: ADD VALUE darf im selben Transaktionsblock nicht benutzt werden.
-- Bereits gemergte Migrationen bleiben unverändert.

alter type public.listing_status add value if not exists 'pending_review';
