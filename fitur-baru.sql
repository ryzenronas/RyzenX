-- Jalankan sekali di Supabase > SQL Editor, SETELAH SQL utama
create or replace function public.adalah_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create table if not exists public.testimonials (
  id bigint generated always as identity primary key,
  jenis text not null,
  harga bigint not null check (harga >= 0),
  tanggal date not null,
  foto text not null
);
alter table public.testimonials enable row level security;
create policy testi_baca on public.testimonials for select to authenticated using (true);
create policy testi_admin on public.testimonials for all to authenticated using (adalah_admin()) with check (adalah_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('testimoni', 'testimoni', true, 5242880, array['image/jpeg','image/png']),
 ('qr', 'qr', true, 20971520, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime'])
on conflict (id) do nothing;
create policy up_testimoni on storage.objects for insert to authenticated with check (bucket_id = 'testimoni' and adalah_admin());
create policy up_qr on storage.objects for insert to authenticated
  with check (bucket_id = 'qr' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function public.nomor_antrian() returns table (id text, nomor bigint)
language sql stable security definer set search_path = public as
$$ select o.id::text, row_number() over (order by o.created_at, o.id) from orders o where o.status <> 'batal' $$;

create or replace function public.hapus_pesanan(p_id text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not adalah_admin() then raise exception 'Khusus admin'; end if;
  if not exists (select 1 from orders where id::text = p_id and status = 'batal') then
    raise exception 'Hanya pesanan batal yang bisa dihapus';
  end if;
  delete from order_items where order_id::text = p_id;
  delete from orders where id::text = p_id;
end $$;
revoke execute on function public.nomor_antrian(), public.hapus_pesanan(text) from public, anon;
grant execute on function public.nomor_antrian(), public.hapus_pesanan(text) to authenticated;

-- Pesanan lunas dikunci: tidak bisa diubah statusnya atau dihapus
create or replace function public.kunci_lunas() returns trigger language plpgsql as $$
begin
  if old.status = 'lunas' and (tg_op = 'DELETE' or new.status is distinct from old.status) then
    raise exception 'Pesanan lunas tidak bisa diubah atau dihapus';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger kunci_lunas before update or delete on public.orders for each row execute function public.kunci_lunas();
