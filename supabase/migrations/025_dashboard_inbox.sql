-- Inbox unread bookkeeping. Apply using the project's normal Supabase migration workflow.
-- No payment or order behavior changes.
BEGIN;
CREATE OR REPLACE FUNCTION public.sync_inbox_message()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations%ROWTYPE;
BEGIN
 SELECT * INTO c FROM public.conversations WHERE id=NEW.conversation_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conversation not found'; END IF;
 IF auth.uid() IS NOT NULL AND (NEW.sender_role IS NULL OR NEW.sender_id IS DISTINCT FROM auth.uid() OR
    (NEW.sender_role='creator' AND c.creator_id IS DISTINCT FROM auth.uid()) OR
    (NEW.sender_role='brand' AND c.brand_id IS DISTINCT FROM auth.uid())) THEN
   RAISE EXCEPTION 'You cannot send messages to this conversation';
 END IF;
 UPDATE public.conversations SET last_message=NEW.body,last_message_at=NEW.created_at,
  unread_creator=COALESCE(unread_creator,0)+CASE WHEN NEW.sender_role='brand' THEN 1 ELSE 0 END,
  unread_brand=COALESCE(unread_brand,0)+CASE WHEN NEW.sender_role='creator' THEN 1 ELSE 0 END
 WHERE id=NEW.conversation_id;
 RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS inbox_message_insert ON public.messages;
CREATE TRIGGER inbox_message_insert AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.sync_inbox_message();

CREATE OR REPLACE FUNCTION public.mark_inbox_read(p_conversation_id uuid,p_role text,p_through timestamptz)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c public.conversations%ROWTYPE; remaining integer;
BEGIN
 IF auth.uid() IS NULL OR p_role IS NULL OR p_role NOT IN ('creator','brand') OR p_through IS NULL THEN RAISE EXCEPTION 'Invalid read request'; END IF;
 SELECT * INTO c FROM public.conversations WHERE id=p_conversation_id FOR UPDATE;
 IF NOT FOUND OR (p_role='creator' AND c.creator_id IS DISTINCT FROM auth.uid()) OR
 (p_role='brand' AND c.brand_id IS DISTINCT FROM auth.uid()) THEN RAISE EXCEPTION 'Conversation unavailable'; END IF;
 SELECT count(*) INTO remaining FROM public.messages WHERE conversation_id=p_conversation_id
  AND sender_id IS DISTINCT FROM auth.uid() AND created_at>LEAST(p_through,clock_timestamp());
 IF p_role='creator' THEN UPDATE public.conversations SET unread_creator=remaining WHERE id=p_conversation_id;
 ELSE UPDATE public.conversations SET unread_brand=remaining WHERE id=p_conversation_id; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_inbox_read(uuid,text,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.mark_inbox_read(uuid,text,timestamptz) TO authenticated;
COMMIT;
