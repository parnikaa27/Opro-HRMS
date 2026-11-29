-- Arjun's approved punch fix for 5 November: the 08:55 punch it added, and his evening punch at the Hulhumalé site.
-- Both are fixed, because the dev seeder leaves a day alone once it has any punch.
insert into punch (employee_id, punched_at, source, correction_request_id) values
    ('OPR-0018', '2026-11-05T08:55:00+05:00', 'manual', 'AC-298');
insert into punch (employee_id, punched_at, source, work_mode, office, distance_metres) values
    ('OPR-0018', '2026-11-05T17:10:00+05:00', 'app', 'office', 'Hulhumalé site', 30);
