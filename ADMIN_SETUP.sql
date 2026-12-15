-- Run only after registering the institute administrator account.
update public.profiles set role='admin' where email='akorskyprince@gmail.com';
select full_name,email,role from public.profiles where email='akorskyprince@gmail.com';
