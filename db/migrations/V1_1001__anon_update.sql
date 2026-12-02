do $$ begin
  if not '${skipAnonymize}' then
    if exists (select 1 from pg_extension
               where extname = 'anon' and split_part(extversion, '.', 1)::int < 2) then
      drop extension anon;
      create extension anon cascade;
      perform anon.init();
    end if;
  end if;

  do $permission_grants$ begin
      if not '${skipPermissionGrants}' then
          grant pg_read_all_data to anon_dumper;
          alter role anon_dumper set anon.transparent_dynamic_masking = true;
          security label for anon on role anon_dumper is 'MASKED';
      end if;
  end $permission_grants$;

end $$;
