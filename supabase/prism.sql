-- Apply once after updating the app. Keep previous counts and unpublished values.
insert into public.iris_seat_counts(committee)
values ('UNSC'),('UNW'),('Lok Sabha'),('AIPPM'),('MARVEL')
on conflict (committee) do nothing;
