import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { ArrowLeft, CheckCheck, MessageSquare, Send, UserRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { MessagesPageSkeleton } from './loading-skeletons';
import { Skeleton } from './ui/skeleton';

type RequestThread = {
  id: string;
  client_id: string;
  professional_id: string;
  description: string;
  neighborhood: string | null;
  status: string;
  created_at: string;
  partnerName: string;
};

type ServiceMessage = {
  id: string;
  service_request_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
};

function participantName(value: unknown, fallback: string) {
  if (Array.isArray(value)) return (value[0] as { display_name?: string } | undefined)?.display_name ?? fallback;
  return (value as { display_name?: string } | null)?.display_name ?? fallback;
}

function messageTime(value: string) {
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

export function MessagesPage() {
  const [, setLocation] = useLocation();
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState('');
  const [threads, setThreads] = useState<RequestThread[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [messages, setMessages] = useState<ServiceMessage[]>([]);
  const [unreadByThread, setUnreadByThread] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [threadLoading, setThreadLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (!supabase) {
        setError('La messagerie est indisponible pour le moment.');
        setLoading(false);
        return;
      }
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) {
        if (active) setLocation('/connexion?next=%2Fmessages');
        return;
      }
      const { data: profile, error: profileError } = await supabase.from('profiles').select('role').eq('id', auth.user.id).single();
      if (profileError) throw profileError;
      const isProfessional = profile.role === 'professional';
      const requestQuery = isProfessional
        ? supabase.from('service_requests').select('id, client_id, professional_id, description, neighborhood, status, created_at, client:profiles!service_requests_client_id_fkey(display_name)').eq('professional_id', auth.user.id).order('created_at', { ascending: false })
        : supabase.from('service_requests').select('id, client_id, professional_id, description, neighborhood, status, created_at').eq('client_id', auth.user.id).order('created_at', { ascending: false });
      const [{ data: requestRows, error: requestError }, professionalRows] = await Promise.all([
        requestQuery,
        isProfessional ? Promise.resolve({ data: null, error: null }) : supabase.rpc('search_professionals', { p_query: null, p_latitude: null, p_longitude: null, p_radius_meters: 20000, p_available_only: false, p_neighborhood: null }),
      ]);
      if (requestError) throw requestError;
      if (professionalRows.error) throw professionalRows.error;
      const names = new Map(((professionalRows.data ?? []) as { profile_id: string; display_name: string }[]).map(pro => [pro.profile_id, pro.display_name]));
      const rows = (requestRows ?? []) as (Record<string, unknown> & { id: string; client_id: string; professional_id: string; description: string; neighborhood: string | null; status: string; created_at: string })[];
      const mappedThreads = rows.map(row => ({
        id: row.id,
        client_id: row.client_id,
        professional_id: row.professional_id,
        description: row.description,
        neighborhood: row.neighborhood,
        status: row.status,
        created_at: row.created_at,
        partnerName: isProfessional ? participantName(row.client, 'Client') : names.get(row.professional_id) ?? 'Professionnel',
      }));
      const requestIds = mappedThreads.map(thread => thread.id);
      let unread: Record<string, number> = {};
      if (requestIds.length) {
        const { data: incoming, error: messagesError } = await supabase.from('service_messages').select('service_request_id').in('service_request_id', requestIds).neq('sender_id', auth.user.id).is('read_at', null);
        if (messagesError) throw messagesError;
        unread = (incoming ?? []).reduce<Record<string, number>>((counts, row) => {
          counts[row.service_request_id] = (counts[row.service_request_id] ?? 0) + 1;
          return counts;
        }, {});
      }
      if (!active) return;
      setUserId(auth.user.id);
      setRole(profile.role);
      setThreads(mappedThreads);
      setUnreadByThread(unread);
      const requestedId = new URLSearchParams(window.location.search).get('request');
      setSelectedId(mappedThreads.some(thread => thread.id === requestedId) ? requestedId! : mappedThreads[0]?.id ?? '');
    })().catch(cause => {
      if (active) setError(cause instanceof Error ? cause.message : 'Impossible de charger vos conversations.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [setLocation]);

  const selectedThread = threads.find(thread => thread.id === selectedId) ?? null;

  useEffect(() => {
    if (!supabase || !selectedId || !userId) return;
    let active = true;
    const loadThread = async () => {
      const { data, error: loadError } = await supabase!.from('service_messages').select('id, service_request_id, sender_id, body, created_at, read_at').eq('service_request_id', selectedId).order('created_at', { ascending: true });
      if (!active) return;
      if (loadError) { setError(loadError.message); return; }
      setMessages((data ?? []) as ServiceMessage[]);
      const { error: readError } = await supabase!.rpc('mark_service_messages_read', { p_service_request_id: selectedId });
      if (!readError && active) {
        setUnreadByThread(current => ({ ...current, [selectedId]: 0 }));
        window.dispatchEvent(new Event('kazigoma-messages-updated'));
      }
    };
    setMessages([]);
    setThreadLoading(true);
    void loadThread().finally(() => { if (active) setThreadLoading(false); });
    const channel = supabase.channel(`service-messages-${selectedId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'service_messages', filter: `service_request_id=eq.${selectedId}` }, () => { void loadThread(); })
      .subscribe();
    const refreshTimer = window.setInterval(() => { void loadThread(); }, 8000);
    return () => { active = false; window.clearInterval(refreshTimer); void supabase!.removeChannel(channel); };
  }, [selectedId, userId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, selectedId]);

  const sendMessage = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if (!supabase || !selectedThread || !body || sending) return;
    setSending(true);
    setError('');
    const { data, error: sendError } = await supabase.from('service_messages').insert({ service_request_id: selectedThread.id, sender_id: userId, body }).select('id, service_request_id, sender_id, body, created_at, read_at').single();
    if (sendError) setError(sendError.message);
    else {
      setDraft('');
      setMessages(current => current.some(message => message.id === data.id) ? current : [...current, data as ServiceMessage]);
    }
    setSending(false);
  };

  if (loading) return <MessagesPageSkeleton/>;
  return <div className="page-enter mx-auto max-w-[1240px] px-4 py-6 sm:px-7 sm:py-10">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-extrabold uppercase tracking-[.16em] text-[#b17818]">KaziGoma · échanges privés</p><h1 className="mt-1 font-serif text-3xl font-extrabold text-[#183451]">Messages</h1><p className="mt-1 text-sm text-[#687b8d]">Discutez au sujet de vos demandes de service.</p></div><Link href={role === 'professional' ? '/espace/pro' : '/espace/client'} className="inline-flex items-center gap-2 rounded-full border border-[#dce5ed] bg-white px-4 py-2.5 text-xs font-bold text-[#31516d]"><ArrowLeft size={15}/>Retour à mon espace</Link></div>
    <div className="grid min-h-[min(70vh,720px)] overflow-hidden rounded-[22px] border border-[#dbe5ef] bg-white shadow-[0_14px_40px_rgba(24,52,81,.09)] lg:grid-cols-[330px_minmax(0,1fr)]">
      <aside className={`${selectedThread?'hidden lg:block':'block'} border-b border-[#e8edf3] bg-[#f8fafd] lg:border-b-0 lg:border-r`}>
        <div className="border-b border-[#e8edf3] px-4 py-4"><h2 className="text-sm font-extrabold text-[#183451]">Vos conversations</h2><p className="mt-1 text-xs text-[#75869a]">Une conversation par demande envoyée.</p></div>
        {error&&!threads.length&&<p role="alert" className="m-4 rounded-xl bg-[#fff5f3] p-3 text-xs leading-5 text-[#9f5145]">{error}</p>}
        {threads.length ? <div className="max-h-[65vh] overflow-y-auto p-2">{threads.map(thread=><button key={thread.id} type="button" onClick={()=>setSelectedId(thread.id)} className={`mb-1 w-full rounded-xl p-3 text-left transition ${selectedId===thread.id?'bg-[#eaf2ff]':'hover:bg-white'}`}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#dceaff] text-[#1454a0]"><UserRound size={18}/></span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-extrabold text-[#183451]">{thread.partnerName}</span>{unreadByThread[thread.id]>0&&<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e34851] px-1 text-[10px] font-extrabold text-white">{unreadByThread[thread.id]}</span>}</span><span className="mt-1 block truncate text-xs text-[#73869b]">{thread.description}</span></span></div></button>)}</div> : !error&&<div className="px-5 py-12 text-center"><MessageSquare size={25} className="mx-auto text-[#8295aa]"/><p className="mt-3 text-sm font-bold text-[#36516e]">Aucune conversation</p><p className="mt-1 text-xs leading-5 text-[#7b8b9e]">Envoyez une demande depuis le profil d’un professionnel pour démarrer un échange.</p><Link href="/" className="mt-4 inline-flex rounded-lg bg-[#0d5ebd] px-4 py-2.5 text-xs font-bold text-white">Trouver un professionnel</Link></div>}
      </aside>
      <section className={`${selectedThread?'flex':'hidden lg:flex'} min-h-[60vh] flex-col`}>
        {selectedThread ? <>
          <header className="flex items-center gap-3 border-b border-[#e8edf3] px-4 py-3 sm:px-5"><button type="button" onClick={()=>setSelectedId('')} aria-label="Retour aux conversations" className="flex h-9 w-9 items-center justify-center rounded-full text-[#31516d] hover:bg-[#f0f5fa] lg:hidden"><ArrowLeft size={18}/></button><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#e2efff] text-[#1454a0]"><UserRound size={18}/></span><div className="min-w-0 flex-1"><h2 className="truncate text-sm font-extrabold text-[#183451]">{selectedThread.partnerName}</h2><p className="truncate text-xs text-[#73869b]">{selectedThread.neighborhood || 'Goma'} · {selectedThread.status === 'pending' ? 'Demande en attente' : 'Demande de service'}</p></div><span className="hidden max-w-[40%] truncate rounded-full bg-[#f1f5fa] px-3 py-1.5 text-[10px] font-semibold text-[#657b94] sm:inline-block">{selectedThread.description}</span></header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f7f9fc] p-4 sm:p-6" aria-live="polite">{threadLoading?<div role="status" aria-label="Chargement des messages" className="space-y-4"><Skeleton className="h-14 w-2/3 rounded-2xl bg-[#e4ebf3]"/><Skeleton className="ml-auto h-14 w-1/2 rounded-2xl bg-[#e4ebf3]"/><Skeleton className="h-16 w-3/5 rounded-2xl bg-[#e4ebf3]"/></div>:messages.length===0?<div className="mx-auto mt-10 max-w-sm rounded-2xl border border-dashed border-[#d6e1ef] bg-white p-6 text-center"><MessageSquare size={24} className="mx-auto text-[#0d5ebd]"/><p className="mt-3 text-sm font-bold text-[#294969]">La conversation commence ici</p><p className="mt-1 text-xs leading-5 text-[#718399]">Écrivez au sujet de la demande. Seuls vous et votre interlocuteur pouvez lire ces messages.</p></div>:messages.map(message=><div key={message.id} className={`flex ${message.sender_id===userId?'justify-end':'justify-start'}`}><div className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-sm sm:max-w-[75%] ${message.sender_id===userId?'rounded-br-md bg-[#0d5ebd] text-white':'rounded-bl-md border border-[#e0e8f1] bg-white text-[#29445c]'}`}><p className="whitespace-pre-wrap break-words text-sm leading-5">{message.body}</p><p className={`mt-1 flex items-center justify-end gap-1 text-[9px] ${message.sender_id===userId?'text-blue-100':'text-[#8a99aa]'}`}>{messageTime(message.created_at)}{message.sender_id===userId&&message.read_at&&<CheckCheck size={12}/>}</p></div></div>)}<div ref={endRef}/></div>
          {error&&<p role="alert" className="mx-4 mt-3 rounded-lg bg-[#fff5f3] p-2.5 text-xs text-[#9f5145]">{error}</p>}
          <form onSubmit={sendMessage} className="flex items-end gap-2 border-t border-[#e8edf3] bg-white p-3 sm:p-4"><label htmlFor="message-draft" className="sr-only">Votre message</label><textarea id="message-draft" value={draft} onChange={event=>setDraft(event.target.value)} maxLength={4000} rows={1} placeholder="Écrivez votre message…" className="max-h-32 min-h-11 flex-1 resize-y rounded-xl border border-[#d8e2ee] px-3.5 py-3 text-sm text-[#29445c] outline-none focus:border-[#0d5ebd] focus:ring-2 focus:ring-[#0d5ebd]/15"/><button type="submit" disabled={!draft.trim()||sending} aria-label="Envoyer le message" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0d5ebd] text-white shadow-sm hover:bg-[#0b4fa5] disabled:cursor-not-allowed disabled:opacity-50"><Send size={17}/></button></form>
        </> : <div className="hidden flex-1 flex-col items-center justify-center p-8 text-center lg:flex"><MessageSquare size={32} className="text-[#8ca0b8]"/><p className="mt-3 font-bold text-[#38536f]">Sélectionnez une conversation</p><p className="mt-1 max-w-sm text-xs leading-5 text-[#7b8b9e]">Vos messages liés aux demandes clients apparaîtront ici.</p></div>}
      </section>
    </div>
  </div>;
}
