-- Only the authenticated Edge Function may invoke this wallet transaction.
begin;
create table public.hire_requests (
  brand_id uuid not null references public.brand_profiles(id),
  request_id uuid not null,
  order_id uuid not null references public.orders(id),
  primary key (brand_id,request_id)
);
alter table public.hire_requests enable row level security;
revoke all on public.hire_requests from public, anon, authenticated;
create function public.fund_hire(p_brand uuid,p_request uuid,p_creator uuid,p_amount numeric,p_brief text,p_application uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  balance numeric; amount_due numeric := p_amount; creator uuid := p_creator;
  order_title text; items text[] := '{}'; deadline_date date; campaign uuid;
  placed uuid; fee numeric; rate numeric := .20;
begin
  select wallet_balance into balance from brand_profiles where id=p_brand for update;
  if not found then raise exception 'brand_required'; end if;
  select order_id into placed from hire_requests where brand_id=p_brand and request_id=p_request;
  if found then return placed; end if;
  if p_application is not null then
    select a.creator_id,coalesce(nullif(a.proposed_rate,0),c.budget_max),c.title,c.deliverables,c.deadline,c.id
      into creator,amount_due,order_title,items,deadline_date,campaign
      from campaign_applications a join campaigns c on c.id=a.campaign_id
      where a.id=p_application and c.brand_id=p_brand and a.status='pending' for update of a;
    if not found then raise exception 'application_unavailable'; end if;
  else
    select 'Direct hire — ' || name into order_title from creator_profiles where id=creator;
    if not found then raise exception 'creator_unavailable'; end if;
    if length(trim(p_brief))>0 then items:=array[trim(p_brief)]; end if;
  end if;
  if creator=p_brand or p_request is null or amount_due is null or amount_due<=0 or amount_due>9999999999.99 or amount_due<>round(amount_due,2) then raise exception 'invalid_hire'; end if;
  if coalesce(balance,0)<amount_due then raise exception 'insufficient_funds'; end if;
  select case plan when 'mini_brand' then .15 when 'max_brand' then .10 else .20 end into rate from profiles where id=p_brand;
  fee:=round(amount_due*rate,2);
  insert into orders(brand_id,creator_id,campaign_id,title,amount,deliverables,due_date)
    values(p_brand,creator,campaign,order_title,amount_due,items,deadline_date) returning id into placed;
  update brand_profiles set wallet_balance=wallet_balance-amount_due where id=p_brand;
  insert into escrow(order_id,brand_id,creator_id,amount,platform_fee,creator_payout,fee_rate,status)
    values(placed,p_brand,creator,amount_due,fee,amount_due-fee,rate,'held');
  insert into wallet_transactions(user_id,type,amount,description,order_id) values
    (p_brand,'order_payment',-amount_due,'Order payment held in escrow',placed),
    (creator,'escrow_credit',amount_due,'Payment pending delivery',placed);
  if p_application is not null then update campaign_applications set status='accepted' where id=p_application; end if;
  insert into hire_requests values(p_brand,p_request,placed);
  return placed;
end; $$;
revoke all on function public.fund_hire(uuid,uuid,uuid,numeric,text,uuid) from public,anon,authenticated;
grant execute on function public.fund_hire(uuid,uuid,uuid,numeric,text,uuid) to service_role;
grant select,insert on public.hire_requests to service_role;
commit;
