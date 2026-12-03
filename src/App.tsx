import { lazy, Suspense, useEffect, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { ArrowLeft, ArrowRight, BadgeCheck, Bell, Bookmark, BriefcaseBusiness, CalendarDays, CarFront, Check, CheckCircle2, ChevronDown, Clock3, Compass, Eye, EyeOff, Grid2X2, Hammer, Heart, House, Headphones, Info, Laptop, Link2, LogOut, Mail, MapPin, Menu, MessageSquare, Navigation, Pencil, Phone, Plus, Search, Send, ShieldCheck, SlidersHorizontal, Smartphone, Star, Trash2, UserRound, Wrench, X, Zap } from 'lucide-react';
import { neighborhoods } from './lib/neighborhoods';
import { supabase } from './lib/supabase';
import { SiteChatbot } from './components/site-chatbot';
import { MessagesPage } from './components/messages-page';
import { AccountWorkspaceSkeleton, AdminPanelSkeleton, MapSkeleton, ProfessionalCardsSkeleton, ProfessionalProfileSkeleton } from './components/loading-skeletons';
import type { MapProfessional } from './components/professional-map';
const ProfessionalMap = lazy(() => import('./components/professional-map').then(module => ({ default: module.ProfessionalMap })));

const client = new QueryClient();
const navLinks = [['/', 'Accueil'], ['/fonctionnement', 'Comment ça marche'], ['/contact', 'Contact']];

function App() {
  return <QueryClientProvider client={client}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Router /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

function Router() {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location}><Shell><Switch>
    <Route path="/" component={HomePage} />
    <Route path="/carte" component={ProfessionalMapPage} />
    <Route path="/messages" component={MessagesPage} />
    <Route path="/professionnels/:id" component={ProfessionalPage} />
    <Route path="/connexion" component={AuthPage} />
    <Route path="/inscription" component={AuthPage} />
    <Route path="/auth/callback" component={AuthCallbackPage} />
    <Route path="/espace/client" component={ClientSpace} />
    <Route path="/espace/pro" component={ProSpace} />
    <Route path="/admin" component={AdminAccessUnavailable} />
    <Route path="/fonctionnement" component={HowPage} />
    <Route path="/contact" component={ContactPage} />
    <Route component={NotFound} />
  </Switch></Shell></ErrorBoundary>;
}

function Shell({ children }: { children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  const [location, setLocation] = useLocation();
  const [account, setAccount] = useState<{ id: string; email: string; name: string; role: string; avatarPath: string | null } | null>(null);
  const [professionalNotifications, setProfessionalNotifications] = useState(0);
  const mobileNavLinks = [...navLinks, [account?.role === 'professional' ? '/espace/pro' : account?.role === 'admin' ? '/admin' : '/espace/client', 'Mon espace'], ...(!account ? [['/connexion', 'Connexion'], ['/inscription', 'Inscrire mon activité']] : [])];
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const loadAccount = async (user: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) => {
      if (!user) { if (active) { setAccount(null); setProfessionalNotifications(0); } return; }
      let profile: { display_name: string; role: string };
      try { profile = await ensureAccountProfile(user); }
      catch { if (active) setAccount(null); return; }
      if (!active) return;
      let avatarPath: string | null = null;
      if (profile.role === 'professional') {
        const [{ data: professional }, { count }] = await Promise.all([
          supabase!.from('professionals').select('avatar_path').eq('profile_id', user.id).maybeSingle(),
          supabase!.from('service_messages').select('id', { count: 'exact', head: true }).neq('sender_id', user.id).is('read_at', null),
        ]);
        if (!active) return;
        avatarPath = professional?.avatar_path ?? null;
        setProfessionalNotifications(count ?? 0);
      } else {
        setProfessionalNotifications(0);
      }
      setAccount({
        id: user.id,
        email: user.email ?? '',
        name: profile.display_name || user.email || 'Mon compte',
        role: profile.role,
        avatarPath,
      });
    };
    void supabase.auth.getUser().then(({ data }) => loadAccount(data.user));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      if (!user) { setAccount(null); setProfessionalNotifications(0); return; }
      window.setTimeout(() => { void loadAccount(user); }, 0);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!supabase || account?.role !== 'professional') return;
    let active = true;
    const refreshNotifications = async () => {
      const { count } = await supabase!.from('service_messages').select('id', { count: 'exact', head: true }).neq('sender_id', account.id).is('read_at', null);
      if (active) setProfessionalNotifications(count ?? 0);
    };
    const interval = window.setInterval(() => { void refreshNotifications(); }, 60000);
    window.addEventListener('focus', refreshNotifications);
    window.addEventListener('kazigoma-messages-updated', refreshNotifications);
    return () => { active = false; window.clearInterval(interval); window.removeEventListener('focus', refreshNotifications); window.removeEventListener('kazigoma-messages-updated', refreshNotifications); };
  }, [account?.id, account?.role]);
  const signOut = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) return;
    setAccount(null);
    setProfessionalNotifications(0);
    setMenu(false);
    setLocation('/');
  };
  const roleLabel = account?.role === 'professional' ? 'Professionnel' : account?.role === 'admin' ? 'Administrateur' : account?.role === 'client' ? 'Client' : 'Compte';
  return <div className="flex min-h-[100dvh] flex-col bg-[#f4f6f7] text-[#1d2e42]">
    <header className="sticky top-0 z-30 border-b border-[#e0e6e9] bg-[#fbfcfc]/95 backdrop-blur">
      <div className="mx-auto grid h-[56px] max-w-[1690px] grid-cols-[1fr_auto] items-center px-4 sm:px-6 xl:h-[60px] xl:grid-cols-[1fr_auto_1fr] xl:px-[4.2%]">
        <Link href="/" className="group flex items-center gap-2 lg:gap-2.5" data-testid="link-brand">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#10385e] text-[#f3b52f] shadow-[0_4px_12px_rgba(16,56,94,0.18)] lg:h-9 lg:w-9"><Compass size={17} strokeWidth={1.9}/></div>
          <div><div className="font-sans text-[15px] font-extrabold leading-tight text-[#10385e] lg:text-[17px]">Kazi<span className="text-[#f3a817]">Goma</span></div><div className="text-[6px] font-semibold tracking-[.16em] text-[#7188a0]">LES TALENTS D’ICI</div></div>
        </Link>
        <nav className="hidden items-center gap-3 xl:flex">
          {navLinks.map(([href,label]) => <Link key={href} href={href} className={href === '/' ? 'pb-2 text-[12px] font-extrabold text-[#174572] transition-colors hover:text-[#0d5ebd]' : 'px-3 pb-2 pt-1 text-[12px] font-semibold text-[#24415e] transition-colors hover:text-[#0d5ebd]'}>{label}</Link>)}
        </nav>
        <div className="hidden items-center justify-self-end gap-2.5 xl:flex">
          {account ? account.role === 'professional' ? <><Link href="/messages" className="inline-flex items-center gap-2 rounded-full px-3 py-2.5 text-[12px] font-bold text-[#183451] hover:bg-[#edf4fc]"><MessageSquare size={16}/>Messages</Link><Link href="/messages" aria-label={`Notifications : ${professionalNotifications} messages non lus`} title="Notifications de messages" className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#183451] hover:bg-[#edf4fc]"><Bell size={18}/>{professionalNotifications>0&&<span className="absolute right-0.5 top-0.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#e34851] px-1 text-[10px] font-extrabold leading-none text-white">{professionalNotifications>9?'9+':professionalNotifications}</span>}</Link><Link href="/espace/pro" aria-label={`Profil de ${account.name}`} title={account.name} className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#eaf2fb] text-[#0d5ebd] shadow-[0_2px_10px_rgba(24,52,81,.18)] ring-1 ring-[#dbe9ff]">{account.avatarPath?<img src={professionalMediaUrl(account.avatarPath)} alt="" className="h-full w-full object-cover"/>:<UserRound size={18}/>}</Link><button onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter" className="flex h-10 w-10 items-center justify-center rounded-full text-[#536a7c] hover:bg-[#edf4fc]"><LogOut size={16}/></button></> : <><Link href={account.role === 'admin' ? '/admin' : '/espace/client'} className="flex max-w-[220px] items-center gap-2 rounded-full border border-[#dbe9ff] bg-white px-3.5 py-2 text-left shadow-sm hover:bg-[#f7fbff]"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eaf2fb] text-[#0d5ebd]"><UserRound size={15}/></span><span className="min-w-0"><span className="block truncate text-[11px] font-extrabold text-[#183451]">{account.name}</span><span className="block text-[10px] font-semibold text-[#0d5ebd]">Compte {roleLabel}</span></span></Link><button onClick={signOut} className="inline-flex items-center gap-2 rounded-full border border-[#e2e8ed] bg-white px-3.5 py-2.5 text-[11px] font-bold text-[#405268] transition hover:bg-[#f4f7f9]"><LogOut size={14}/>Se déconnecter</button></> : <><Link href="/connexion" className="inline-flex items-center gap-2 rounded-full border border-[#dbe9ff] bg-white px-4 py-2.5 text-[12px] font-bold text-[#11487f] shadow-[0_1px_0_rgba(13,94,189,0.08),0_3px_12px_rgba(13,94,189,0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#f7fbff] hover:shadow-[0_1px_0_rgba(13,94,189,0.08),0_6px_18px_rgba(13,94,189,0.1)]"><Link2 size={15} className="text-[#0d5ebd]"/>Se connecter</Link>
          <Link href="/inscription" className="inline-flex items-center gap-2.5 rounded-full bg-[#0d5ebd] px-4 py-2.5 text-[12px] font-extrabold text-white shadow-[0_8px_18px_rgba(13,94,189,0.2)] ring-1 ring-[#0d5ebd]/15 transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#0b4fa7] hover:shadow-[0_10px_22px_rgba(13,94,189,0.25)]"><UserRound size={15} className="text-white"/>Créer un compte</Link></>}
        </div>
        <div className="flex items-center gap-1 justify-self-end xl:hidden">
          {account?.role==='professional'&&<><Link href="/messages" aria-label="Messages" title="Messages" className="flex h-9 w-9 items-center justify-center rounded-full text-[#183451] hover:bg-[#edf4fc]"><MessageSquare size={17}/></Link><Link href="/messages" aria-label={`Notifications : ${professionalNotifications} messages non lus`} title="Notifications" className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#183451] hover:bg-[#edf4fc]"><Bell size={18}/>{professionalNotifications>0&&<span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e34851] px-1 text-[9px] font-extrabold text-white">{professionalNotifications>9?'9+':professionalNotifications}</span>}</Link><Link href="/espace/pro" aria-label={`Profil de ${account.name}`} className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#dbe5f1] bg-[#eaf2fb] text-[#0d5ebd]">{account.avatarPath?<img src={professionalMediaUrl(account.avatarPath)} alt="" className="h-full w-full object-cover"/>:<UserRound size={17}/>}</Link></>}
          <button className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-[#24415e] transition-colors hover:bg-[#edf4fc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3b52f]" onClick={() => setMenu(!menu)} aria-label={menu ? 'Fermer le menu' : 'Ouvrir le menu'} aria-expanded={menu} aria-controls="mobile-navigation" data-testid="button-mobile-menu">{menu ? <X size={19}/> : <Menu size={19}/>}</button>
        </div>
      </div>
      {menu && <div id="mobile-navigation" className="border-t border-[#e0e6e9] bg-[#fbfcfc] px-4 py-4 shadow-[0_12px_24px_rgba(16,56,94,0.12)] sm:px-6 xl:hidden">
        <nav aria-label="Navigation mobile" className="mx-auto max-w-[1690px]">
          <div className="grid gap-1">
            {mobileNavLinks.slice(0, navLinks.length).map(([href, label]) => {
              const active = location === href;
              return <Link onClick={() => setMenu(false)} key={href} href={href} aria-current={active ? 'page' : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3b52f] ${active ? 'bg-[#edf4fc] text-[#174572]' : 'text-[#405268] hover:bg-[#f1f5f7] hover:text-[#174572]'}`}>
                {href === '/' && <House size={16} fill={active ? 'currentColor' : 'none'} />}
                {label}
              </Link>;
            })}
          </div>
          <div className="mt-3 grid gap-2 border-t border-[#e7ecee] pt-3">
            {mobileNavLinks.slice(navLinks.length).map(([href, label]) => <Link onClick={() => setMenu(false)} key={href} href={href} aria-current={location === href ? 'page' : undefined} className={href === '/inscription' ? 'flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#10385e] px-4 text-sm font-bold text-white transition-colors hover:bg-[#1b4c78] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3b52f]' : `flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f3b52f] ${location === href ? 'bg-[#edf4fc] text-[#174572]' : 'text-[#405268] hover:bg-[#f1f5f7] hover:text-[#174572]'}`}>{label}</Link>)}
            {account?.role==='professional'&&<div className="grid grid-cols-2 gap-2"><Link onClick={()=>setMenu(false)} href="/messages" className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dbe5f1] bg-white text-xs font-bold text-[#183451]"><MessageSquare size={15}/>Messages</Link><Link onClick={()=>setMenu(false)} href="/messages" className="relative flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#dbe5f1] bg-white text-xs font-bold text-[#183451]"><Bell size={15}/>Notifications{professionalNotifications>0&&<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e34851] px-1 text-[10px] font-extrabold text-white">{professionalNotifications>9?'9+':professionalNotifications}</span>}</Link></div>}
            {account && <div className="rounded-xl border border-[#dbe9ff] bg-[#f7fbff] px-4 py-3"><Link href={account.role==='professional'?'/espace/pro':account.role==='admin'?'/admin':'/espace/client'} onClick={()=>setMenu(false)} className="flex items-center gap-2 text-xs font-extrabold text-[#183451]">{account.avatarPath?<img src={professionalMediaUrl(account.avatarPath)} alt="" className="h-8 w-8 rounded-full object-cover"/>:<span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#eaf2fb] text-[#0d5ebd]"><UserRound size={15}/></span>}{account.name}</Link><div className="mt-1 text-[11px] font-semibold text-[#0d5ebd]">Compte {roleLabel}{account.email ? ` · ${account.email}` : ''}</div><button onClick={signOut} className="mt-3 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#dfe5e8] bg-white text-sm font-bold text-[#405268]"><LogOut size={15}/>Se déconnecter</button></div>}
          </div>
        </nav>
      </div>}
    </header>
    <main className="flex-1">{children}</main>
    {location !== '/connexion' && location !== '/inscription' && <footer className="mt-16 bg-[#183451] text-white">
      <div className="mx-auto max-w-[1240px] px-5 py-10 sm:px-7 sm:py-12">
        <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
          <div><div className="font-serif text-xl font-extrabold">Kazi<span className="text-[#f0bf62]">Goma</span></div><p className="mt-2 max-w-sm text-sm leading-6 text-[#cad5df]">Les compétences de Goma, à portée de main. KaziGoma aide les habitants à découvrir des professionnels locaux et les professionnels à présenter leur activité.</p><p className="mt-3 text-xs font-semibold text-[#f0bf62]">Une mise en relation locale, simple et transparente.</p></div>
          <nav aria-label="Découvrir KaziGoma"><h2 className="text-sm font-extrabold text-white">Découvrir</h2><ul className="mt-3 space-y-2.5 text-sm text-[#d5dfe6]"><li><Link className="hover:text-white" href="/">Trouver un professionnel</Link></li><li><Link className="hover:text-white" href="/fonctionnement">Comment ça marche</Link></li><li><Link className="hover:text-white" href="/contact">Questions et assistance</Link></li></ul></nav>
          <nav aria-label="Accès aux espaces"><h2 className="text-sm font-extrabold text-white">Votre espace</h2><ul className="mt-3 space-y-2.5 text-sm text-[#d5dfe6]"><li><Link className="hover:text-white" href="/espace/client">Espace client</Link></li><li><Link className="hover:text-white" href="/inscription?next=%2Fespace%2Fpro">Inscrire une activité</Link></li><li><Link className="hover:text-white" href="/connexion">Se connecter</Link></li></ul></nav>
          <div><h2 className="text-sm font-extrabold text-white">Nous contacter</h2><ul className="mt-3 space-y-2.5 text-sm text-[#d5dfe6]"><li><a className="hover:text-white" href="tel:+243974839833">+243 974 839 833</a></li><li><a className="break-all hover:text-white" href="mailto:contact@kazigoma.cd">contact@kazigoma.cd</a></li><li>Goma, Nord-Kivu, RDC</li><li className="text-xs text-[#b8c8d5]">Lun – Sam : 8h00 – 18h00</li></ul></div>
        </div>
        <div className="mt-9 border-t border-white/15 pt-4 text-xs text-[#b8c8d5]">© {new Date().getFullYear()} KaziGoma · Tous droits réservés.</div>
      </div>
    </footer>}
    <SiteChatbot />
  </div>;
}

function PageTitle({ eyebrow, title, text }: { eyebrow?: string; title: string; text?: string }) {
  return <div className="mb-7"><div className="mb-2 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#a57934]">{eyebrow}</div><h1 className="font-serif text-3xl font-extrabold tracking-[-1px] text-[#183451] sm:text-[38px]">{title}</h1>{text && <p className="mt-2 max-w-2xl text-sm leading-6 text-[#647384]">{text}</p>}</div>;
}
function InfoNote({ children }: { children: ReactNode }) { return <div className="flex gap-2 rounded-lg border border-[#ead9b7] bg-[#fff9ee] px-3 py-2.5 text-xs leading-5 text-[#735b35]"><Info size={15} className="mt-0.5 shrink-0"/><span>{children}</span></div>; }
type LiveSearchRecord = {
  profile_id: string;
  display_name: string;
  neighborhood: string | null;
  category_name: string;
  description: string;
  experience_years: number;
  available: boolean;
  service_area: string[];
  public_contact_phone: string | null;
  skills: string[];
  average_rating: number | null;
  review_count: number;
  approximate_distance_meters: number | null;
};
type PublicMapRecord = MapProfessional;
type ProfessionalMedia = { avatar_path: string | null; portfolio_paths: string[] };
function professionalMediaUrl(path: string | null | undefined) { return path && supabase ? supabase.storage.from('professional-media').getPublicUrl(path).data.publicUrl : undefined; }

function HomePage() {
  if (supabase) return <LiveHomePage />;
  return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Configuration requise" title="Le catalogue est momentanément indisponible" text="Le catalogue est momentanément indisponible. Réessayez dans quelques instants."/><div className="rounded-xl border border-[#ead9b7] bg-[#fff9ee] p-4 text-sm leading-6 text-[#735b35]">Le service est temporairement indisponible. Réessayez un peu plus tard.</div><Link href="/connexion" className="mt-5 inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Connexion</Link></div>;
}

function ProfessionalMapPage() {
  const [, setLocation] = useLocation();
  const [professionals, setProfessionals] = useState<MapProfessional[]>([]);
  const [clientLocation, setClientLocation] = useState<{latitude:number;longitude:number} | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [locationMessage, setLocationMessage] = useState('');
  const requestedIds = new URLSearchParams(window.location.search).get('ids');

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!supabase) {
      setError('La carte est momentanément indisponible. Réessayez plus tard.');
      setLoading(false);
      return () => { active = false; };
    }
    void supabase.rpc('public_professional_map').then(({data,error: queryError}) => {
      if (!active) return;
      if (queryError) setError('Impossible de charger les positions. Vérifiez votre connexion puis réessayez.');
      else setProfessionals((data ?? []) as MapProfessional[]);
      setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const visibleProfessionals = requestedIds === null
    ? professionals
    : professionals.filter(pro => requestedIds.split(',').includes(pro.profile_id));

  const locateMe = () => {
    if (!navigator.geolocation) {
      setLocationMessage('La géolocalisation n’est pas disponible sur cet appareil.');
      return;
    }
    setLocationMessage('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition(
      position => {
        setClientLocation({latitude:position.coords.latitude,longitude:position.coords.longitude});
        setLocationMessage('Votre position est affichée sur la carte.');
      },
      () => setLocationMessage('Position inaccessible. Autorisez la localisation dans votre navigateur et réessayez.'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  };

  return <section className="fixed inset-0 z-[60] overflow-hidden bg-[#eaf0f3]" aria-label="Carte des professionnels">
    <div className="absolute inset-0">
      <Suspense fallback={<MapSkeleton/>}>
        <ProfessionalMap professionals={visibleProfessionals} clientLocation={clientLocation} className="h-full w-full"/>
      </Suspense>
    </div>
    <header className="pointer-events-none absolute inset-x-0 top-0 z-[500] flex items-start justify-between gap-3 p-3 pt-[max(env(safe-area-inset-top),12px)] sm:p-5">
      <div className="pointer-events-auto flex min-w-0 items-center gap-3 rounded-2xl border border-white/80 bg-white/95 p-2.5 pr-4 shadow-[0_8px_30px_rgba(24,52,81,.16)] backdrop-blur sm:p-3 sm:pr-5">
        <button type="button" onClick={()=>setLocation('/#results')} aria-label="Retour aux résultats" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf4fc] text-[#174572] hover:bg-[#dceafb]"><ArrowLeft size={19}/></button>
        <div className="min-w-0"><h1 className="truncate text-sm font-extrabold text-[#183451] sm:text-base">Carte des professionnels</h1>{loading?<div className="mt-1.5 h-3 w-32 animate-pulse rounded bg-[#e1eaf4]"/>:<p className="mt-0.5 text-[11px] text-[#637789]">{`${visibleProfessionals.length} position${visibleProfessionals.length===1?'':'s'} partagée${visibleProfessionals.length===1?'':'s'}`}</p>}</div>
      </div>
      <button type="button" onClick={locateMe} aria-label="Me localiser" className="pointer-events-auto flex h-11 shrink-0 items-center gap-2 rounded-2xl bg-[#0d5ebd] px-3.5 text-xs font-bold text-white shadow-[0_8px_25px_rgba(13,94,189,.3)] hover:bg-[#0b4fa5] sm:px-4 sm:text-sm"><Navigation size={16}/><span className="hidden sm:inline">Me localiser</span></button>
    </header>
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[500] flex items-end justify-between gap-3 p-3 pb-[max(env(safe-area-inset-bottom),12px)] sm:p-5">
      <div className="pointer-events-auto max-w-[min(440px,75vw)] rounded-2xl border border-white/80 bg-white/95 p-3 shadow-[0_8px_30px_rgba(24,52,81,.14)] backdrop-blur">
        {error ? <p role="alert" className="text-xs leading-5 text-[#9f5145]">{error}</p> : loading ? <div className="space-y-2"><div className="h-3 w-36 animate-pulse rounded bg-[#e1eaf4]"/><div className="h-3 w-28 animate-pulse rounded bg-[#e1eaf4]"/></div> : visibleProfessionals.length === 0 ? <p className="text-xs leading-5 text-[#526575]">Aucun professionnel de ces résultats n’a partagé sa position exacte. Revenez aux résultats pour choisir d’autres professionnels.</p> : <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-semibold text-[#526575]"><span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#0d5ebd]"/>Professionnel</span><span className="inline-flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#16a05b]"/>Votre position</span><span className="text-[#87939b]">© OpenStreetMap</span></div>}
        {locationMessage&&<p role="status" className="mt-2 text-[11px] leading-4 text-[#526575]">{locationMessage}</p>}
      </div>
    </div>
  </section>;
}

function LiveHomePage() {
  const [, setLocation] = useLocation();
  const [term, setTerm] = useState('');
  const [submittedTerm, setSubmittedTerm] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [results, setResults] = useState<LiveSearchRecord[]>([]);
  const [mediaByProfessional, setMediaByProfessional] = useState<Record<string, ProfessionalMedia>>({});
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [userId, setUserId] = useState('');
  const [userRole, setUserRole] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [mapProfessionals, setMapProfessionals] = useState<PublicMapRecord[]>([]);
  const [clientLocation, setClientLocation] = useState<{latitude:number;longitude:number} | null>(null);
  const [locationMessage, setLocationMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.rpc('public_professional_map').then(({data,error}) => {
      if (!active) return;
      if (!error) setMapProfessionals((data ?? []) as PublicMapRecord[]);
    });
    return () => { active = false; };
  }, []);

  const locateClient = () => {
    if (!navigator.geolocation) { setLocationMessage('La géolocalisation n’est pas disponible sur cet appareil.'); return; }
    setLocationMessage('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition(
      position => {
        setClientLocation({latitude:position.coords.latitude,longitude:position.coords.longitude});
        setLocationMessage('Votre position est utilisée uniquement pour centrer la carte et trier les résultats.');
      },
      error => setLocationMessage(error.code === error.PERMISSION_DENIED
        ? 'Autorisez la localisation dans votre navigateur, ou choisissez un quartier dans le filtre.'
        : 'Votre position n’a pas pu être obtenue. Vérifiez les réglages de localisation de votre appareil.'),
      {enableHighAccuracy:true,timeout:12000,maximumAge:60000},
    );
  };

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      setLoading(true);
      setError('');
      const [{ data: searchRows, error: searchError }, { data: categoryRows, error: categoryError }, { data: auth }] = await Promise.all([
        supabase.rpc('search_professionals', {
          p_query: submittedTerm.trim() || null,
          p_latitude: clientLocation?.latitude ?? null,
          p_longitude: clientLocation?.longitude ?? null,
          p_radius_meters: 20000,
          p_available_only: availableOnly,
          p_neighborhood: neighborhood || null,
        }),
        supabase.from('categories').select('id, name').order('name'),
        supabase.auth.getUser(),
      ]);
      if (!active) return;
      if (searchError) setError(searchError.message);
      else {
        const publicResults = (searchRows ?? []) as LiveSearchRecord[];
        setResults(publicResults);
        if (publicResults.length) {
          const { data: mediaRows, error: mediaError } = await supabase.from('professionals').select('profile_id, avatar_path, portfolio_paths').in('profile_id',publicResults.map(row=>row.profile_id));
          if (!active) return;
          // The public search result remains usable if optional media permissions
          // may not yet be enabled. The media access setup grants anonymous
          // reads for verified profiles' image paths.
          if (!mediaError) setMediaByProfessional(Object.fromEntries((mediaRows??[]).map(row=>[row.profile_id,{avatar_path:row.avatar_path,portfolio_paths:row.portfolio_paths??[]}])));
        } else setMediaByProfessional({});
      }
      if (categoryError) setError(categoryError.message);
      else setCategories(categoryRows ?? []);
      if (auth.user) {
        setUserId(auth.user.id);
        const { data: profile } = await supabase.from('profiles').select('role').eq('id', auth.user.id).maybeSingle();
        if (!active) return;
        setUserRole(profile?.role ?? '');
        if (profile?.role === 'client') {
          const { data: favorites } = await supabase.from('favorites').select('professional_id').eq('client_id', auth.user.id);
          if (active) setFavoriteIds((favorites ?? []).map(item => item.professional_id));
        }
      } else {
        setUserId('');
        setUserRole('');
        setFavoriteIds([]);
      }
      setLoading(false);
    })().catch(cause => {
      if (active) { setError(cause instanceof Error ? cause.message : 'Impossible de charger les professionnels.'); setLoading(false); }
    });
    return () => { active = false; };
  }, [submittedTerm, neighborhood, availableOnly, clientLocation]);

  const visibleMapProfessionals = mapProfessionals.filter(pro => results.some(result => result.profile_id === pro.profile_id));

  const toggleFavorite = async (professionalId: string) => {
    if (!supabase) return;
    if (!userId) { setLocation('/connexion'); return; }
    if (userRole !== 'client') { setActionMessage('Les favoris sont disponibles avec un compte client.'); return; }
    setActionMessage('');
    const isSaved = favoriteIds.includes(professionalId);
    const response = isSaved
      ? await supabase.from('favorites').delete().eq('client_id', userId).eq('professional_id', professionalId)
      : await supabase.from('favorites').insert({ client_id: userId, professional_id: professionalId });
    if (response.error) { setActionMessage(response.error.message); return; }
    setFavoriteIds(current => isSaved ? current.filter(id => id !== professionalId) : [...current, professionalId]);
  };

  return <div className="page-enter">
    <section className="relative overflow-hidden bg-[#eff5ff] text-[#12294b]">
      <div aria-hidden="true" className="home-hero-photo absolute inset-y-0 right-0 h-full w-[62%] rounded-none border-0 shadow-none lg:right-5 lg:w-[60%]" style={{ backgroundImage: "url('/Smiling%20Team%20in%20Modern%20Workshop.png')" }}><span className="absolute inset-0 bg-gradient-to-l from-transparent to-[#eff5ff]"/></div>
      <div className="relative mx-auto max-w-[1690px] px-5 py-12 sm:px-7 sm:py-16 lg:px-[4.2%] lg:py-20">
        <div className="max-w-2xl"><div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#d7e5f7] bg-white/80 px-3.5 py-2 text-xs font-bold text-[#174572]"><span className="h-2 w-2 rounded-full bg-[#f3b52f]"/>Services de proximité · Goma</div><h1 className="font-sans text-4xl font-extrabold leading-tight tracking-tight text-[#102448] sm:text-6xl">Trouvez un professionnel <span className="text-[#0758d5]">vérifié à Goma</span></h1><p className="mt-4 max-w-xl text-sm leading-6 text-[#263b5a] sm:text-base">Parcourez les profils publics sans créer de compte. Connectez-vous seulement si vous souhaitez enregistrer un favori ou envoyer une demande.</p>
          <form onSubmit={event=>{event.preventDefault();setSubmittedTerm(term)}} className="mt-7 grid gap-2 rounded-2xl border border-[#dceaff] bg-white p-3 shadow-[0_18px_30px_rgba(13,94,189,0.12)] sm:grid-cols-[1.3fr_1fr_auto]">
            <label className="flex items-center gap-2 rounded-xl border border-[#e6edf5] bg-[#f7fafd] px-3 py-3 text-[#1f426d]"><Search size={16}/><input value={term} onChange={event=>setTerm(event.target.value)} placeholder="Métier ou compétence" className="w-full bg-transparent text-sm outline-none" aria-label="Rechercher un professionnel"/></label>
            <label className="flex items-center gap-2 rounded-xl border border-[#e6edf5] bg-[#f7fafd] px-3 py-3 text-[#1f426d]"><MapPin size={16}/><select value={neighborhood} onChange={event=>setNeighborhood(event.target.value)} className="w-full bg-transparent text-sm outline-none" aria-label="Filtrer par quartier"><option value="">Tous les quartiers</option>{neighborhoods.map(place=><option key={place}>{place}</option>)}</select></label>
            <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0d5ebd] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#0b4fa5]"><Search size={17}/>Rechercher</button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"><label className="inline-flex items-center gap-2 text-xs font-semibold text-[#24415e]"><input type="checkbox" checked={availableOnly} onChange={event=>setAvailableOnly(event.target.checked)} className="accent-[#0d5ebd]"/>Afficher seulement les professionnels disponibles</label><button type="button" onClick={clientLocation?()=>{setClientLocation(null);setLocationMessage('La localisation a été retirée.');}:locateClient} className="inline-flex items-center gap-1.5 rounded-full border border-[#d7e5f7] bg-white px-3 py-2 text-xs font-bold text-[#174572] hover:bg-[#f7fbff]"><Navigation size={14}/>{clientLocation?'Retirer ma position':'Me localiser'}</button></div>
          {locationMessage&&<p role="status" className="mt-2 text-xs text-[#526575]">{locationMessage}</p>}
        </div>
      </div>
    </section>
    <div className="mx-auto max-w-[1690px] px-4 sm:px-7 lg:px-[4.2%]">
      <section className="py-7" aria-labelledby="live-categories-title">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="live-categories-title" className="border-l-4 border-[#0758d5] pl-3 text-xl font-extrabold text-[#122448]">Métiers disponibles</h2>
          <span className="text-xs font-semibold text-[#71808b]">{categories.length} catégories</span>
        </div>
        <label className="relative block max-w-md">
          <span className="sr-only">Choisir un métier</span>
          <select
            value={categories.some(category => category.name === term) ? term : ''}
            onChange={event => {
              const categoryName = event.target.value;
              setTerm(categoryName);
              setSubmittedTerm(categoryName);
            }}
            className="w-full appearance-none rounded-xl border border-[#d7e2ec] bg-white px-4 py-3 pr-11 text-sm font-bold text-[#34516d] outline-none transition hover:border-[#0d5ebd] focus:border-[#0d5ebd] focus:ring-2 focus:ring-[#0d5ebd]/15"
            aria-label="Choisir un métier"
          >
            <option value="">Tous les métiers</option>
            {categories.map(category => <option key={category.id} value={category.name}>{category.name}</option>)}
          </select>
          <ChevronDown size={17} aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[#71808b]"/>
        </label>
      </section>
      <section id="results" className="pb-10"><div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-serif text-2xl font-extrabold text-[#183451]">Professionnels vérifiés</h2><p className="mt-1 text-xs text-[#778591]">Les fiches vérifiées apparaissent ici. La carte montre uniquement les professionnels qui ont choisi de partager leur position exacte.</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-[#edf4fc] px-3 py-1.5 text-xs font-bold text-[#174572]">{results.length} résultat{results.length===1?'':'s'}</span><button type="button" onClick={()=>setLocation(`/carte?ids=${encodeURIComponent(visibleMapProfessionals.map(pro=>pro.profile_id).join(','))}`)} className="inline-flex items-center gap-2 rounded-full bg-[#183451] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#244d73]"><MapPin size={15}/>Voir sur la carte</button></div></div>
        {actionMessage&&<p role="status" className="mb-4 rounded-lg bg-[#f3f6f7] p-3 text-xs text-[#526575]">{actionMessage}</p>}
        {error&&<p role="alert" className="mb-4 rounded-lg border border-[#f0d8d4] bg-[#fff8f6] p-3 text-sm text-[#9f5145]">Impossible de charger les profils. {error}</p>}
        {loading?<ProfessionalCardsSkeleton/>:results.length===0?<div className="rounded-2xl border border-dashed border-[#cbd5da] bg-white px-5 py-14 text-center"><Search size={22} className="mx-auto text-[#35546d]"/><h3 className="mt-4 font-serif text-lg font-bold text-[#183451]">Aucun profil vérifié pour ces critères</h3><p className="mx-auto mt-1 max-w-md text-sm text-[#74818b]">Les comptes professionnels apparaîtront ici après l’envoi d’une fiche et sa validation par l’administration.</p><Link href="/inscription" className="mt-4 inline-flex rounded-lg bg-[#183451] px-4 py-2.5 text-xs font-bold text-white">Inscrire une activité</Link></div>:<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{results.map(pro=><article key={pro.profile_id} className="relative rounded-2xl border border-[#e4ebf3] bg-white p-5 shadow-[0_5px_16px_rgba(24,52,81,0.07)]"><div className="flex items-start gap-3"><div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#eaf2fb] text-sm font-extrabold text-[#174572]">{mediaByProfessional[pro.profile_id]?.avatar_path?<img src={professionalMediaUrl(mediaByProfessional[pro.profile_id].avatar_path)} alt={`Photo de ${pro.display_name}`} className="h-full w-full object-cover"/>:pro.display_name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><h3 className="truncate text-base font-extrabold text-[#102448]">{pro.display_name}</h3><p className="mt-1 text-xs font-semibold text-[#a57934]">{pro.category_name}</p><p className="mt-1 flex items-center gap-1 text-xs text-[#60738d]"><MapPin size={13}/>{pro.neighborhood || 'Goma'}</p></div><button onClick={()=>void toggleFavorite(pro.profile_id)} aria-label={favoriteIds.includes(pro.profile_id)?'Retirer des favoris':'Ajouter aux favoris'} className={`rounded-full p-2 ${favoriteIds.includes(pro.profile_id)?'text-[#e44962]':'text-[#58708f] hover:text-[#e44962]'}`}><Heart size={18} fill={favoriteIds.includes(pro.profile_id)?'currentColor':'none'}/></button></div><p className="mt-4 line-clamp-3 text-sm leading-5 text-[#526575]">{pro.description}</p><div className="mt-3 flex flex-wrap gap-1.5">{(pro.skills??[]).slice(0,4).map(skill=><span key={skill} className="rounded-full bg-[#eaf2ff] px-2.5 py-1 text-[10px] font-semibold text-[#164b96]">{skill}</span>)}</div><div className="mt-4 flex items-center justify-between border-t border-[#edf1f6] pt-3"><div className="text-xs font-bold text-[#29445c]">{pro.review_count ? `${Number(pro.average_rating).toFixed(1)} · ${pro.review_count} avis` : 'Pas encore d’avis'}</div><Link href={`/professionnels/${pro.profile_id}`} className="rounded-full border border-[#2678ff] px-3 py-2 text-xs font-bold text-[#0758d5] hover:bg-[#0758d5] hover:text-white">Voir le profil</Link></div><div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#e4f7eb] px-2.5 py-1 text-[10px] font-bold text-[#168447]"><span className="h-1.5 w-1.5 rounded-full bg-[#16a05b]"/>{pro.available?'Disponible':'Sur demande'}</div></article>)}</div>}
      </section>
    </div>
  </div>;
}

function ProfessionalPage({ params }: { params: { id: string } }) {
  if (supabase) return <LiveProfessionalPage params={params} />;
  return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Profil indisponible" title="Profil momentanément indisponible" text="Cette fiche est momentanément inaccessible. Réessayez un peu plus tard."/><Link href="/" className="inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Retour à l’accueil</Link></div>;
}

function LiveProfessionalPage({ params }: { params: { id: string } }) {
  const [, setLocation] = useLocation();
  const [professional, setProfessional] = useState<LiveSearchRecord | null>(null);
  const [media, setMedia] = useState<ProfessionalMedia>({avatar_path:null,portfolio_paths:[]});
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState('');
  const [userRole, setUserRole] = useState('');
  const [requestDescription, setRequestDescription] = useState('');
  const [newRequestId, setNewRequestId] = useState('');
  const [neighborhood, setNeighborhood] = useState(neighborhoods[0]);
  const [favorite, setFavorite] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState('');
  const [reportReason, setReportReason] = useState('');
  const [reportMessage, setReportMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      const [{ data: rows, error: searchError }, { data: auth }] = await Promise.all([
        supabase.rpc('search_professionals', { p_query: null, p_latitude: null, p_longitude: null, p_radius_meters: 20000, p_available_only: false, p_neighborhood: null }),
        supabase.auth.getUser(),
      ]);
      if (!active) return;
      if (searchError) setMessage(searchError.message);
      else {
        const found = ((rows ?? []) as LiveSearchRecord[]).find(row => row.profile_id === params.id) ?? null;
        setProfessional(found);
        if (found) {
          const { data: mediaRow, error: mediaError } = await supabase.from('professionals').select('avatar_path, portfolio_paths').eq('profile_id',params.id).maybeSingle();
          if (!active) return;
          if (!mediaError && mediaRow) setMedia({avatar_path:mediaRow.avatar_path,portfolio_paths:mediaRow.portfolio_paths??[]});
        }
      }
      if (auth.user) {
        setUserId(auth.user.id);
        const [{ data: profile }, { data: saved }] = await Promise.all([
          supabase.from('profiles').select('role, neighborhood').eq('id', auth.user.id).maybeSingle(),
          supabase.from('favorites').select('professional_id').eq('client_id', auth.user.id).eq('professional_id', params.id).maybeSingle(),
        ]);
        if (!active) return;
        setUserRole(profile?.role ?? '');
        setNeighborhood(profile?.neighborhood ?? neighborhoods[0]);
        setFavorite(Boolean(saved));
      }
      setLoading(false);
    })().catch(cause => { if (active) { setMessage(cause instanceof Error ? cause.message : 'Impossible de charger ce profil.'); setLoading(false); } });
    return () => { active = false; };
  }, [params.id]);

  const signInFor = (next: string) => setLocation(`/connexion?next=${encodeURIComponent(next)}`);
  const toggleFavorite = async () => {
    if (!supabase || !professional) return;
    if (!userId) { signInFor(`/professionnels/${professional.profile_id}`); return; }
    if (userRole !== 'client') { setMessage('Les favoris sont disponibles depuis un compte client.'); return; }
    const response = favorite
      ? await supabase.from('favorites').delete().eq('client_id', userId).eq('professional_id', professional.profile_id)
      : await supabase.from('favorites').insert({ client_id: userId, professional_id: professional.profile_id });
    if (response.error) setMessage(response.error.message);
    else setFavorite(!favorite);
  };
  const sendRequest = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !professional) return;
    if (!userId) { signInFor(`/professionnels/${professional.profile_id}`); return; }
    if (userRole !== 'client') { setMessage('Pour envoyer une demande, connectez-vous avec un compte client.'); return; }
    if (requestDescription.trim().length < 10) { setMessage('Décrivez votre besoin en au moins 10 caractères.'); return; }
    setSending(true); setMessage('');
    const { data: createdRequest, error: requestError } = await supabase.from('service_requests').insert({
      client_id: userId, professional_id: professional.profile_id,
      description: requestDescription.trim(), neighborhood,
    }).select('id').single();
    if (requestError) setMessage(requestError.message);
    else { setRequestDescription(''); setNewRequestId(createdRequest.id); setMessage('Demande envoyée. Vous pouvez poursuivre la discussion par message.'); }
    setSending(false);
  };
  const sendReport = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !professional) return;
    if (!userId) { signInFor(`/professionnels/${professional.profile_id}`); return; }
    if (reportReason.trim().length < 3) { setReportMessage('Décrivez le motif en au moins 3 caractères.'); return; }
    const { error: reportError } = await supabase.from('reports').insert({ reporter_id: userId, professional_id: professional.profile_id, reason: reportReason.trim().slice(0, 120) });
    setReportMessage(reportError ? reportError.message : 'Signalement transmis à l’administration.');
    if (!reportError) setReportReason('');
  };

  if (loading) return <ProfessionalProfileSkeleton/>;
  if (!professional) return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle title="Profil indisponible" text="Ce profil n’est pas public ou n’a pas encore été validé."/>{message&&<p role="alert" className="mb-4 text-sm text-[#9f5145]">{message}</p>}<Link href="/" className="font-bold text-[#294d6a]">Retour à la recherche</Link></div>;
  return <div className="page-enter min-h-full bg-[#f2f6fd]">
    <div className="mx-auto max-w-[1300px] px-4 py-6 sm:px-7 sm:py-7">
      <Link href="/" className="mb-4 inline-flex items-center gap-2 rounded-full border border-[#dce7f5] bg-white px-4 py-2 text-xs font-bold text-[#315d91] shadow-sm transition hover:bg-[#f8fbff]">
        <ArrowLeft size={15}/>Retour aux professionnels
      </Link>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(320px,.92fr)] xl:gap-5">
        <section className="rounded-[20px] border border-[#d6e2f2] bg-white p-4 shadow-[0_12px_36px_rgba(26,61,105,.10)] sm:p-5 lg:p-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            <div className="relative h-20 w-20 shrink-0 sm:h-24 sm:w-24"><div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#eaf2fb] text-xl font-extrabold text-[#174572] shadow-[0_5px_18px_rgba(24,52,81,.18)]">{media.avatar_path?<img src={professionalMediaUrl(media.avatar_path)} alt={`Photo de ${professional.display_name}`} className="h-full w-full object-cover"/>:professional.display_name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full border-[3px] border-white bg-[#18a96b] text-white"><CheckCircle2 size={15}/></span></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-serif text-2xl font-extrabold tracking-tight text-[#102b55] sm:text-2xl lg:text-[30px]">{professional.display_name}</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#e5f7ea] px-3 py-1.5 text-[10px] font-bold text-[#16804b]"><BadgeCheck size={13}/>Professionnel vérifié</span>
              </div>
              <p className="mt-1 text-base font-bold text-[#0963cf] sm:text-lg">{professional.category_name}</p>
              <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-medium text-[#49617f] sm:text-sm">
                <MapPin size={15} className="shrink-0 text-[#1559af]"/>{professional.neighborhood || 'Goma'} · intervient à {professional.service_area.join(', ') || professional.neighborhood}
              </p>
            </div>
            <button onClick={()=>void toggleFavorite()} className="inline-flex items-center gap-2 rounded-full border border-[#d8e2f0] px-4 py-2.5 text-xs font-bold text-[#183451] transition hover:border-[#0d5ebd] hover:bg-[#f5f9ff]">
              <Heart size={16} fill={favorite?'currentColor':'none'}/>{favorite?'Enregistré':'Enregistrer'}
            </button>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <Metric compact label="Expérience" value={`${professional.experience_years} ans`}/>
            <Metric compact label="Disponibilité" value={professional.available?'Disponible':'Sur demande'}/>
            <Metric compact label="Avis clients" value={professional.review_count?`${Number(professional.average_rating).toFixed(1)}/5 · ${professional.review_count} avis`:'Pas encore d’avis'}/>
          </div>

          <section className="mt-5">
            <h2 className="flex items-center gap-2.5 font-serif text-lg font-extrabold text-[#102b55]"><UserRound size={20} fill="currentColor" className="text-[#0d5ebd]"/>Présentation</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-[#334c6c]">{professional.description}</p>
          </section>
          <section className="mt-5">
            <h2 className="flex items-center gap-2.5 font-serif text-lg font-extrabold text-[#102b55]"><BriefcaseBusiness size={20} className="text-[#0d5ebd]"/>Compétences</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {professional.skills.map(skill=><span key={skill} className="rounded-full bg-[#e8f2ff] px-3 py-1.5 text-xs font-bold text-[#17458e]">{skill}</span>)}
            </div>
          </section>
          {media.portfolio_paths.length>0&&<section className="mt-5">
            <h2 className="flex items-center gap-2.5 font-serif text-lg font-extrabold text-[#102b55]"><BadgeCheck size={20} className="text-[#0d5ebd]"/>Réalisations</h2>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 2xl:grid-cols-4">
              {media.portfolio_paths.map(path=><img key={path} src={professionalMediaUrl(path)} alt={`Réalisation de ${professional.display_name}`} loading="lazy" className="aspect-square w-full rounded-xl border border-[#e1e9f4] object-cover"/>)}
            </div>
          </section>}
          {professional.public_contact_phone&&<a href={`tel:${professional.public_contact_phone}`} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#e2f6e8] px-4 py-2.5 text-sm font-extrabold text-[#11744e] transition hover:bg-[#d3f0dc]"><Phone size={16}/>Appeler {professional.public_contact_phone}</a>}
          <form onSubmit={sendReport} className="mt-6 border-t border-[#edf0f5] pt-4">
            <label className="block text-xs font-bold text-[#667887]">Signaler ce profil<textarea value={reportReason} onChange={event=>setReportReason(event.target.value)} maxLength={120} rows={2} placeholder="Décrivez le problème" className="mt-2 w-full rounded-lg border border-[#dfe5e8] px-3 py-2 text-sm font-normal"/></label>
            <button className="mt-2 text-xs font-bold text-[#9f5145]">Envoyer un signalement</button>
            {reportMessage&&<p role="status" className="mt-2 text-xs text-[#526575]">{reportMessage}</p>}
          </form>
        </section>

        <aside className="h-fit rounded-[20px] border border-[#d6e2f2] bg-white p-4 shadow-[0_12px_36px_rgba(26,61,105,.10)] sm:p-5 lg:sticky lg:top-24">
          <div className="text-[10px] font-extrabold uppercase tracking-[.12em] text-[#c27808]">Prendre contact</div>
          <h2 className="mt-1 font-serif text-xl font-extrabold text-[#102b55]">Décrire votre besoin</h2>
          {userRole!=='client'&&<p className="mt-2 text-xs leading-5 text-[#435a78]">La consultation est publique. Pour envoyer une demande, connectez-vous avec un compte client.</p>}
          <form onSubmit={sendRequest} className="mt-4 space-y-3">
            <label className="block text-sm font-bold text-[#183451]">Votre quartier
              <select value={neighborhood} onChange={event=>setNeighborhood(event.target.value)} className="mt-1.5 w-full rounded-xl border border-[#d8e2f0] bg-white px-3 py-2.5 text-sm font-medium text-[#183451] focus:border-[#0d5ebd] focus:outline-none focus:ring-2 focus:ring-[#0d5ebd]/15">
                {neighborhoods.map(place=><option key={place}>{place}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold text-[#183451]">Votre besoin
              <textarea value={requestDescription} onChange={event=>setRequestDescription(event.target.value)} minLength={10} maxLength={3000} rows={4} required placeholder="Décrivez le travail souhaité…" className="mt-1.5 w-full rounded-xl border border-[#d8e2f0] px-3 py-2.5 text-sm font-normal text-[#183451] placeholder:text-[#899bb5] focus:border-[#0d5ebd] focus:outline-none focus:ring-2 focus:ring-[#0d5ebd]/15"/>
            </label>
            {message&&<p role="status" className="text-xs text-[#526575]">{message}</p>}
            {newRequestId&&<Link href={`/messages?request=${encodeURIComponent(newRequestId)}`} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#0d65e5] bg-white px-3 py-3 text-xs font-extrabold text-[#124994] hover:bg-[#f4f8ff]"><MessageSquare size={16}/>Ouvrir la conversation</Link>}
            <button disabled={sending} className="w-full rounded-xl bg-[#0963d8] py-3 text-sm font-extrabold text-white shadow-[0_5px_14px_rgba(9,99,216,.18)] transition hover:bg-[#0756bc] disabled:opacity-60">{sending?'Envoi…':'Envoyer la demande'}</button>
            {!userId&&<>
              <div className="flex items-center gap-3 py-1 text-xs font-bold text-[#6b7d97] before:h-px before:flex-1 before:bg-[#e2e8f1] after:h-px after:flex-1 after:bg-[#e2e8f1]">ou</div>
              <button type="button" onClick={()=>signInFor(`/professionnels/${professional.profile_id}`)} className="w-full rounded-xl border border-[#80b4f7] bg-white py-2.5 text-xs font-bold text-[#124b9b] transition hover:bg-[#f5f9ff]">Se connecter ou créer un compte client</button>
            </>}
          </form>
        </aside>
      </div>
    </div>
  </div>;
}

function Metric({label,value,compact=false}:{label:string;value:string;compact?:boolean}) { const Icon=label==='Expérience'?CalendarDays:label==='Disponibilité'?UserRound:Star;return <div className={`rounded-2xl bg-[#f0f5ff] ${compact?'p-3':'p-4'}`}><div className="flex items-center gap-2 text-[#0d5ebd]"><Icon size={18} className={label==='Avis clients'?'fill-[#f3aa0b] text-[#f3aa0b]':''}/><div className="text-[9px] font-extrabold uppercase tracking-wider text-[#667d9e]">{label}</div></div><div className={`${compact?'mt-1':'mt-2'} text-sm font-extrabold text-[#183451]`}>{value}</div></div>; }

function AdminAccessUnavailable() {
  const [status, setStatus] = useState<'checking' | 'signed-out' | 'authorized' | 'unconfigured'>('checking');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const verifyAdmin = async (userId: string) => {
    if (!supabase) return;
    const { data, error: roleError } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .single();

    if (roleError || data?.role !== 'admin') {
      await supabase.auth.signOut();
      setStatus('signed-out');
      setError('Ce compte ne possède pas le rôle administrateur.');
      return;
    }

    setError('');
    setStatus('authorized');
  };

  useEffect(() => {
    if (!supabase) {
      setStatus('unconfigured');
      return;
    }

    let active = true;
    void supabase.auth.getUser().then(({ data, error: authError }) => {
      if (!active) return;
      if (authError || !data.user) {
        setStatus('signed-out');
        return;
      }
      void verifyAdmin(data.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT' && active) setStatus('signed-out');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setError('');
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError || !data.user) {
      setError('Connexion impossible. Vérifiez vos identifiants.');
      return;
    }
    await verifyAdmin(data.user.id);
  };

  const signOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setStatus('signed-out');
  };

  if (status === 'checking') {
    return <div className="mx-auto max-w-3xl px-5 py-16 text-sm text-[#647384]">Vérification de votre accès…</div>;
  }

  if (status === 'authorized') {
    return <><div className="mx-auto flex max-w-[1240px] justify-end px-4 pt-6 sm:px-7"><button onClick={signOut} className="rounded-lg border border-[#dfe5e8] bg-white px-3 py-2 text-xs font-bold text-[#405268]">Se déconnecter</button></div><LiveAdminPage /></>;
  }

  const configured = status !== 'unconfigured';
  return <div className="page-enter mx-auto max-w-3xl px-5 py-16 sm:px-7">
    <PageTitle eyebrow="Accès protégé" title="Espace administrateur" text="Connectez-vous avec le compte auquel le rôle administrateur a été attribué." />
    {!configured && <div className="mb-6"><InfoNote>L’espace administrateur est momentanément indisponible. Réessayez plus tard ou contactez l’assistance.</InfoNote></div>}
    {configured && <form onSubmit={signIn} className="mb-6 max-w-md space-y-4 rounded-2xl border border-[#e0e6e8] bg-white p-6 shadow-sm">
      <label className="block text-xs font-bold text-[#506273]">Adresse e-mail<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal" /></label>
      <label className="block text-xs font-bold text-[#506273]">Mot de passe<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal" /></label>
      {error && <p role="alert" className="text-sm text-[#a34436]">{error}</p>}
      <button className="w-full rounded-lg bg-[#183451] py-3 text-sm font-bold text-white">Se connecter</button>
    </form>}
    <Link href="/" className="inline-flex rounded-lg bg-[#183451] px-4 py-2.5 text-sm font-bold text-white">Retour à l’accueil</Link>
  </div>;
}

function authErrorMessage(error: unknown, action: 'signup' | 'signin') {
  if (typeof error !== 'object' || error === null) return 'Une erreur est survenue. Réessayez.';

  const status = 'status' in error && typeof error.status === 'number' ? error.status : undefined;
  const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
  const message = 'message' in error && typeof error.message === 'string' ? error.message : '';

  if (status === 429) {
    return 'Trop de tentatives pour le moment. Attendez quelques minutes avant de réessayer.';
  }
  if (action === 'signin' && (code === 'email_not_confirmed' || /email not confirmed/i.test(message))) {
    return 'Votre adresse e-mail n’est pas encore confirmée. Consultez votre boîte de réception puis réessayez.';
  }
  if (action === 'signin' && (code === 'invalid_credentials' || /invalid login credentials/i.test(message))) {
    return 'Adresse e-mail ou mot de passe incorrect. Vérifiez vos informations et réessayez.';
  }

  return message || 'Une erreur est survenue. Réessayez.';
}

function isMissingAuthSession(error: unknown) {
  return typeof error === 'object' && error !== null && 'message' in error
    && typeof error.message === 'string' && /auth session missing/i.test(error.message);
}

function accountHome(role: string) {
  return role === 'professional' ? '/espace/pro' : role === 'admin' ? '/admin' : '/espace/client';
}

async function ensureAccountProfile(user: { id: string; email?: string; user_metadata?: Record<string, unknown> }) {
  if (!supabase) throw new Error('Le service de compte est momentanément indisponible.');
  const { data: existing, error: readError } = await supabase.from('profiles').select('display_name, role, neighborhood').eq('id', user.id).maybeSingle();
  if (readError) throw readError;
  if (existing) return existing;

  const role = user.user_metadata?.role === 'professional' ? 'professional' : 'client';
  const metadataName = typeof user.user_metadata?.display_name === 'string' ? user.user_metadata.display_name.trim() : '';
  const displayName = metadataName || user.email?.split('@')[0] || 'Nouveau membre';
  const { data: created, error: insertError } = await supabase.from('profiles')
    .insert({ id: user.id, display_name: displayName.slice(0, 100), role })
    .select('display_name, role, neighborhood')
    .single();
  if (!insertError && created) return created;

  // A signup trigger can create the row at the same time; re-read before reporting failure.
  const { data: raced, error: retryError } = await supabase.from('profiles').select('display_name, role, neighborhood').eq('id', user.id).maybeSingle();
  if (!retryError && raced) return raced;
  throw insertError ?? retryError ?? new Error('Impossible de créer le profil du compte.');
}

function requestedDestination() {
  const next = new URLSearchParams(window.location.search).get('next');
  return next?.startsWith('/') && !next.startsWith('//') ? next : null;
}

function AuthCallbackPage() {
  const [, setLocation] = useLocation();
  const [message, setMessage] = useState('Confirmation de votre adresse…');
  const [recovery, setRecovery] = useState(false);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!supabase) { setMessage('Le service de compte est momentanément indisponible.'); return; }
    let active = true;
    const isRecovery = new URLSearchParams(window.location.search).get('mode') === 'recovery';
    setRecovery(isRecovery);
    void (async () => {
      const { data, error } = await supabase.auth.getUser();
      if (error || !data.user) {
        if (active) setMessage(isRecovery ? 'Ce lien de récupération est invalide ou expiré. Demandez-en un nouveau depuis la page de connexion.' : 'La confirmation n’a pas ouvert de session. Réessayez depuis le lien reçu par courriel ou connectez-vous.');
        return;
      }
      if (isRecovery) { if (active) { setRecoveryReady(true); setMessage('Choisissez un nouveau mot de passe pour votre compte.'); } return; }
      let profile: { role: string };
      try { profile = await ensureAccountProfile(data.user); }
      catch (profileError) { if (active) setMessage(profileError instanceof Error ? profileError.message : 'Impossible de charger votre profil.'); return; }
      if (active) setLocation(requestedDestination() ?? accountHome(profile.role));
    })();
    return () => { active = false; };
  }, [setLocation]);
  const updatePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) { setMessage(authErrorMessage(error, 'signin')); setBusy(false); return; }
    if (data.user) {
      try {
        const profile = await ensureAccountProfile(data.user);
        setLocation(accountHome(profile.role));
        return;
      } catch (profileError) { setMessage(profileError instanceof Error ? profileError.message : 'Mot de passe modifié. Reconnectez-vous pour ouvrir votre espace.'); }
    }
    setBusy(false);
  };
  if (recovery && recoveryReady) return <div className="mx-auto max-w-[520px] px-5 py-12"><PageTitle eyebrow="Récupération du compte" title="Choisir un nouveau mot de passe" text={message}/><form onSubmit={updatePassword} className="space-y-4 rounded-2xl border border-[#e0e6e8] bg-white p-6 shadow-sm"><label className="block text-xs font-bold text-[#506273]">Nouveau mot de passe<input type="password" autoComplete="new-password" minLength={6} required value={newPassword} onChange={event=>setNewPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label><button disabled={busy} className="w-full rounded-lg bg-[#183451] py-3 text-sm font-bold text-white disabled:opacity-60">{busy?'Enregistrement…':'Enregistrer le mot de passe'}</button></form><Link href="/connexion" className="mt-4 inline-flex text-sm font-bold text-[#0d5ebd]">Retour à la connexion</Link></div>;
  if (recovery) return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Récupération du compte" title="Lien à renouveler" text={message}/><Link href="/connexion" className="inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Demander un nouveau lien</Link></div>;
  return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Compte sécurisé" title="Ouverture de votre espace" text={message}/><Link href="/connexion" className="text-sm font-bold text-[#0d5ebd]">Aller à la connexion</Link></div>;
}

function AuthPage() {
  const [location, setLocation] = useLocation();
  const signup=location.split('?')[0]==='/inscription';
  const [email,setEmail]=useState(''); const [password,setPassword]=useState(''); const [passwordVisible,setPasswordVisible]=useState(false); const [name,setName]=useState('');
  const [role,setRole]=useState<'client'|'professional'>('client'); const [message,setMessage]=useState('');
  const [sessionProfileError,setSessionProfileError]=useState(''); const [sessionEmail,setSessionEmail]=useState('');
  const [canResendConfirmation,setCanResendConfirmation]=useState(false);
  const [busy,setBusy]=useState(false);
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getUser().then(async ({ data, error }) => {
      if (!active || error || !data.user) return;
      setSessionEmail(data.user.email ?? '');
      try {
        const profile = await ensureAccountProfile(data.user);
        if (active) setLocation(requestedDestination() ?? accountHome(profile.role));
      } catch (error) {
        if (active) setSessionProfileError(error instanceof Error ? error.message : 'Impossible de charger le profil associé à cette session.');
      }
    });
    return () => { active = false; };
  }, [setLocation]);
  const submit=async(e:FormEvent)=>{
    e.preventDefault(); setMessage(''); setCanResendConfirmation(false);
    if(!supabase){setMessage('Le service de compte est momentanément indisponible. Réessayez plus tard.');return;}
    setBusy(true);
    try {
      if(signup){
        const next = requestedDestination();
        const emailRedirectTo = `${window.location.origin}/auth/callback${next?`?next=${encodeURIComponent(next)}`:''}`;
        const {data,error}=await supabase.auth.signUp({email,password,options:{emailRedirectTo,data:{display_name:name.trim(),role}}});
        if(error) throw error;
        if (!data.session && data.user?.identities?.length === 0) {
          setCanResendConfirmation(true);
          setMessage('Un compte existe déjà avec cette adresse e-mail. Connectez-vous avec votre mot de passe, ou demandez la récupération du mot de passe depuis la page de connexion.');
          return;
        }
        if (data.session) {
          const profile = await ensureAccountProfile(data.user!);
          setLocation(next ?? accountHome(profile.role));
        } else {
          setCanResendConfirmation(true);
          setMessage('Compte créé. Confirmez votre adresse dans le courriel reçu ; vous serez ensuite dirigé automatiquement vers votre espace.');
        }
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email,password});
        if(error) throw error;
        const profile=await ensureAccountProfile(data.user);
        setLocation(requestedDestination() ?? accountHome(profile.role));
      }
    } catch(error) { setMessage(authErrorMessage(error, signup ? 'signup' : 'signin')); }
    finally {setBusy(false);}
  };
  const sendRecovery = async () => {
    if (!supabase) return;
    if (!email.trim()) { setMessage('Saisissez votre adresse e-mail pour recevoir le lien de récupération.'); return; }
    setBusy(true); setMessage('');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/auth/callback?mode=recovery` });
    setMessage(error ? authErrorMessage(error, 'signin') : 'Si un compte existe pour cette adresse, un lien de récupération vient de lui être envoyé. Vérifiez aussi vos courriers indésirables.');
    setBusy(false);
  };
  const resendConfirmation = async () => {
    if (!supabase || !email.trim()) return;
    setBusy(true); setMessage('');
    const next = requestedDestination();
    const emailRedirectTo = `${window.location.origin}/auth/callback${next?`?next=${encodeURIComponent(next)}`:''}`;
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo } });
    setMessage(error ? authErrorMessage(error, 'signup') : 'Si cette adresse attend une confirmation, un nouveau lien vient de lui être envoyé. Vérifiez aussi vos courriers indésirables.');
    setBusy(false);
  };
  if (sessionProfileError) return <div className="mx-auto max-w-[520px] px-5 py-12"><PageTitle eyebrow="Session active" title="Vous êtes déjà connecté" text={`La session de ${sessionEmail || 'votre compte'} est ouverte, mais le profil n’a pas pu être chargé. ${sessionProfileError}`}/><div className="mt-5 grid gap-3"><button onClick={()=>window.location.reload()} className="w-full rounded-lg bg-[#183451] py-3 text-sm font-bold text-white">Réessayer le chargement</button><button onClick={async()=>{if(!supabase)return;const {error}=await supabase.auth.signOut();if(error)setSessionProfileError(error.message);else setSessionProfileError('')}} className="w-full rounded-lg border border-[#dfe5e8] bg-white py-3 text-sm font-bold text-[#405268]">Se déconnecter</button><Link href="/" className="text-center text-sm font-bold text-[#0d5ebd]">Retour à l’accueil</Link></div></div>;
  return <div className="mx-auto flex min-h-[calc(100dvh-48px)] max-w-[520px] items-center justify-center px-5 py-10 sm:px-7 xl:min-h-[calc(100dvh-60px)]">
    <form onSubmit={submit} className="w-full rounded-2xl border border-[#e0e6e8] bg-white p-6 shadow-[0_16px_40px_rgba(24,52,81,0.08)] sm:p-8"><div className="mb-5"><div className="text-[10px] font-extrabold uppercase tracking-[.15em] text-[#a57934]">{signup?'Créer un compte':'Connexion'}</div><h1 className="mt-1 font-serif text-2xl font-extrabold text-[#183451]">{signup?'Rejoindre KaziGoma':'Accéder à mon compte'}</h1></div>
      {signup&&<><label className="mb-4 block text-xs font-bold text-[#506273]">Nom complet<input autoComplete="name" value={name} onChange={e=>setName(e.target.value)} maxLength={100} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal" required/></label><label className="mb-4 block text-xs font-bold text-[#506273]">Je suis<select value={role} onChange={e=>setRole(e.target.value as 'client'|'professional')} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] bg-white px-3 py-3 text-sm font-normal"><option value="client">Un client</option><option value="professional">Un professionnel</option></select></label></>}
      <label className="mb-4 block text-xs font-bold text-[#506273]">Adresse e-mail<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="vous@exemple.com" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal" required/></label>
      <label className="mb-4 block text-xs font-bold text-[#506273]">Mot de passe<div className="relative mt-1.5"><input type={passwordVisible?'text':'password'} autoComplete={signup?'new-password':'current-password'} minLength={6} value={password} onChange={e=>setPassword(e.target.value)} placeholder="6 caractères minimum" className="w-full rounded-lg border border-[#dfe5e8] px-3 py-3 pr-11 text-sm font-normal" required/><button type="button" onClick={()=>setPasswordVisible(visible=>!visible)} aria-label={passwordVisible?'Masquer le mot de passe':'Afficher le mot de passe'} aria-pressed={passwordVisible} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-[#60738d] hover:text-[#0d5ebd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0d5ebd]">{passwordVisible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div></label>
      {message&&<p role="status" className="mb-3 rounded-lg bg-[#f3f6f7] p-3 text-xs leading-5 text-[#526575]">{message}</p>}
      {canResendConfirmation&&<button type="button" disabled={busy} onClick={()=>void resendConfirmation()} className="mb-2 w-full rounded-lg border border-[#dfe5e8] bg-white py-2.5 text-xs font-bold text-[#405268] disabled:opacity-60">Renvoyer le courriel de confirmation</button>}
      <button disabled={busy} className="mt-2 w-full rounded-lg bg-[#183451] py-3 text-sm font-bold text-white disabled:opacity-60" data-testid="button-auth">{busy?'Patientez…':signup?'Créer mon compte':'Se connecter'}</button>
      {!signup&&<button type="button" disabled={busy} onClick={()=>void sendRecovery()} className="mt-3 w-full text-xs font-bold text-[#0d5ebd] disabled:opacity-60">Mot de passe oublié ? Recevoir un lien de récupération</button>}
      <div className="mt-5 border-t border-[#edf0f1] pt-4 text-center text-xs text-[#74828c]">{signup?'Déjà un compte ?':'Vous n’avez pas encore de compte ?'} <Link href={`${signup?'/connexion':'/inscription'}${requestedDestination()?`?next=${encodeURIComponent(requestedDestination()!)}`:''}`} className="font-bold text-[#284b68]">{signup?'Se connecter':'Créer mon compte'}</Link></div>
    </form>
  </div>;
}

function ClientSpace() {
  if (supabase) return <LiveClientSpace />;
  return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Configuration requise" title="Espace client indisponible" text="Le service de compte est momentanément indisponible."/><InfoNote>Réessayez un peu plus tard pour accéder à votre compte.</InfoNote></div>;
}

function LiveClientSpace() {
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [tab, setTab] = useState<'requests' | 'favorites'>('requests');
  const [requests, setRequests] = useState<{ id: string; professional_id: string; description: string; neighborhood: string | null; status: string; created_at: string }[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [professionals, setProfessionals] = useState<LiveSearchRecord[]>([]);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;
        if (!auth.user) return;
        const [profile, { data: requestRows, error: requestError }, { data: favoriteRows, error: favoriteError }, { data: professionalRows, error: professionalError }] = await Promise.all([
          ensureAccountProfile(auth.user),
          supabase.from('service_requests').select('id, professional_id, description, neighborhood, status, created_at').eq('client_id', auth.user.id).order('created_at', { ascending: false }),
          supabase.from('favorites').select('professional_id').eq('client_id', auth.user.id),
          supabase.rpc('search_professionals', { p_query: null, p_latitude: null, p_longitude: null, p_radius_meters: 20000, p_available_only: false, p_neighborhood: null }),
        ]);
        if (requestError) throw requestError;
        if (favoriteError) throw favoriteError;
        if (professionalError) throw professionalError;
        if (!active) return;
        setEmail(auth.user.email ?? '');
        setName(profile.display_name);
        setRole(profile.role);
        setRequests(requestRows ?? []);
        setFavoriteIds((favoriteRows ?? []).map(row=>row.professional_id));
        setProfessionals((professionalRows ?? []) as LiveSearchRecord[]);
      } catch (cause) {
        if (active) setError(authErrorMessage(cause, 'signin'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);
  if (loading) return <AccountWorkspaceSkeleton/>;
  if (!email) return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Espace client" title="Connectez-vous pour continuer" text="La consultation des professionnels reste publique. Connectez-vous ou créez un compte client pour suivre vos demandes et favoris."/><div className="flex flex-wrap gap-3"><Link href="/connexion?next=%2Fespace%2Fclient" className="inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Se connecter</Link><Link href="/inscription?next=%2Fespace%2Fclient" className="inline-flex rounded-lg border border-[#dfe5e8] bg-white px-4 py-3 text-sm font-bold text-[#405268]">Créer un compte client</Link></div>{error&&<p role="alert" className="mt-3 text-sm text-[#a34436]">{error}</p>}</div>;
  if (role !== 'client') return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Compte vérifié" title={`Bonjour, ${name}`} text={`Ce compte est enregistré comme ${role === 'professional' ? 'professionnel' : 'administrateur'}, pas comme client.`}/><Link href={accountHome(role)} className="inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Ouvrir mon espace</Link></div>;
  const roleLabel = 'Client';
  const professionalById = new Map(professionals.map(pro=>[pro.profile_id,pro]));
  const clientRequests = requests.filter(request=>request.status!=='cancelled');
  const savedProfessionals = favoriteIds.map(id=>professionalById.get(id)).filter((pro):pro is LiveSearchRecord=>Boolean(pro));
  const cancelRequest = async (id: string) => {
    if (!supabase) return;
    const { error: cancelError } = await supabase.from('service_requests').update({status:'cancelled'}).eq('id',id);
    if (cancelError) setError(cancelError.message);
    else setRequests(current=>current.map(request=>request.id===id?{...request,status:'cancelled'}:request));
  };
  const removeFavorite = async (id: string) => {
    if (!supabase) return;
    const { error: removeError } = await supabase.from('favorites').delete().eq('professional_id',id);
    if (removeError) setError(removeError.message);
    else setFavoriteIds(current=>current.filter(value=>value!==id));
  };
  return <div className="page-enter mx-auto max-w-[1060px] px-4 py-10 sm:px-7"><PageTitle eyebrow="Espace client · compte réel" title={`Bonjour, ${name}`} text="Retrouvez vos demandes envoyées et les professionnels enregistrés."/>
    <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-[#cfe4d4] bg-[#f5fbf6] px-4 py-3 text-xs"><span className="rounded-full bg-[#e4f3e7] px-2.5 py-1 font-extrabold text-[#327044]">Compte {roleLabel} réel</span><span className="font-semibold text-[#29445c]">{email}</span></div>
    <div role="tablist" aria-label="Espace client" className="mb-5 flex gap-2 border-b border-[#dfe5e8]"><button role="tab" aria-selected={tab==='requests'} onClick={()=>setTab('requests')} className={`border-b-2 px-3 py-3 text-sm font-bold ${tab==='requests'?'border-[#183451] text-[#183451]':'border-transparent text-[#76838d]'}`}>Mes demandes ({clientRequests.length})</button><button role="tab" aria-selected={tab==='favorites'} onClick={()=>setTab('favorites')} className={`border-b-2 px-3 py-3 text-sm font-bold ${tab==='favorites'?'border-[#183451] text-[#183451]':'border-transparent text-[#76838d]'}`}>Mes favoris ({favoriteIds.length})</button></div>
    {error&&<p role="alert" className="mb-4 rounded-lg bg-[#fff8f6] p-3 text-sm text-[#9f5145]">{error}</p>}
    {tab==='requests'?clientRequests.length?<div className="space-y-3">{clientRequests.map(request=>{const pro=professionalById.get(request.professional_id);return <article key={request.id} className="rounded-xl border border-[#e0e6e8] bg-white p-4 sm:flex sm:items-center sm:justify-between"><div><div className="flex items-center gap-2"><h3 className="font-bold text-[#24425c]">{pro?.display_name??'Professionnel'}</h3><StatusPill status={request.status==='pending'?'En attente':request.status==='accepted'?'Acceptée':request.status==='in_progress'?'En cours':request.status==='completed'?'Terminée':request.status==='declined'?'Refusée':'Annulée'}/></div><p className="mt-1 text-xs text-[#778590]">{pro?.category_name??''} · {request.neighborhood??'Quartier non précisé'} · {new Date(request.created_at).toLocaleDateString('fr-FR')}</p><p className="mt-2 text-sm text-[#5f707d]">{request.description}</p></div><div className="mt-3 flex items-center gap-3 sm:mt-0"><Link href={`/messages?request=${encodeURIComponent(request.id)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-[#edf4fc] px-3 py-2 text-xs font-bold text-[#174572]"><MessageSquare size={14}/>Messages</Link>{['pending','accepted'].includes(request.status)&&<button onClick={()=>void cancelRequest(request.id)} className="text-xs font-bold text-[#9b5144]">Annuler la demande</button>}</div></article>})}</div>:<EmptyState title="Aucune demande envoyée" text="Parcourez les professionnels vérifiés et envoyez une demande depuis leur fiche." href="/" action="Trouver un professionnel"/>:
    savedProfessionals.length?<div className="grid gap-3 sm:grid-cols-2">{savedProfessionals.map(pro=><article key={pro.profile_id} className="flex items-center gap-3 rounded-xl border border-[#e0e6e8] bg-white p-4"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eaf2fb] text-sm font-extrabold text-[#174572]">{pro.display_name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><div className="min-w-0 flex-1"><h3 className="truncate font-bold text-[#24425c]">{pro.display_name}</h3><p className="text-xs text-[#778590]">{pro.category_name} · {pro.neighborhood}</p></div><Link href={`/professionnels/${pro.profile_id}`} className="text-xs font-bold text-[#365873]">Profil</Link><button onClick={()=>void removeFavorite(pro.profile_id)} aria-label="Retirer des favoris" className="p-2 text-[#a45f4d]"><X size={16}/></button></article>)}</div>:<EmptyState title="Aucun professionnel enregistré" text="Enregistrez les profils qui vous intéressent pour les retrouver ici." href="/" action="Explorer les professionnels"/>}
  </div>;
}

function EmptyState({title,text,href,action}:{title:string;text:string;href:string;action:string}) { return <div className="rounded-xl border border-dashed border-[#d4dde0] px-5 py-10 text-center"><p className="text-sm font-bold text-[#476075]">{title}</p><p className="mx-auto mt-1 max-w-md text-xs leading-5 text-[#87939b]">{text}</p><Link href={href} className="mt-4 inline-flex rounded-lg bg-[#183451] px-4 py-2.5 text-xs font-bold text-white">{action}</Link></div>; }

function StatusPill({status}:{status:string}) { const style=status==='Terminée'?'bg-[#edf4ef] text-[#42674d]':status==='Refusée'?'bg-[#f9eeec] text-[#9f5145]':status==='En cours'?'bg-[#eef2f6] text-[#4a6279]':'bg-[#fff4df] text-[#8c672a]';return <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${style}`}>{status}</span>; }
function professionalRequestTransitions(status: string) { return status==='pending'?[['accepted','Accepter'],['declined','Refuser']]:status==='accepted'?[['in_progress','Démarrer']]:status==='in_progress'?[['completed','Terminer']]:[] as string[][]; }

function ProSpace() {
  if (supabase) return <LiveProSpace />;
  return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Configuration requise" title="Espace professionnel indisponible" text="L’espace professionnel est momentanément indisponible. Réessayez un peu plus tard."/><InfoNote>Votre fiche ne peut pas être enregistrée pour le moment. Réessayez plus tard.</InfoNote></div>;
}

type ProfessionalFormState = {
  displayName: string;
  neighborhood: string;
  categoryId: string;
  description: string;
  experienceYears: string;
  available: boolean;
  serviceArea: string;
  phone: string;
  latitude: string;
  longitude: string;
  shareExactLocation: boolean;
};

const emptyProfessionalForm: ProfessionalFormState = {
  displayName: '', neighborhood: neighborhoods[0], categoryId: '', description: '',
  experienceYears: '0', available: false, serviceArea: '', phone: '',
  latitude: '', longitude: '', shareExactLocation: false,
};

function LiveProSpace() {
  const [, setLocation] = useLocation();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [userId, setUserId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [role, setRole] = useState('');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);
  const [skillOptions, setSkillOptions] = useState<{ id: string; name: string }[]>([]);
  const [selectedSkillIds, setSelectedSkillIds] = useState<string[]>([]);
  const [avatarPath, setAvatarPath] = useState<string | null>(null);
  const [portfolioPaths, setPortfolioPaths] = useState<string[]>([]);
  const [pendingMediaRemoval, setPendingMediaRemoval] = useState<string[]>([]);
  const [mediaMessage, setMediaMessage] = useState('');
  const [requests, setRequests] = useState<{ id: string; client_id: string; description: string; neighborhood: string | null; status: string; created_at: string; client: { display_name: string }[] }[]>([]);
  const [form, setForm] = useState<ProfessionalFormState>(emptyProfessionalForm);
  const [status, setStatus] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void (async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError && !isMissingAuthSession(authError)) throw authError;
        if (!auth.user) { if (active) setLoading(false); return; }
        if (active) { setHasSession(true); setUserEmail(auth.user.email ?? ''); }
        const [profile, { data: categoryRows, error: categoryError }, { data: requestRows, error: requestError }] = await Promise.all([
          ensureAccountProfile(auth.user),
          supabase.from('categories').select('id, name').order('name'),
          supabase.from('service_requests').select('id, client_id, description, neighborhood, status, created_at, client:profiles!service_requests_client_id_fkey(display_name)').eq('professional_id', auth.user.id).order('created_at', { ascending: false }),
        ]);
        if (categoryError) throw categoryError;
        if (requestError) throw requestError;
        const { data: professional, error: professionalError } = await supabase
          .from('professionals')
          .select('category_id, description, experience_years, available, service_area, public_contact_phone, status, avatar_path, portfolio_paths')
          .eq('profile_id', auth.user.id)
          .maybeSingle();
        if (professionalError) throw professionalError;
        const { data: skillRows, error: skillError } = await supabase.from('professional_skills').select('skill_id').eq('professional_id', auth.user.id);
        if (skillError) throw skillError;
        if (!active) return;
        setUserId(auth.user.id);
        setUserEmail(auth.user.email ?? '');
        setRole(profile.role);
        setCategories(categoryRows ?? []);
        setRequests((requestRows ?? []) as unknown as typeof requests);
        setSelectedSkillIds((skillRows ?? []).map(row=>row.skill_id));
        if (professional) {
          setStatus(professional.status);
          setAvatarPath(professional.avatar_path);
          setPortfolioPaths(professional.portfolio_paths ?? []);
          setForm({
            displayName: profile.display_name ?? '', neighborhood: profile.neighborhood ?? neighborhoods[0],
            categoryId: professional.category_id, description: professional.description ?? '',
            experienceYears: String(professional.experience_years ?? 0),
            available: Boolean(professional.available), serviceArea: (professional.service_area ?? []).join(', '),
            phone: professional.public_contact_phone ?? '',
            latitude: '', longitude: '', shareExactLocation: false,
          });
          const { data: locationRows } = await supabase.rpc('my_professional_location');
          const savedLocation = (locationRows ?? [])[0] as {latitude:number|null;longitude:number|null;share_exact_location:boolean} | undefined;
          if (active && savedLocation) setForm(current=>({...current,
            latitude: savedLocation.latitude == null ? '' : String(savedLocation.latitude),
            longitude: savedLocation.longitude == null ? '' : String(savedLocation.longitude),
            shareExactLocation: Boolean(savedLocation.share_exact_location),
          }));
        } else {
          setForm(current => ({ ...current, displayName: profile.display_name ?? '', neighborhood: profile.neighborhood ?? neighborhoods[0] }));
        }
      } catch (error) {
        if (active) setMessage(authErrorMessage(error, 'signin'));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase || !form.categoryId) { setSkillOptions([]); return; }
    let active = true;
    void supabase.from('skills').select('id, name').eq('category_id', form.categoryId).order('name').then(({data,error})=>{
      if (!active) return;
      if (error) { setMessage(error.message); return; }
      const options = data ?? [];
      setSkillOptions(options);
      const optionIds = new Set(options.map(skill=>skill.id));
      setSelectedSkillIds(current=>current.filter(id=>optionIds.has(id)));
    });
    return ()=>{ active=false; };
  }, [form.categoryId]);

  useEffect(() => {
    if (loading || window.location.hash !== '#demandes') return;
    const scrollTimer = window.setTimeout(() => document.getElementById('demandes')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
    return () => window.clearTimeout(scrollTimer);
  }, [loading]);

  const updateForm = <K extends keyof ProfessionalFormState>(key: K, value: ProfessionalFormState[K]) => {
    setForm(current => ({ ...current, [key]: value }));
  };

  const captureProfessionalLocation = () => {
    if (!navigator.geolocation) { setMessage('La géolocalisation n’est pas disponible sur cet appareil.'); return; }
    setMessage('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition(position=>{
      updateForm('latitude',position.coords.latitude.toFixed(6));
      updateForm('longitude',position.coords.longitude.toFixed(6));
      setMessage('Position récupérée. Cliquez sur « Enregistrer ma fiche » pour la sauvegarder.');
    },error=>setMessage(error.code===error.PERMISSION_DENIED
      ? 'Autorisez la localisation dans votre navigateur, puis réessayez.'
      : 'Position indisponible. Vérifiez que la localisation est activée sur votre appareil, puis réessayez.'),
    {enableHighAccuracy:true,timeout:12000,maximumAge:0});
  };

  const saveProfessional = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase || !userId) return;
    setMessage('');
    if (!form.categoryId) { setMessage('Choisissez un métier dans la liste.'); return; }
    if (form.description.trim().length < 20) { setMessage('Ajoutez une présentation d’au moins 20 caractères.'); return; }
    const years = Number(form.experienceYears);
    if (!Number.isInteger(years) || years < 0 || years > 80) { setMessage('Indiquez une expérience comprise entre 0 et 80 ans.'); return; }
    const latitude = form.latitude.trim() ? Number(form.latitude) : null;
    const longitude = form.longitude.trim() ? Number(form.longitude) : null;
    if ((latitude === null) !== (longitude === null) || (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || longitude === null || !Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
      setMessage('Vérifiez les coordonnées GPS : latitude entre -90 et 90, longitude entre -180 et 180.');
      return;
    }
    const serviceArea = [...new Set(form.serviceArea.split(',').map(area => area.trim()).filter(Boolean))];
    setSaving(true);
    try {
      const { error: profileError } = await supabase.from('profiles').update({
        display_name: form.displayName.trim(), neighborhood: form.neighborhood,
      }).eq('id', userId);
      if (profileError) throw profileError;
      const professionalValues = {
        profile_id: userId, category_id: form.categoryId, description: form.description.trim(),
        experience_years: years, available: form.available,
        service_area: serviceArea, public_contact_phone: form.phone.trim() || null,
        avatar_path: avatarPath, portfolio_paths: portfolioPaths,
      };
      const write = status
        ? await supabase.from('professionals').update({
          ...professionalValues,
          ...(status === 'rejected' ? { status: 'pending', verified_at: null, moderation_reason: null } : {}),
        }).eq('profile_id', userId)
        : await supabase.from('professionals').insert(professionalValues);
      if (write.error) throw write.error;
      const { error: locationError } = await supabase.rpc('set_my_professional_location', {
        p_latitude: latitude,
        p_longitude: longitude,
        p_share_exact_location: latitude !== null && form.shareExactLocation,
      });
      if (locationError) throw locationError;
      const { error: clearSkillsError } = await supabase.from('professional_skills').delete().eq('professional_id', userId);
      if (clearSkillsError) throw clearSkillsError;
      if (selectedSkillIds.length) {
        const { error: skillsError } = await supabase.from('professional_skills').insert(selectedSkillIds.map(skill_id=>({professional_id:userId,skill_id})));
        if (skillsError) throw skillsError;
      }
      if (pendingMediaRemoval.length) {
        const { error: removalError } = await supabase.storage.from('professional-media').remove(pendingMediaRemoval);
        if (removalError) setMediaMessage(`La fiche est enregistrée, mais certaines anciennes photos n’ont pas été supprimées : ${removalError.message}`);
        else setPendingMediaRemoval([]);
      }
      const nextStatus = status === 'rejected' ? 'pending' : status ?? 'pending';
      setStatus(nextStatus);
      setMessage(status === 'verified'
        ? 'Votre fiche et vos photos ont été mises à jour dans votre profil public.'
        : status === 'suspended'
          ? 'Vos modifications sont enregistrées. Votre fiche reste suspendue jusqu’à sa réactivation par l’administration.'
          : status === 'rejected'
            ? 'Votre fiche corrigée a été renvoyée à l’administration pour examen.'
            : 'Votre fiche professionnelle est enregistrée. Elle sera visible après validation par l’administration.');
    } catch (error) {
      setMessage(authErrorMessage(error, 'signup'));
    } finally {
      setSaving(false);
    }
  };

  const uploadProfessionalMedia = async (files: FileList | File | null, kind: 'avatar' | 'portfolio') => {
    if (!supabase || !userId || !files) return;
    const selected = files instanceof File ? [files] : Array.from(files);
    const remaining = kind==='portfolio' ? 6-portfolioPaths.length : 1;
    if (!selected.length) return;
    if (kind==='portfolio' && selected.length>remaining) { setMediaMessage('Vous pouvez afficher jusqu’à 6 réalisations.'); return; }
    if (selected.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2_097_152)) { setMediaMessage('Choisissez des images PNG, JPEG ou WebP de 2 Mo maximum chacune.'); return; }
    setMediaMessage('Téléversement des images…');
    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        const extension = file.type==='image/jpeg'?'jpg':file.type==='image/png'?'png':'webp';
        const path = `${userId}/${kind}-${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from('professional-media').upload(path,file,{contentType:file.type,upsert:false});
        if (error) throw error;
        uploaded.push(path);
      }
      if (kind==='avatar') {
        if (avatarPath) setPendingMediaRemoval(current=>[...new Set([...current,avatarPath])]);
        setAvatarPath(uploaded[0] ?? null);
      } else setPortfolioPaths(current=>[...current,...uploaded]);
      setMediaMessage('Image téléversée. Cliquez sur « Enregistrer ma fiche » pour publier la mise à jour.');
    } catch (error) { setMediaMessage(authErrorMessage(error,'signup')); }
  };

  const deleteProfessionalMedia = async (path: string, kind: 'avatar' | 'portfolio') => {
    setPendingMediaRemoval(current=>[...new Set([...current,path])]);
    if (kind==='avatar') setAvatarPath(null); else setPortfolioPaths(current=>current.filter(item=>item!==path));
    setMediaMessage('Image marquée pour suppression. Enregistrez votre fiche pour confirmer la modification.');
  };

  const updateRequestStatus = async (id: string, nextStatus: string) => {
    if (!supabase) return;
    setMessage('');
    const { error } = await supabase.from('service_requests').update({ status: nextStatus }).eq('id', id);
    if (error) { setMessage(authErrorMessage(error, 'signup')); return; }
    setRequests(current => current.map(request => request.id === id ? { ...request, status: nextStatus } : request));
  };
  const switchToProfessionalAccount = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) { setMessage(error.message); return; }
    setUserId('');
    setUserEmail('');
    setRole('');
    setLocation('/inscription?next=%2Fespace%2Fpro');
  };

  const completionChecklist = [
    { label: 'Nom professionnel', complete: form.displayName.trim().length > 0 },
    { label: 'Métier', complete: Boolean(form.categoryId) },
    { label: 'Quartier', complete: Boolean(form.neighborhood) },
    { label: 'Présentation (20 caractères minimum)', complete: form.description.trim().length >= 20 },
    { label: 'Années d’expérience', complete: Number.isInteger(Number(form.experienceYears)) && Number(form.experienceYears) >= 0 && Number(form.experienceYears) <= 80 },
  ];
  const completedProfileFields = completionChecklist.filter(item => item.complete).length;
  const completionPercent = Math.round(completedProfileFields / completionChecklist.length * 100);

  if (loading) return <AccountWorkspaceSkeleton/>;
  if (!userId && hasSession) return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Session active" title="Votre compte est connecté" text={`Nous avons reconnu ${userEmail || 'votre compte'}, mais son profil professionnel n’a pas pu être chargé. Il n’est pas nécessaire de vous reconnecter.`}/>{message&&<p role="alert" className="mb-4 rounded-xl border border-[#f0d8d4] bg-[#fff8f6] p-4 text-sm leading-6 text-[#9f5145]">{message}</p>}<div className="flex flex-wrap gap-3"><button onClick={()=>window.location.reload()} className="rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Réessayer</button><button onClick={async()=>{const {error}=await supabase!.auth.signOut();if(error){setMessage(error.message);return;}setHasSession(false);setUserEmail('');setMessage('Session fermée. Vous pouvez choisir un autre compte.')}} className="rounded-lg border border-[#dfe5e8] bg-white px-4 py-3 text-sm font-bold text-[#405268]">Se déconnecter</button></div></div>;
  if (!userId) return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Espace professionnel" title="Ouvrez votre espace professionnel" text="Créez un compte professionnel ou connectez-vous. Vous pourrez ensuite enregistrer votre fiche et suivre sa validation ici."/><div className="flex flex-wrap gap-3"><Link href="/inscription?next=%2Fespace%2Fpro" className="inline-flex rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Créer mon compte professionnel</Link><Link href="/connexion?next=%2Fespace%2Fpro" className="inline-flex rounded-lg border border-[#dfe5e8] bg-white px-4 py-3 text-sm font-bold text-[#405268]">J’ai déjà un compte</Link></div>{message&&<p role="alert" className="mt-3 text-sm text-[#a34436]">{message}</p>}</div>;
  if (role !== 'professional') return <div className="mx-auto max-w-3xl px-5 py-16"><PageTitle eyebrow="Espace réservé" title="Ce compte est un compte client" text="La session ouverte n’a pas le rôle professionnel. Déconnectez-vous pour créer une activité ou vous connecter avec un autre compte professionnel."/><button onClick={()=>void switchToProfessionalAccount()} className="rounded-lg bg-[#183451] px-4 py-3 text-sm font-bold text-white">Changer de compte professionnel</button>{message&&<p role="alert" className="mt-3 text-sm text-[#a34436]">{message}</p>}</div>;

  return <div className="page-enter mx-auto max-w-[900px] px-4 py-10 sm:px-7">
    <PageTitle eyebrow="Espace professionnel · compte réel" title={status ? 'Ma fiche professionnelle' : 'Créer ma fiche professionnelle'} text={status==='verified'?'Gérez les informations de votre profil et vos demandes clients.':"Complétez votre fiche professionnelle. Elle sera visible après validation."} />
    <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-[#cfe4d4] bg-[#f5fbf6] px-4 py-3 text-xs"><span className="rounded-full bg-[#e4f3e7] px-2.5 py-1 font-extrabold text-[#327044]">Compte professionnel réel</span><span className="font-semibold text-[#29445c]">{form.displayName}</span><span className="text-[#667887]">{userEmail}</span></div>
    <section className="mb-5 rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-serif text-lg font-bold text-[#183451]">Complétude du profil</h2><p className="mt-1 text-xs text-[#71808b]">Les informations principales aident les clients à vous identifier et à vous trouver.</p></div><span className="rounded-full bg-[#edf4fc] px-3 py-1.5 text-xs font-extrabold text-[#174572]">{completedProfileFields}/{completionChecklist.length} éléments</span></div><div className="mt-4 h-2 overflow-hidden rounded-full bg-[#edf1f3]" role="progressbar" aria-label="Complétude du profil" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}><div className="h-full rounded-full bg-[#0d5ebd] transition-all" style={{width:`${completionPercent}%`}}/></div><ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{completionChecklist.map(item=><li key={item.label} className={`flex items-center gap-2 text-xs ${item.complete?'font-semibold text-[#327044]':'text-[#71808b]'}`}><span aria-hidden="true" className={`flex h-4 w-4 items-center justify-center rounded-full ${item.complete?'bg-[#e4f3e7]':'border border-[#cbd5da]'}`}>{item.complete&&<Check size={11}/>}</span>{item.label}</li>)}</ul></section>
    <div className="mb-5"><div className="flex items-start gap-3 rounded-xl border border-[#d7e5f7] bg-[#f3f8ff] p-4 text-sm leading-6 text-[#34516d]"><Info size={17} className="mt-0.5 shrink-0 text-[#0d5ebd]"/><p>Les fiches sont publiées après vérification par l’administration. Seuls le nom, le quartier, le métier et les informations professionnelles renseignées seront affichés publiquement.</p></div></div>
    {status && <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ead9b7] bg-[#fff9ee] px-4 py-3 text-sm text-[#735b35]"><span>État de la fiche : <strong>{status === 'verified' ? 'Vérifiée et publiée' : status === 'rejected' ? 'À corriger' : status === 'suspended' ? 'Suspendue' : 'En attente de validation'}</strong></span>{status==='verified'&&<Link href={`/professionnels/${userId}`} className="inline-flex items-center gap-1.5 rounded-lg border border-[#e5d7b8] bg-white px-3 py-2 text-xs font-bold text-[#705a32]">Voir mon profil public <ArrowRight size={13}/></Link>}</div>}
    {categories.length === 0 && <div className="mb-5"><InfoNote>Aucun métier n’est disponible pour le moment. Réessayez plus tard ou contactez l’assistance.</InfoNote></div>}
    <section className="mb-5 rounded-2xl border border-[#dbe5ed] bg-white p-5 shadow-sm sm:p-6"><div className="flex items-start gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf4fc] text-[#0d5ebd]"><MapPin size={19}/></span><div><h2 className="font-serif text-lg font-bold text-[#183451]">Ma position sur la carte</h2><p className="mt-1 text-xs leading-5 text-[#71808b]">Enregistrez le point de votre lieu professionnel. La position exacte ne sera montrée aux clients que si vous cochez l’autorisation ci-dessous. Votre adresse personnelle n’est pas nécessaire.</p></div></div><button type="button" onClick={captureProfessionalLocation} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d7e5f7] bg-[#f7fbff] px-4 py-2 text-xs font-bold text-[#174572]"><Navigation size={14}/>Utiliser ma position actuelle</button><label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-[#f5f8fa] p-4 text-xs leading-5 text-[#435c70]"><input type="checkbox" checked={form.shareExactLocation} disabled={!form.latitude||!form.longitude} onChange={e=>updateForm('shareExactLocation',e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#0d5ebd]"/><span><strong>J’autorise l’affichage de ma position exacte aux visiteurs</strong><br/>Sans cette autorisation, le point reste privé et seule ma zone/quartier est affiché.</span></label></section>
    <section className="mb-5 rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-[0_8px_24px_rgba(16,56,94,.06)] sm:p-6"><h2 className="font-serif text-lg font-bold text-[#183451]">Photos professionnelles</h2><p className="mt-1 text-xs leading-5 text-[#778590]">Ces images pourront apparaître sur votre fiche après validation. PNG, JPEG ou WebP, 2 Mo maximum par image.</p><div className="mt-4 grid gap-5 sm:grid-cols-[160px_1fr]"><div><div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-full border border-[#dfe5e8] bg-[#edf4fc] text-2xl font-extrabold text-[#174572]">{avatarPath?<img src={professionalMediaUrl(avatarPath)} alt="Photo de profil professionnel" className="h-full w-full object-cover"/>:form.displayName.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div><label className="mt-3 block text-[10px] font-bold text-[#506273]">Photo de profil<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{void uploadProfessionalMedia(event.currentTarget.files?.[0]??null,'avatar');event.currentTarget.value=''}} className="mt-1.5 block w-full text-[10px] font-normal"/></label>{avatarPath&&<button type="button" onClick={()=>deleteProfessionalMedia(avatarPath,'avatar')} className="mt-2 text-[10px] font-bold text-[#9f5145]">Supprimer la photo</button>}</div><div><div className="flex items-center justify-between gap-3"><div><p className="text-xs font-bold text-[#506273]">Réalisations ({portfolioPaths.length}/6)</p><p className="mt-1 text-[10px] text-[#81909b]">Ajoutez des exemples de travaux effectués.</p></div><label className="cursor-pointer rounded-lg border border-[#dfe5e8] bg-white px-3 py-2 text-[10px] font-bold text-[#405268]">Ajouter des photos<input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={portfolioPaths.length>=6} onChange={event=>{void uploadProfessionalMedia(event.currentTarget.files,'portfolio');event.currentTarget.value=''}} className="sr-only"/></label></div><div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">{portfolioPaths.map(path=><div key={path} className="relative aspect-square overflow-hidden rounded-lg border border-[#dfe5e8]"><img src={professionalMediaUrl(path)} alt="Réalisation professionnelle" className="h-full w-full object-cover"/><button type="button" onClick={()=>deleteProfessionalMedia(path,'portfolio')} aria-label="Supprimer cette réalisation" className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-[#9f5145] shadow"><X size={14}/></button></div>)}{portfolioPaths.length===0&&<div className="col-span-full rounded-lg border border-dashed border-[#d4dde0] p-6 text-center text-xs text-[#87939b]">Aucune réalisation ajoutée.</div>}</div></div></div>{mediaMessage&&<p role="status" className="mt-3 rounded-lg bg-[#f3f6f7] p-3 text-xs text-[#526575]">{mediaMessage}</p>}</section>
    <form onSubmit={saveProfessional} className="rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-[0_8px_24px_rgba(16,56,94,.06)] sm:p-7">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-xs font-bold text-[#506273]">Nom affiché<input required maxLength={100} value={form.displayName} onChange={e=>updateForm('displayName',e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label>
        <label className="block text-xs font-bold text-[#506273]">Métier<select required value={form.categoryId} onChange={e=>{updateForm('categoryId',e.target.value);setSelectedSkillIds([])}} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] bg-white px-3 py-3 text-sm font-normal"><option value="">Choisir un métier</option>{categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label className="block text-xs font-bold text-[#506273]">Votre quartier<select value={form.neighborhood} onChange={e=>updateForm('neighborhood',e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] bg-white px-3 py-3 text-sm font-normal">{neighborhoods.map(place=><option key={place}>{place}</option>)}</select></label>
        <label className="block text-xs font-bold text-[#506273]">Téléphone public (facultatif)<input type="tel" maxLength={32} value={form.phone} onChange={e=>updateForm('phone',e.target.value)} placeholder="Ex. +243…" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/><span className="mt-1 block font-normal text-[#81909b]">Ce numéro pourra être affiché aux visiteurs.</span></label>
        <label className="block text-xs font-bold text-[#506273]">Expérience (années)<input type="number" min="0" max="80" step="1" required value={form.experienceYears} onChange={e=>updateForm('experienceYears',e.target.value)} className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label>
      </div>
      <label className="mt-4 block text-xs font-bold text-[#506273]">Présentation professionnelle<textarea required minLength={20} maxLength={3000} rows={5} value={form.description} onChange={e=>updateForm('description',e.target.value)} placeholder="Décrivez vos services et votre expérience…" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label>
      <fieldset className="mt-4 rounded-xl border border-[#e5eaed] p-4"><legend className="px-1 text-xs font-bold text-[#506273]">Compétences précises</legend>{skillOptions.length?<div className="flex flex-wrap gap-2">{skillOptions.map(skill=><label key={skill.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold ${selectedSkillIds.includes(skill.id)?'border-[#0d5ebd] bg-[#edf4fc] text-[#174572]':'border-[#dfe5e8] bg-white text-[#657785]'}`}><input type="checkbox" checked={selectedSkillIds.includes(skill.id)} onChange={event=>setSelectedSkillIds(current=>event.target.checked?[...current,skill.id]:current.filter(id=>id!==skill.id))} className="accent-[#0d5ebd]"/>{skill.name}</label>)}</div>:<p className="text-xs leading-5 text-[#81909b]">Aucune compétence n’est configurée pour ce métier. Votre métier et votre présentation seront bien pris en compte. Aucune compétence supplémentaire n’est proposée pour le moment.</p>}</fieldset>
      <label className="mt-4 block text-xs font-bold text-[#506273]">Zones d’intervention <span className="font-normal text-[#81909b]">(séparées par des virgules)</span><input value={form.serviceArea} onChange={e=>updateForm('serviceArea',e.target.value)} placeholder="Himbi, Katindo…" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label>
      <label className="mt-4 flex cursor-pointer items-center gap-3 rounded-xl bg-[#f5f8fa] p-4 text-sm font-semibold text-[#435c70]"><input type="checkbox" checked={form.available} onChange={e=>updateForm('available',e.target.checked)} className="h-4 w-4 accent-[#0d5ebd]"/>Je suis disponible pour recevoir des demandes</label>
      {message && <p role="status" className="mt-4 rounded-lg bg-[#f3f6f7] p-3 text-sm leading-5 text-[#526575]">{message}</p>}
      <button type="submit" disabled={saving || categories.length===0} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0d5ebd] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0b4fa7] disabled:cursor-not-allowed disabled:opacity-60"><Check size={17}/>{saving?'Enregistrement…':status?'Enregistrer les modifications':'Créer ma fiche professionnelle'}</button>
    </form>
    <section id="demandes" className="mt-6 scroll-mt-24 rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-[0_8px_24px_rgba(16,56,94,.06)] sm:p-7">
      <div className="flex items-center justify-between"><div><h2 className="font-serif text-xl font-bold text-[#183451]">Messages et demandes reçues</h2><p className="mt-1 text-xs text-[#78858e]">Les demandes envoyées par vos clients sont regroupées ici.</p></div><span className="rounded-full bg-[#eef2f4] px-2.5 py-1 text-xs font-bold text-[#456178]">{requests.filter(r=>r.status!=='cancelled').length}</span></div>
      {requests.length ? <div className="mt-4 space-y-3">{requests.map(request=><article key={request.id} className="rounded-xl border border-[#e5e9ea] p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold text-[#2a455d]">{request.client?.[0]?.display_name??'Client'}</h3><StatusPill status={request.status==='pending'?'En attente':request.status==='accepted'?'Acceptée':request.status==='in_progress'?'En cours':request.status==='completed'?'Terminée':request.status==='declined'?'Refusée':'Annulée'}/></div><p className="mt-2 text-sm leading-5 text-[#5e6d78]">{request.description}</p><div className="mt-2 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] text-[#84919a]">{request.neighborhood??'Quartier non précisé'} · {new Date(request.created_at).toLocaleDateString('fr-FR')}</p><Link href={`/messages?request=${encodeURIComponent(request.id)}`} className="inline-flex items-center gap-1.5 rounded-lg bg-[#edf4fc] px-3 py-2 text-xs font-bold text-[#174572]"><MessageSquare size={14}/>Messages</Link></div>{professionalRequestTransitions(request.status).length>0&&<label className="mt-3 block text-[10px] font-bold uppercase tracking-wider text-[#76848c]">Mettre à jour<select value="" onChange={e=>void updateRequestStatus(request.id,e.target.value)} className="mt-1 block w-full rounded-lg border border-[#dfe5e8] bg-white px-3 py-2 text-xs font-semibold normal-case tracking-normal text-[#29465e]"><option value="" disabled>Choisir une action</option>{professionalRequestTransitions(request.status).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>}</article>)}</div>:<div className="mt-4 rounded-xl border border-dashed border-[#d4dde0] p-8 text-center"><Clock3 size={22} className="mx-auto text-[#82939d]"/><p className="mt-3 text-sm font-semibold text-[#476075]">Aucune demande reçue pour le moment</p><p className="mt-1 text-xs text-[#87939b]">Les nouvelles demandes envoyées par les clients apparaîtront ici.</p></div>}
    </section>
  </div>;
}

type AdminAccountRecord = { user_id: string; email: string | null; display_name: string; role: string | null; neighborhood: string | null; created_at: string; profile_exists: boolean };
type AdminProfessionalRecord = { profile_id: string; display_name: string; neighborhood: string | null; category_name: string; status: string; moderation_reason: string | null; description: string; experience_years: number; available: boolean; service_area: string[]; public_contact_phone: string | null; skills: string[]; avatar_path: string | null; portfolio_paths: string[]; verified_at: string | null; created_at: string };
type AdminCategoryRecord = { id: string; name: string; description: string | null };
type AdminSkillRecord = { id: string; category_id: string; name: string };

function LiveAdminPage() {
  const [tab, setTab] = useState<'accounts' | 'professionals' | 'catalog'>('accounts');
  const [accounts, setAccounts] = useState<AdminAccountRecord[]>([]);
  const [professionals, setProfessionals] = useState<AdminProfessionalRecord[]>([]);
  const [categories, setCategories] = useState<AdminCategoryRecord[]>([]);
  const [skills, setSkills] = useState<AdminSkillRecord[]>([]);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [skillDrafts, setSkillDrafts] = useState<Record<string,string>>({});
  const [pendingDeleteCategory, setPendingDeleteCategory] = useState('');
  const [pendingDeleteSkill, setPendingDeleteSkill] = useState('');
  const [catalogBusy, setCatalogBusy] = useState(false);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [currentAdminId, setCurrentAdminId] = useState('');
  const [pendingDeleteAccount, setPendingDeleteAccount] = useState('');
  const [deletingAccount, setDeletingAccount] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = async () => {
    if (!supabase) return;
    setLoading(true);
    setError('');
    const { data: authData } = await supabase.auth.getUser();
    setCurrentAdminId(authData.user?.id ?? '');
    const [{ data: accountRows, error: accountError }, { data: professionalRows, error: professionalError }, { data: categoryRows, error: categoryError }, { data: skillRows, error: skillError }] = await Promise.all([
      supabase.rpc('admin_list_accounts'),
      supabase.rpc('admin_list_professionals'),
      supabase.from('categories').select('id, name, description').order('name'),
      supabase.from('skills').select('id, category_id, name').order('name'),
    ]);
    const loadErrors: string[] = [];
    if (accountError) {
      loadErrors.push(accountError.code === 'PGRST202' || accountError.message.includes('admin_list_accounts')
        ? 'La liste des comptes est temporairement indisponible.'
        : `Comptes : ${accountError.message}`);
    } else {
      setAccounts((accountRows ?? []) as AdminAccountRecord[]);
    }

    if (professionalError) {
      loadErrors.push(professionalError.code === 'PGRST202' || professionalError.message.includes('admin_list_professionals')
        ? 'La liste des fiches est temporairement indisponible.'
        : `Fiches professionnelles : ${professionalError.message}`);
    } else {
      const proRows = (professionalRows ?? []) as Omit<AdminProfessionalRecord,'avatar_path'|'portfolio_paths'>[];
      const ids = proRows.map(row=>row.profile_id);
      const { data: mediaRows, error: mediaError } = ids.length
        ? await supabase.from('professionals').select('profile_id, avatar_path, portfolio_paths').in('profile_id',ids)
        : { data: [], error: null };
      if (mediaError) {
        loadErrors.push(mediaError.message.includes('avatar_path') || mediaError.message.includes('portfolio_paths')
          ? 'Les photos des profils sont temporairement indisponibles.'
          : `Photos professionnelles : ${mediaError.message}`);
      }
      const mediaEntries = (mediaRows??[]) as {profile_id:string;avatar_path:string|null;portfolio_paths:string[]|null}[];
      const mediaById = new Map(mediaEntries.map(row=>[row.profile_id,row] as const));
      setProfessionals(proRows.map(row=>({...row,avatar_path:mediaById.get(row.profile_id)?.avatar_path??null,portfolio_paths:mediaById.get(row.profile_id)?.portfolio_paths??[]})) as AdminProfessionalRecord[]);
    }

    if (categoryError || skillError) {
      loadErrors.push('Le catalogue de métiers et de compétences est temporairement indisponible.');
    } else {
      setCategories((categoryRows??[]) as AdminCategoryRecord[]);
      setSkills((skillRows??[]) as AdminSkillRecord[]);
    }
    setError(loadErrors.join(' '));
    setLoading(false);
  };

  useEffect(() => { void refresh(); }, []);

  const review = async (profileId: string, status: 'verified' | 'rejected' | 'suspended') => {
    if (!supabase) return;
    const reason = reasons[profileId]?.trim() ?? '';
    if ((status === 'rejected' || status === 'suspended') && reason.length < 3) {
      setError('Saisissez un motif d’au moins 3 caractères pour refuser ou suspendre une fiche.');
      return;
    }
    setBusyId(profileId);
    setError('');
    setNotice('');
    const { error: reviewError } = await supabase.rpc('admin_review_professional', {
      p_profile_id: profileId,
      p_status: status,
      p_reason: reason || null,
    });
    if (reviewError) setError(reviewError.message);
    else {
      setNotice(status === 'verified' ? 'Fiche validée.' : status === 'rejected' ? 'Fiche refusée.' : 'Fiche suspendue.');
      await refresh();
    }
    setBusyId('');
  };

  const deleteAccount = async (account: AdminAccountRecord) => {
    if (!supabase) return;
    if (account.user_id === currentAdminId) {
      setError('Le compte administrateur actuellement connecté ne peut pas être supprimé ici.');
      return;
    }
    if (pendingDeleteAccount !== account.user_id) {
      setPendingDeleteAccount(account.user_id);
      return;
    }

    setDeletingAccount(account.user_id);
    setError('');
    setNotice('');
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session?.access_token) throw new Error('La session administrateur a expiré. Reconnectez-vous puis réessayez.');

      const response = await fetch('/api/admin/delete-account', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sessionData.session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId: account.user_id }),
      });
      const result = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(result.error || 'La suppression du compte a échoué.');

      setPendingDeleteAccount('');
      setNotice(`Le compte ${account.display_name} et ses données associées ont été supprimés.`);
      await refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'La suppression du compte a échoué.');
    } finally {
      setDeletingAccount('');
    }
  };

  const catalogError = (error: {code?:string;message:string}) => {
    if (error.code==='42501' || /permission denied/i.test(error.message)) return 'Cette action n’est pas disponible pour le moment. Réessayez plus tard.';
    if (error.code==='23503') return 'Cette ligne est encore utilisée par une fiche ou une compétence. Détachez-la avant de la supprimer.';
    if (error.code==='23505') return 'Ce nom existe déjà dans cette catégorie.';
    return error.message;
  };

  const addCategory = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    const name=categoryName.trim();
    if (!name || name.length>80) { setCatalogMessage('Le nom doit contenir entre 1 et 80 caractères.'); return; }
    if (categories.some(category=>category.name.toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr'))) { setCatalogMessage('Ce métier existe déjà.'); return; }
    setCatalogBusy(true);setCatalogMessage('');
    const {error}=await supabase.from('categories').insert({name,description:categoryDescription.trim()||null});
    if(error) setCatalogMessage(catalogError(error));
    else {setCategoryName('');setCategoryDescription('');setCatalogMessage('Métier ajouté au catalogue.');await refresh();}
    setCatalogBusy(false);
  };

  const addSkill = async (categoryId:string) => {
    if (!supabase) return;
    const name=(skillDrafts[categoryId]??'').trim();
    if (!name || name.length>80) { setCatalogMessage('Le nom de la compétence doit contenir entre 1 et 80 caractères.'); return; }
    if (skills.some(skill=>skill.category_id===categoryId&&skill.name.toLocaleLowerCase('fr')===name.toLocaleLowerCase('fr'))) { setCatalogMessage('Cette compétence existe déjà pour ce métier.'); return; }
    setCatalogBusy(true);setCatalogMessage('');
    const {error}=await supabase.from('skills').insert({category_id:categoryId,name});
    if(error) setCatalogMessage(catalogError(error));
    else {setSkillDrafts(current=>({...current,[categoryId]:''}));setCatalogMessage('Compétence ajoutée.');await refresh();}
    setCatalogBusy(false);
  };

  const deleteCategory = async (category:AdminCategoryRecord) => {
    if (!supabase) return;
    if (pendingDeleteCategory!==category.id) {setPendingDeleteCategory(category.id);return;}
    setCatalogBusy(true);setCatalogMessage('');
    const {error}=await supabase.from('categories').delete().eq('id',category.id);
    if(error) setCatalogMessage(catalogError(error));
    else {setPendingDeleteCategory('');setCatalogMessage(`Métier « ${category.name} » supprimé.`);await refresh();}
    setCatalogBusy(false);
  };

  const deleteSkill = async (skill:AdminSkillRecord) => {
    if (!supabase) return;
    if (pendingDeleteSkill!==skill.id) {setPendingDeleteSkill(skill.id);return;}
    setCatalogBusy(true);setCatalogMessage('');
    const {error}=await supabase.from('skills').delete().eq('id',skill.id);
    if(error) setCatalogMessage(catalogError(error));
    else {setPendingDeleteSkill('');setCatalogMessage(`Compétence « ${skill.name} » supprimée.`);await refresh();}
    setCatalogBusy(false);
  };

  const roleName = (role: string | null) => role === 'professional' ? 'Professionnel' : role === 'admin' ? 'Administrateur' : role === 'client' ? 'Client' : 'Profil manquant';
  const statusName = (status: string) => status === 'verified' ? 'Validé' : status === 'rejected' ? 'Refusé' : status === 'suspended' ? 'Suspendu' : 'En attente';

  return <div className="page-enter mx-auto max-w-[1240px] px-4 py-6 sm:px-7 sm:py-8">
    <div className="mb-7 flex flex-col justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#10385e] via-[#174572] to-[#0d5ebd] p-6 text-white shadow-[0_18px_40px_rgba(16,56,94,.18)] sm:flex-row sm:items-end sm:p-8"><div><div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[.2em] text-[#f4c35e]"><ShieldCheck size={15}/> Administration connectée</div><h1 className="font-serif text-3xl font-extrabold tracking-tight sm:text-4xl">Comptes réels</h1><p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Consultez les comptes inscrits, y compris ceux qui n’ont pas encore créé leur fiche.</p></div><button onClick={()=>void refresh()} className="rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20">Actualiser</button></div>
    <div className="mb-5 rounded-xl border border-[#d7e5f7] bg-[#f3f8ff] px-4 py-3 text-xs leading-5 text-[#34516d]">Un compte client ou professionnel peut être présent ici sans apparaître dans la recherche. Les professionnels doivent créer une fiche puis attendre sa validation.</div>
    <div className="mb-5 grid gap-3 sm:grid-cols-3"><Metric label="Comptes enregistrés" value={String(accounts.length)}/><Metric label="Professionnels actifs" value={String(professionals.filter(pro=>pro.status==='verified').length)}/><Metric label="Fiches à examiner" value={String(professionals.filter(pro=>pro.status==='pending').length)}/></div>
    <div role="tablist" aria-label="Données administrateur" className="flex flex-wrap gap-1 rounded-xl border border-[#e4eaf0] bg-white p-1.5 shadow-sm"><button role="tab" aria-selected={tab==='accounts'} onClick={()=>setTab('accounts')} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab==='accounts'?'bg-[#183451] text-white':'text-[#667887] hover:bg-[#f1f5f8]'}`}>Comptes ({accounts.length})</button><button role="tab" aria-selected={tab==='professionals'} onClick={()=>setTab('professionals')} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab==='professionals'?'bg-[#183451] text-white':'text-[#667887] hover:bg-[#f1f5f8]'}`}>Fiches professionnelles ({professionals.length})</button><button role="tab" aria-selected={tab==='catalog'} onClick={()=>setTab('catalog')} className={`rounded-lg px-4 py-2.5 text-sm font-bold ${tab==='catalog'?'bg-[#183451] text-white':'text-[#667887] hover:bg-[#f1f5f8]'}`}>Métiers et compétences ({categories.length})</button></div>
    {error&&<p role="alert" className="mt-4 rounded-xl border border-[#f0d8d4] bg-[#fff8f6] px-4 py-3 text-sm text-[#9f5145]">{error}</p>}{notice&&<p role="status" className="mt-4 rounded-xl border border-[#cfe4d4] bg-[#f5fbf6] px-4 py-3 text-sm text-[#327044]">{notice}</p>}
    {loading?<AdminPanelSkeleton/>:tab==='catalog'?<AdminCatalogPanel categories={categories} skills={skills} categoryName={categoryName} categoryDescription={categoryDescription} skillDrafts={skillDrafts} pendingDeleteCategory={pendingDeleteCategory} pendingDeleteSkill={pendingDeleteSkill} busy={catalogBusy} message={catalogMessage} onCategoryName={setCategoryName} onCategoryDescription={setCategoryDescription} onSkillDraft={(id,value)=>setSkillDrafts(current=>({...current,[id]:value}))} onAddCategory={addCategory} onAddSkill={addSkill} onDeleteCategory={deleteCategory} onDeleteSkill={deleteSkill} onCancelDeleteCategory={()=>setPendingDeleteCategory("")} onCancelDeleteSkill={()=>setPendingDeleteSkill("")} />:tab==='accounts'?<section className="mt-4 overflow-x-auto rounded-2xl border border-[#e0e6e8] bg-white shadow-sm"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-[#f5f8fa] text-[10px] uppercase tracking-wider text-[#71808b]"><tr><th className="p-4">Adresse du compte</th><th className="p-4">Nom</th><th className="p-4">Type</th><th className="p-4">Quartier</th><th className="p-4">Profil</th><th className="p-4">Inscription</th><th className="p-4">Action</th></tr></thead><tbody>{accounts.map(account=><tr key={account.user_id} className="border-t border-[#edf0f1]"><td className="p-4 font-semibold text-[#29445c]">{account.email || 'E-mail indisponible'}</td><td className="p-4 text-[#526575]">{account.display_name}</td><td className="p-4"><span className="rounded-full bg-[#edf4fc] px-2.5 py-1 text-xs font-bold text-[#174572]">{roleName(account.role)}</span></td><td className="p-4 text-[#637480]">{account.neighborhood || '—'}</td><td className="p-4">{account.profile_exists?<span className="text-xs font-bold text-[#327044]">Créé</span>:<span className="text-xs font-bold text-[#a65445]">Manquant</span>}</td><td className="p-4 text-xs text-[#71808b]">{new Date(account.created_at).toLocaleDateString('fr-FR')}</td><td className="p-4">{account.user_id===currentAdminId?<span className="text-xs font-semibold text-[#87939b]">Compte actuel</span>:pendingDeleteAccount===account.user_id?<div className="min-w-[210px] space-y-2"><p className="text-xs font-semibold leading-5 text-[#9f5145]">{`Supprimer définitivement ${account.display_name} (${account.email || 'e-mail indisponible'}), sa fiche, ses données liées et ses photos ?`}</p><div className="flex gap-2"><button type="button" disabled={deletingAccount===account.user_id} onClick={()=>void deleteAccount(account)} className="rounded-lg bg-[#9f5145] px-3 py-2 text-xs font-bold text-white disabled:opacity-60">{deletingAccount===account.user_id?'Suppression…':'Confirmer'}</button><button type="button" disabled={Boolean(deletingAccount)} onClick={()=>setPendingDeleteAccount("")} className="rounded-lg border border-[#dfe5e8] px-3 py-2 text-xs font-bold text-[#526575]">Annuler</button></div></div>:<button type="button" disabled={Boolean(deletingAccount)} onClick={()=>void deleteAccount(account)} className="rounded-lg border border-[#e7d5d2] px-3 py-2 text-xs font-bold text-[#994d43] hover:bg-[#fff8f6] disabled:opacity-60">Supprimer</button>}</td></tr>)}{accounts.length===0&&<tr><td colSpan={7} className="p-10 text-center text-sm text-[#71808b]">Aucun compte Auth trouvé.</td></tr>}</tbody></table></section>:<section className="mt-4 space-y-3">{professionals.map(pro=><AdminProfessionalCard key={pro.profile_id} pro={pro} reason={reasons[pro.profile_id]??''} busy={busyId===pro.profile_id} onReason={value=>setReasons(prev=>({...prev,[pro.profile_id]:value}))} onReview={status=>void review(pro.profile_id,status)}/ >)}{professionals.length===0&&<div className="rounded-2xl border border-dashed border-[#ccd7dc] bg-white px-5 py-12 text-center text-sm text-[#71808b]">Aucune fiche professionnelle n’a encore été envoyée.</div>}</section>}
  </div>;
}

function AdminCatalogPanel({categories,skills,categoryName,categoryDescription,skillDrafts,pendingDeleteCategory,pendingDeleteSkill,busy,message,onCategoryName,onCategoryDescription,onSkillDraft,onAddCategory,onAddSkill,onDeleteCategory,onDeleteSkill,onCancelDeleteCategory,onCancelDeleteSkill}:{categories:AdminCategoryRecord[];skills:AdminSkillRecord[];categoryName:string;categoryDescription:string;skillDrafts:Record<string,string>;pendingDeleteCategory:string;pendingDeleteSkill:string;busy:boolean;message:string;onCategoryName:(value:string)=>void;onCategoryDescription:(value:string)=>void;onSkillDraft:(id:string,value:string)=>void;onAddCategory:(event:FormEvent)=>void;onAddSkill:(id:string)=>void;onDeleteCategory:(category:AdminCategoryRecord)=>void;onDeleteSkill:(skill:AdminSkillRecord)=>void;onCancelDeleteCategory:()=>void;onCancelDeleteSkill:()=>void}) {
  return <section className="mt-4 space-y-4">
    <form onSubmit={onAddCategory} className="rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-sm sm:p-6"><div className="mb-4"><h2 className="font-serif text-xl font-bold text-[#183451]">Ajouter un métier</h2><p className="mt-1 text-xs text-[#78858e]">Les métiers ajoutés ici sont proposés dans le formulaire professionnel et la recherche publique.</p></div><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-bold text-[#506273]">Nom du métier<input required maxLength={80} value={categoryName} onChange={event=>onCategoryName(event.target.value)} placeholder="Ex. Peinture" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label><label className="block text-xs font-bold text-[#506273]">Description courte<input maxLength={500} value={categoryDescription} onChange={event=>onCategoryDescription(event.target.value)} placeholder="Services proposés dans cette catégorie" className="mt-1.5 w-full rounded-lg border border-[#dfe5e8] px-3 py-3 text-sm font-normal"/></label></div><button disabled={busy} className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-[#0d5ebd] px-4 py-2 text-xs font-bold text-white disabled:opacity-60"><Plus size={15}/>Ajouter le métier</button></form>
    {message&&<p role="status" className="rounded-xl border border-[#d7e5f7] bg-[#f3f8ff] px-4 py-3 text-xs leading-5 text-[#34516d]">{message}</p>}
    <div className="grid gap-4 md:grid-cols-2">{categories.map(category=>{const categorySkills=skills.filter(skill=>skill.category_id===category.id);return <article key={category.id} className="rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="font-bold text-[#183451]">{category.name}</h3><p className="mt-1 text-xs leading-5 text-[#78858e]">{category.description||'Aucune description'}</p></div><span className="rounded-full bg-[#edf4fc] px-2.5 py-1 text-[10px] font-bold text-[#174572]">{categorySkills.length} compétence{categorySkills.length===1?'':'s'}</span></div><div className="mt-4 border-t border-[#edf0f1] pt-3"><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#81909b]">Compétences proposées</p>{categorySkills.length?<ul className="mt-2 space-y-1.5">{categorySkills.map(skill=><li key={skill.id} className="flex items-center justify-between gap-2 rounded-lg bg-[#f7f9fb] px-3 py-2"><span className="text-xs font-medium text-[#526575]">{skill.name}</span><button type="button" disabled={busy} onClick={()=>onDeleteSkill(skill)} aria-label={pendingDeleteSkill===skill.id?`Confirmer la suppression de ${skill.name}`:`Supprimer ${skill.name}`} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold ${pendingDeleteSkill===skill.id?'bg-[#9f5145] text-white':'text-[#9f5145] hover:bg-[#f9eeec]'}`}>{pendingDeleteSkill===skill.id?'Confirmer':'Supprimer'}</button></li>)}</ul>:<p className="mt-2 text-xs text-[#87939b]">Aucune compétence n’a encore été ajoutée.</p>}<div className="mt-3 flex gap-2"><input maxLength={80} value={skillDrafts[category.id]??''} onChange={event=>onSkillDraft(category.id,event.target.value)} aria-label={`Nouvelle compétence pour ${category.name}`} placeholder="Nouvelle compétence" className="min-w-0 flex-1 rounded-lg border border-[#dfe5e8] px-3 py-2 text-xs"/><button type="button" disabled={busy} onClick={()=>onAddSkill(category.id)} className="inline-flex items-center gap-1 rounded-lg border border-[#cbdced] px-3 py-2 text-xs font-bold text-[#174572] disabled:opacity-60"><Plus size={13}/>Ajouter</button></div></div><div className="mt-4 border-t border-[#edf0f1] pt-3">{pendingDeleteCategory===category.id?<div className="flex flex-wrap items-center gap-2"><span className="text-[10px] text-[#9f5145]">Confirmer ? Les métiers utilisés ne peuvent pas être supprimés.</span><button type="button" disabled={busy} onClick={()=>onDeleteCategory(category)} className="rounded-md bg-[#9f5145] px-3 py-1.5 text-[10px] font-bold text-white">Oui, supprimer</button><button type="button" onClick={onCancelDeleteCategory} className="rounded-md border border-[#dfe5e8] px-3 py-1.5 text-[10px] font-bold text-[#526575]">Annuler</button></div>:<button type="button" disabled={busy} onClick={()=>onDeleteCategory(category)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[10px] font-bold text-[#9f5145] hover:bg-[#f9eeec] disabled:opacity-60"><Trash2 size={13}/>Supprimer le métier</button>}</div></article>})}</div>
    {categories.length===0&&<div className="rounded-2xl border border-dashed border-[#ccd7dc] bg-white px-5 py-12 text-center text-sm text-[#71808b]">Aucun métier configuré. Ajoutez le premier avec le formulaire ci-dessus.</div>}
  </section>;
}

function AdminProfessionalCard({pro,reason,busy,onReason,onReview}:{pro:AdminProfessionalRecord;reason:string;busy:boolean;onReason:(value:string)=>void;onReview:(status:'verified'|'rejected'|'suspended')=>void}) {
  const statusName = pro.status==='verified'?'Professionnel actif':pro.status==='rejected'?'Refusée':pro.status==='suspended'?'Suspendue':'À valider';
  return <article className="rounded-2xl border border-[#e0e6e8] bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div className="flex min-w-0 items-start gap-3">{pro.avatar_path?<img src={professionalMediaUrl(pro.avatar_path)} alt={`Photo de ${pro.display_name}`} className="h-14 w-14 rounded-full border border-[#e0e6e8] object-cover"/>:<div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#eaf2fb] text-sm font-extrabold text-[#174572]">{pro.display_name.split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</div>}<div className="min-w-0"><h2 className="text-lg font-bold text-[#183451]">{pro.display_name}</h2><p className="mt-1 text-sm text-[#617383]">{pro.category_name} · {pro.neighborhood||'Quartier non renseigné'}</p><p className="mt-2 break-all text-[10px] text-[#87939b]">ID {pro.profile_id}</p></div></div><span className={`rounded-full px-3 py-1 text-xs font-extrabold ${pro.status==='verified'?'bg-[#eaf6ed] text-[#327044]':pro.status==='rejected'||pro.status==='suspended'?'bg-[#f9eeec] text-[#9f5145]':'bg-[#fff4df] text-[#8c672a]'}`}>{statusName}</span></div>
    <p className="mt-4 whitespace-pre-line text-sm leading-6 text-[#526575]">{pro.description||'Aucune présentation renseignée.'}</p>
    <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><Metric label="Expérience" value={`${pro.experience_years} ans`}/><Metric label="Disponibilité" value={pro.available?'Disponible':'Sur demande'}/><Metric label="Téléphone public" value={pro.public_contact_phone||'Non renseigné'}/></div>
    <div className="mt-4 grid gap-3 sm:grid-cols-2"><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#81909b]">Zones d’intervention</p><p className="mt-1 text-xs text-[#526575]">{pro.service_area?.length?pro.service_area.join(', '):'Non renseignées'}</p></div><div><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#81909b]">Compétences</p><div className="mt-1 flex flex-wrap gap-1.5">{pro.skills?.length?pro.skills.map(skill=><span key={skill} className="rounded-full bg-[#edf4fc] px-2 py-1 text-[10px] font-semibold text-[#34516d]">{skill}</span>):<span className="text-xs text-[#87939b]">Aucune compétence précisée</span>}</div></div></div>
    {pro.portfolio_paths?.length>0&&<div className="mt-4"><p className="text-[10px] font-extrabold uppercase tracking-wider text-[#81909b]">Photos de réalisations · {pro.portfolio_paths.length}</p><div className="mt-2 flex flex-wrap gap-2">{pro.portfolio_paths.map(path=><img key={path} src={professionalMediaUrl(path)} alt={`Réalisation de ${pro.display_name}`} className="h-16 w-16 rounded-lg border border-[#e0e6e8] object-cover"/>)}</div></div>}
    {pro.moderation_reason&&<p className="mt-4 rounded-lg bg-[#fff8f6] p-3 text-xs text-[#9f5145]">Motif : {pro.moderation_reason}</p>}
    <div className="mt-5 flex flex-col gap-2 border-t border-[#edf0f1] pt-4 sm:flex-row">{pro.status!=='verified'&&<button disabled={busy} onClick={()=>onReview('verified')} className="rounded-lg bg-[#edf4ef] px-4 py-2.5 text-xs font-bold text-[#466b4d] disabled:opacity-60">Valider et publier</button>}<input aria-label={`Motif de modération pour ${pro.display_name}`} value={reason} onChange={event=>onReason(event.target.value)} placeholder="Motif requis pour refuser ou suspendre" className="min-w-0 flex-1 rounded-lg border border-[#dfe5e8] px-3 py-2.5 text-xs"/>{pro.status!=='rejected'&&<button disabled={busy} onClick={()=>onReview('rejected')} className="rounded-lg bg-[#f9eeec] px-4 py-2.5 text-xs font-bold text-[#994d43] disabled:opacity-60">Refuser</button>}{pro.status!=='suspended'&&<button disabled={busy} onClick={()=>onReview('suspended')} className="rounded-lg border border-[#e7d5d2] px-4 py-2.5 text-xs font-bold text-[#994d43] disabled:opacity-60">Suspendre</button>}</div>
  </article>;
}

function HowPage() {
  const steps=[['01','Cherchez autour de vous','Choisissez un métier, un quartier et un rayon.'],['02','Comparez les profils','Consultez les compétences, l’expérience et les disponibilités.'],['03','Prenez contact','Décrivez clairement le travail dont vous avez besoin.'],['04','Décidez ensemble','Confirmez directement avec le professionnel le prix, le délai et les détails.']];
  return <div className="page-enter mx-auto max-w-[1050px] px-4 py-10 sm:px-7 sm:py-14"><PageTitle eyebrow="Simple, local, transparent" title="Des compétences proches. Un choix qui vous appartient." text="KaziGoma aide les habitants de Goma à découvrir les savoir-faire de leur quartier et les professionnels à faire connaître leur activité."/>
    <section className="rounded-2xl bg-[#183451] p-6 text-white sm:p-9"><div className="grid gap-7 sm:grid-cols-2">{steps.map(([n,title,text])=><div key={n} className="border-l border-[#f0bf62]/50 pl-4"><span className="text-xs font-extrabold tracking-widest text-[#f0bf62]">{n}</span><h2 className="mt-2 font-serif text-xl font-bold">{title}</h2><p className="mt-2 text-sm leading-6 text-[#cbd8e1]">{text}</p></div>)}</div></section>
    <div className="mt-8 grid gap-4 sm:grid-cols-2"><article className="rounded-xl border border-[#e0e6e8] bg-white p-5"><h3 className="font-serif text-lg font-bold text-[#183451]">Pour les habitants</h3><p className="mt-2 text-sm leading-6 text-[#687885]">Comparez plusieurs profils, consultez leur zone d’intervention et présentez votre besoin avant de prendre une décision.</p></article><article className="rounded-xl border border-[#e0e6e8] bg-white p-5"><h3 className="font-serif text-lg font-bold text-[#183451]">Pour les professionnels</h3><p className="mt-2 text-sm leading-6 text-[#687885]">Présentez vos services, votre expérience et les quartiers où vous intervenez. Un profil clair aide les clients à vous trouver.</p></article></div>
    <div className="mt-5"><InfoNote>Les profils seront publiés après leur ajout et leur validation. Les avis seront affichés uniquement lorsqu’ils proviendront de prestations réelles.</InfoNote></div>
    <Link href="/" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#183451] px-5 py-3 text-sm font-bold text-white">Trouver un professionnel <ArrowRight size={15}/></Link>
  </div>;
}

function ContactPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const submitContact = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = `Nom : ${name}\nAdresse e-mail : ${email}\n\n${message}`;
    window.location.href = `mailto:contact@kazigoma.cd?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  return <div className="page-enter bg-[#f7f9fc]">
    <section className="relative isolate h-[210px] overflow-hidden bg-[#eef5fc] sm:h-[225px]">
      <div className="relative mx-auto flex h-full max-w-[1280px] items-start px-5 pt-8 sm:px-8 sm:pt-11">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#dbe9ff] px-3.5 py-2 text-[12px] font-extrabold text-[#0d5ebd]">
            <Send size={13} fill="currentColor"/>Contactez-nous
          </div>
          <h1 className="font-serif text-[38px] font-extrabold leading-none tracking-[-1.5px] text-[#183451] sm:text-[48px]">Nous sommes <span className="text-[#0d5ebd]">à l’écoute.</span></h1>
          <p className="mt-4 max-w-[500px] text-[15px] font-semibold leading-6 text-[#647384]">Une question, une suggestion ou besoin d’assistance ?<br/>Notre équipe est là pour vous aider.</p>
          <div className="mt-5 h-1 w-[68px] rounded-full bg-[#f0a126]"/>
        </div>
      </div>
    </section>

    <div className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8 sm:py-9">
      <div className="grid gap-7 lg:grid-cols-[38%_1fr]">
        <section>
          <div className="mb-7 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0d5ebd] text-white"><Headphones size={23}/></div>
            <div><h2 className="text-[20px] font-extrabold text-[#183451]">Nos coordonnées</h2><p className="mt-1 text-[13px] font-semibold text-[#697b8d]">Vous pouvez nous joindre par différents moyens.</p></div>
          </div>
          <div className="ml-1 space-y-5">
            <a href="tel:+243974839833" className="group flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0d5ebd] text-white shadow-[0_7px_18px_rgba(13,94,189,.18)]"><Phone size={21} fill="currentColor"/></div>
              <div><div className="text-[14px] font-extrabold text-[#183451]">Téléphone</div><div className="text-[14px] font-bold text-[#24518a]">+243 974 839 833</div><div className="mt-0.5 text-[12px] font-semibold text-[#7a8995]">Lun – Sam : 8h00 – 18h00</div></div>
            </a>
            <a href="mailto:contact@kazigoma.cd" className="group flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#27b7a3] text-white shadow-[0_7px_18px_rgba(39,183,163,.16)]"><Mail size={21}/></div>
              <div><div className="text-[14px] font-extrabold text-[#183451]">Email</div><div className="text-[14px] font-bold text-[#24518a]">contact@kazigoma.cd</div><div className="mt-0.5 text-[12px] font-semibold text-[#7a8995]">Réponse sous 24h</div></div>
            </a>
            <a href="https://www.google.com/maps/search/?api=1&query=Goma%2C+Nord-Kivu%2C+RDC" target="_blank" rel="noreferrer" className="group flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#ff7619] text-white shadow-[0_7px_18px_rgba(255,118,25,.16)]"><MapPin size={21} fill="currentColor"/></div>
              <div><div className="text-[14px] font-extrabold text-[#183451]">Adresse</div><div className="text-[14px] font-bold text-[#24518a]">Goma, Nord-Kivu, RDC</div><div className="mt-0.5 text-[12px] font-semibold text-[#7a8995]">Quartier Centre-Ville</div></div>
            </a>
          </div>
          <div className="mt-7 ml-1 flex items-center gap-4">
            <span className="text-[13px] font-extrabold text-[#183451]">Suivez-nous</span>
            <div className="flex gap-2.5">
              <a href="#" aria-label="Facebook" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#186bd6] text-[17px] font-extrabold text-white">f</a>
              <a href="#" aria-label="YouTube" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#ed1746] text-white"><span className="text-[14px] font-black">▶</span></a>
              <a href="#" aria-label="WhatsApp" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#20bd74] text-white"><Phone size={16} fill="currentColor"/></a>
              <a href="#" aria-label="LinkedIn" className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1474be] text-[14px] font-extrabold text-white">in</a>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-5 flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#10345c] text-white"><Mail size={22}/></div>
            <div><h2 className="text-[20px] font-extrabold text-[#183451]">Envoyez-nous un message</h2><p className="mt-1 text-[13px] font-semibold text-[#697b8d]">Remplissez le formulaire ci-dessous, nous vous répondrons rapidement.</p></div>
          </div>
          <form onSubmit={submitContact} className="grid gap-3.5">
            <div className="grid gap-3.5 sm:grid-cols-2">
              <label className="flex h-[50px] items-center gap-3 rounded-lg border border-[#dfe5e8] bg-white px-4 text-[#567089] shadow-[0_2px_8px_rgba(24,52,81,.025)]">
                <UserRound size={18} className="text-[#405d79]"/>
                <input required value={name} onChange={event=>setName(event.target.value)} placeholder="Votre nom complet *" className="min-w-0 flex-1 border-0 bg-transparent text-[13px] font-semibold outline-none placeholder:text-[#7a8995]"/>
              </label>
              <label className="flex h-[50px] items-center gap-3 rounded-lg border border-[#dfe5e8] bg-white px-4 text-[#567089] shadow-[0_2px_8px_rgba(24,52,81,.025)]">
                <Mail size={18} className="text-[#405d79]"/>
                <input required type="email" value={email} onChange={event=>setEmail(event.target.value)} placeholder="Votre adresse email *" className="min-w-0 flex-1 border-0 bg-transparent text-[13px] font-semibold outline-none placeholder:text-[#7a8995]"/>
              </label>
            </div>
            <label className="flex h-[50px] items-center gap-3 rounded-lg border border-[#dfe5e8] bg-white px-4 text-[#567089] shadow-[0_2px_8px_rgba(24,52,81,.025)]">
              <Grid2X2 size={18} className="text-[#405d79]"/>
              <select required value={subject} onChange={event=>setSubject(event.target.value)} className="min-w-0 flex-1 border-0 bg-transparent text-[13px] font-semibold outline-none">
                <option value="" disabled>Choisissez un sujet *</option>
                <option>Question générale</option>
                <option>Aide pour mon compte</option>
                <option>Inscription d’une activité</option>
                <option>Problème technique</option>
                <option>Autre demande</option>
              </select>
              <ChevronDown size={17} className="text-[#405d79]"/>
            </label>
            <label className="flex h-[138px] items-start gap-3 rounded-lg border border-[#dfe5e8] bg-white px-4 py-4 text-[#567089] shadow-[0_2px_8px_rgba(24,52,81,.025)]">
              <Pencil size={18} className="mt-0.5 shrink-0 text-[#405d79]"/>
              <textarea required value={message} onChange={event=>setMessage(event.target.value)} placeholder="Votre message *" className="h-full min-w-0 flex-1 resize-none border-0 bg-transparent text-[13px] font-semibold outline-none placeholder:text-[#7a8995]"/>
            </label>
            <button type="submit" className="ml-auto mt-1 inline-flex h-[48px] items-center justify-center gap-2.5 rounded-lg bg-[#0d5ebd] px-8 text-[13px] font-extrabold text-white shadow-[0_8px_18px_rgba(13,94,189,.18)] transition hover:-translate-y-0.5 hover:bg-[#0b4fa7]">
              <Send size={17} fill="currentColor"/>Envoyer le message
            </button>
          </form>
        </section>
      </div>
    </div>
  </div>;
}

export default App;
