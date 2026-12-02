-- 011: When income arrives, so the Calendar can show it.
-- pay_day: day of month for monthly sources; pay_date: date for one-time /
-- yearly ones. (EMIs already have due_day and start_month.)
-- Already included in setup_full.sql. Safe to run more than once.

ALTER TABLE public.income_sources ADD COLUMN IF NOT EXISTS pay_day INTEGER;
ALTER TABLE public.income_sources ADD COLUMN IF NOT EXISTS pay_date TEXT;

NOTIFY pgrst, 'reload schema';
