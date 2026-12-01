-- M4: neue Statuswerte. Eigene Migration, weil PostgreSQL einen frisch
-- ergänzten Enum-Wert erst nach dem Commit in derselben Sitzung benutzt.
-- Die alten Werte pending, accepted, declined und withdrawn bleiben gültig.

alter type public.purchase_request_status add value if not exists 'open';
alter type public.purchase_request_status add value if not exists 'replied';
alter type public.purchase_request_status add value if not exists 'closed';
