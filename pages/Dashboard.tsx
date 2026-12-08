
import React from 'react';
import { useStore } from '../context/Store';
import { supabase } from '../utils/supabaseClient';
import { Briefcase, AlertCircle, CheckCircle2, TrendingUp, Clock, CalendarIcon, ChevronRight, Users, FileText, PieChart as PieChartIcon, BarChart3, Newspaper, Copy, Check } from '../components/Icons';
import { CaseStatus } from '../types';
import { StatusDonut } from '../components/StatusDonut';
import { AreaBars } from '../components/AreaBars';
import { DeadlinesLoadChart, DeadlineDayDatum } from '../components/DeadlinesLoadChart';
import { getInitials } from '../utils/textUtils';
import { getAvatarColorStyles } from '../utils/styleUtils';

const StatCard = ({ title, value, icon: Icon, trend, trendTone, color, accentBorder, subtext, onClick }: any) => {
  const { theme } = useStore();
  const isPositive = trend?.startsWith('+');
  const trendClasses =
    trendTone === 'danger'
      ? (theme === 'hybrid' ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400')
      : isPositive
        ? (theme === 'hybrid' ? 'bg-[#00a884]/20 text-[#00a884]' : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400')
        : (theme === 'hybrid' ? 'bg-[#354751] text-[#e9edef]' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400');

  return (
    <div
      onClick={onClick}
      className={`px-4 py-3 rounded-xl shadow-sm border border-l-4 ${accentBorder || 'border-l-blue-500'} hover:shadow-md transition-all duration-200 group ${
        onClick ? 'cursor-pointer' : ''
      } ${
        theme === 'hybrid'
          ? 'bg-[#2a3942] border-y-[#354751] border-r-[#354751] hover:border-y-[#425866] hover:border-r-[#425866]'
          : 'bg-white dark:bg-dark-800 border-y-slate-200 border-r-slate-200 dark:border-y-slate-700 dark:border-r-slate-700'
      }`}
    >
      {/* Linha 1: título + ícone */}
      <div className="flex justify-between items-center gap-2">
        <p className={`text-xs font-semibold uppercase tracking-wider truncate ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500 dark:text-slate-400'}`}>{title}</p>
        <div className={`p-1.5 rounded-lg shrink-0 ${color} bg-opacity-10 group-hover:scale-105 transition-transform`}>
          <Icon size={16} className={theme === 'hybrid' && color.includes('bg-slate') ? 'text-[#aebac1]' : color.replace('bg-', 'text-')} />
        </div>
      </div>
      {/* Linha 2: valor + badge + subtexto */}
      <div className="flex items-center gap-2.5 min-w-0 -mt-0.5">
        <h3 className={`text-2xl md:text-[28px] leading-none font-bold tracking-tight tabular-nums shrink-0 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{value}</h3>
        <div className="flex items-center gap-1.5 min-w-0 text-xs font-medium">
          {trend && (
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap ${trendClasses}`}>
              {isPositive && <TrendingUp size={11} />}
              {trend}
            </span>
          )}
          <span className={`truncate ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`} title={subtext}>{subtext}</span>
        </div>
      </div>
    </div>
  );
};

const decodeHTMLEntities = (text: string) => {
  if (!text) return '';
  const textArea = document.createElement('textarea');
  textArea.innerHTML = text;
  return textArea.value;
};

const LegalNewsCard = () => {
  const [news, setNews] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(true);
  const { cases, theme } = useStore(); // Just to trigger a re-render if needed, but we'll import supabase below

  React.useEffect(() => {
    const fetchNews = async () => {
      try {
        const response = await fetch('/api/conjur-rss?q=site:conjur.com.br&hl=pt-BR&gl=BR&ceid=BR:pt-419');
        
        if (!response.ok) {
          console.error("RSS fetch failed:", response.status, response.statusText);
          return;
        }

        const xmlText = await response.text();
        
        const itemRegex = /<item>([\s\S]*?)<\/item>/g;
        const items = [];
        let match;
        let count = 0;

        while ((match = itemRegex.exec(xmlText)) !== null && count < 6) {
            const itemContent = match[1];

            const titleRaw = itemContent.match(/<title>(.*?)<\/title>/)?.[1] || "";
            const linkRaw = itemContent.match(/<link>(.*?)<\/link>/)?.[1] || "";
            const pubDateRaw = itemContent.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || "";

            if (titleRaw && linkRaw) {
                // Clean CDATA and whitespace
                let cleanTitle = titleRaw.replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();
                cleanTitle = cleanTitle.replace(/ - Consultor Jurídico$/, '');
                const cleanLink = linkRaw.replace(/^<!\[CDATA\[/, '').replace(/\]\]>$/, '').trim();

                let formattedTime = '';
                if (pubDateRaw) {
                    try {
                        const dateObj = new Date(pubDateRaw);
                        if (!isNaN(dateObj.getTime())) {
                            formattedTime = dateObj.toLocaleTimeString('pt-BR', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: false
                            });
                        }
                    } catch (e) { }
                }

                items.push({
                    title: cleanTitle,
                    link: cleanLink,
                    time: formattedTime || "--:--"
                });
                count++;
            }
        }
        
        setNews(items);
      } catch (error) {
        console.error('Error fetching news:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchNews();
  }, []);

  return (
    <div className={`rounded-xl shadow-sm border p-4 md:p-5 flex flex-col overflow-hidden ${
      theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
    }`}>
      <div className="flex justify-between items-center mb-3.5">
        <h3 className={`text-base font-bold flex items-center gap-2 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
          <Newspaper size={18} className={theme === 'hybrid' ? 'text-[#00a884]' : 'text-primary-500'} /> Notícias Jurídicas
        </h3>
        <span className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider ${theme === 'hybrid' ? 'bg-[#111b21] text-[#aebac1]' : 'bg-slate-100 dark:bg-dark-900 text-slate-400'}`}>ConJur RSS</span>
      </div>

      <div className="space-y-1.5 overflow-y-auto custom-scrollbar pr-1">
        {loading ? (
          <div className="flex items-center justify-center h-full gap-2 text-slate-400">
            <div className={`w-4 h-4 border-2 border-t-transparent rounded-full animate-spin ${theme === 'hybrid' ? 'border-[#00a884]' : 'border-primary-500'}`}></div>
            <span className="text-sm">Carregando notícias...</span>
          </div>
        ) : news.length > 0 ? (
          news.map((item, idx) => (
            <a
              key={idx}
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className={`block group p-3 -mx-2 rounded-lg transition-all border border-transparent ${
                theme === 'hybrid' 
                  ? 'hover:bg-[#354751] hover:border-[#425866]'
                  : 'hover:bg-slate-50 dark:hover:bg-dark-900/50 hover:border-slate-100 dark:hover:border-slate-800'
              }`}
            >
              <div className="flex gap-3">
                <div className="flex-1">
                  <p className={`text-sm font-medium transition-colors leading-snug ${
                    theme === 'hybrid' 
                      ? 'text-[#d1d7db] group-hover:text-[#00a884]' 
                      : 'text-slate-700 dark:text-slate-300 group-hover:text-primary-600 dark:group-hover:text-primary-400'
                  }`}>
                    <span className={`text-[10px] font-bold mr-2 tabular-nums ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>{item.time} —</span>
                    {decodeHTMLEntities(item.title)}
                  </p>
                </div>
                <ChevronRight size={14} className={`transition-all self-center shrink-0 group-hover:translate-x-1 ${theme === 'hybrid' ? 'text-[#aebac1] group-hover:text-[#00a884]' : 'text-slate-300 group-hover:text-primary-400'}`} />
              </div>
            </a>
          ))
        ) : (
          <div className={`text-center py-8 italic text-xs ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>Não foi possível carregar as notícias.</div>
        )}
      </div>
    </div>
  );
};

export const Dashboard: React.FC<{ setPage?: (page: string) => void }> = ({ setPage }) => {
  const { theme, isDarkMode, currentUser, setPendingAction, cases, clients, deadlines, appointments, teamMembers } = useStore();
  const [copiedDeadlineId, setCopiedDeadlineId] = React.useState<string | null>(null);
  const [upcomingScope, setUpcomingScope] = React.useState<'all' | 'mine'>('all');

  const handleCopyProcess = (e: React.MouseEvent, processNum: string, deadlineId: string) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(processNum);
    setCopiedDeadlineId(deadlineId);
    setTimeout(() => setCopiedDeadlineId(prev => (prev === deadlineId ? null : prev)), 1500);
  };

  // --- Metrics Calculation ---
  const activeCases = cases.filter(c => c.status === CaseStatus.Active).length;
  const archivedCases = cases.filter(c => c.status === CaseStatus.Archived).length;
  const totalCasesCount = activeCases + archivedCases;

  const openDeadlines = deadlines.filter(d => !d.isDone && d.status !== 'Canceled');
  const pendingDeadlines = openDeadlines.length;
  const urgentDeadlines = openDeadlines.filter(d => d.priority === 'High').length;

  const today = new Date().toLocaleDateString('en-CA'); // Local YYYY-MM-DD
  const nextWeekDate = new Date();
  nextWeekDate.setDate(nextWeekDate.getDate() + 7);
  const nextWeek = nextWeekDate.toLocaleDateString('en-CA');

  const overdueDeadlinesCount = openDeadlines.filter(d => d.dueDate < today).length;
  const todayDeadlinesCount = openDeadlines.filter(d => d.dueDate === today).length;
  const weekDeadlinesCount = openDeadlines.filter(d => d.dueDate > today && d.dueDate <= nextWeek).length;

  const todayItems = [
    ...openDeadlines.filter(d => d.dueDate === today),
    ...appointments.filter(a => a.date.startsWith(today))
  ].length;
  const totalClients = clients.length;

  // --- Trends (Real Data) ---
  const nowDate = new Date();
  const currentMonthPrefix = today.slice(0, 7); // YYYY-MM
  const sevenDaysAgoKey = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 7).toLocaleDateString('en-CA');

  const newCasesThisMonth = cases.filter(c => (c.createdAt || '').startsWith(currentMonthPrefix)).length;
  const doneDeadlinesLast7Days = deadlines.filter(
    d => (d.isDone || d.status === 'Done') && ((d.updatedAt || d.dueDate || '').slice(0, 10) >= sevenDaysAgoKey)
  ).length;
  const weekAgendaItemsCount =
    openDeadlines.filter(d => d.dueDate >= today && d.dueDate <= nextWeek).length +
    appointments.filter(a => a.date.slice(0, 10) >= today && a.date.slice(0, 10) <= nextWeek).length;
  const newClientsThisMonth = clients.filter(c => (c.createdAt || '').startsWith(currentMonthPrefix)).length;

  // --- Chart 1: Status (Active vs Archived only) ---
  const statusData = [
    { name: 'Ativos', value: activeCases, color: '#3b82f6' }, // Blue
    { name: 'Arquivados', value: archivedCases, color: '#94a3b8' }, // Slate
  ];

  // --- Chart 2: Cases by Area (All areas) ---
  const areaCounts = cases.reduce((acc, curr) => {
    const area = curr.area || 'Outros';
    const currentCount = acc[area] || 0;
    acc[area] = currentCount + 1;
    return acc;
  }, {} as Record<string, number>);

  const totalAreasCases = cases.length || 1;
  const areaData = Object.entries(areaCounts)
    .map(([name, value]) => ({
      name,
      value: Number(value),
      label: `${value} (${Math.round((Number(value) / totalAreasCases) * 100)}%)`,
    }))
    .sort((a, b) => b.value - a.value);

  const AREA_COLORS = [
    '#3b82f6',
    '#10b981',
    '#8b5cf6',
    '#f59e0b',
    '#ec4899',
    '#06b6d4',
    '#6366f1',
    '#14b8a6',
    '#f97316',
    '#64748b',
  ];

  const tooltipContentStyle = theme === 'hybrid'
    ? {
        backgroundColor: '#111b21',
        borderRadius: '8px',
        border: '1px solid #354751',
        color: '#e9edef',
        fontSize: '12px',
        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.3)'
      }
    : {
        backgroundColor: '#ffffff',
        borderRadius: '8px',
        border: '1px solid #e2e8f0',
        color: '#0f172a',
        fontSize: '12px',
        boxShadow: '0 10px 15px -3px rgba(15, 23, 42, 0.1)'
      };

  // --- Upcoming Deadlines Logic ---
  const upcomingDeadlines = deadlines
    .filter(d => !d.isDone && d.status !== 'Canceled' && d.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 12);

  // --- Greeting, User Name & Personal Deadlines ---
  const currentHour = new Date().getHours();
  const timeGreeting = currentHour < 12 ? 'Bom dia' : currentHour < 18 ? 'Boa tarde' : 'Boa noite';
  const rawFirstName = currentUser?.name?.trim().split(/\s+/)[0] || '';
  const displayFirstName = rawFirstName && rawFirstName.toLowerCase() !== 'usuário' ? rawFirstName : '';

  const myTeamIds = new Set<string>();
  if (currentUser?.id) myTeamIds.add(currentUser.id);
  if (currentUser) {
    const userEmail = currentUser.email?.trim().toLowerCase();
    const userName = currentUser.name?.trim().toLowerCase();
    for (const member of teamMembers) {
      if (
        member.id === currentUser.id ||
        (userEmail && member.email?.trim().toLowerCase() === userEmail) ||
        (userName && member.name?.trim().toLowerCase() === userName)
      ) {
        myTeamIds.add(member.id);
      }
    }
  }

  const isAssignedToMe = (d: (typeof deadlines)[number]) => {
    if (d.assignedIds && d.assignedIds.length > 0) {
      return d.assignedIds.some(id => myTeamIds.has(id));
    }
    return Boolean(d.assignedTo && myTeamIds.has(d.assignedTo));
  };

  const myOpenDeadlines = openDeadlines.filter(isAssignedToMe);
  const myTodayDeadlinesCount = myOpenDeadlines.filter(d => d.dueDate === today).length;
  const myOverdueDeadlinesCount = myOpenDeadlines.filter(d => d.dueDate < today).length;

  const displayedUpcomingDeadlines = (upcomingScope === 'mine' ? myOpenDeadlines : openDeadlines)
    .filter(d => d.dueDate >= today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, 12);

  const formattedTodayLabel = (() => {
    const raw = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
  })();

  const next14DaysData: DeadlineDayDatum[] = (() => {
    const shortWeekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const base = new Date();
    return Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + idx);
      const dateKey = d.toLocaleDateString('en-CA');
      const dayOfWeek = d.getDay();
      return {
        dateKey,
        dayNum: String(d.getDate()).padStart(2, '0'),
        monthNum: String(d.getMonth() + 1).padStart(2, '0'),
        weekdayShort: shortWeekdays[dayOfWeek],
        isToday: idx === 0,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
        count: openDeadlines.filter(dl => dl.dueDate === dateKey).length,
      };
    });
  })();
  const totalNext14Days = next14DaysData.reduce((sum, item) => sum + item.count, 0);

  // --- Recent Activity Logic (Real Data) ---
  const recentCases = [...cases]
    .sort((a, b) => new Date(b.lastUpdate).getTime() - new Date(a.lastUpdate).getTime())
    .slice(0, 5); // Increased to 5 for better alignment

    return (
        <div className={`animate-fade-in pb-20 relative min-h-full flex flex-col ${theme === 'hybrid' ? 'bg-[#222e35]' : ''}`}>
      {/* Header - Sticky on Desktop, Scrollable on Mobile */}
      <div className={`md:sticky md:top-0 z-40 md:z-50 px-4 md:px-8 pt-4 md:pt-6 pb-4 border-b transition-colors shadow-sm no-print ${theme === 'hybrid'
          ? 'bg-[#202c33] border-emerald-500/20'
          : 'bg-slate-50 dark:bg-dark-950 border-slate-200 dark:border-slate-800'
          }`}>
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h1 className={`text-2xl md:text-3xl font-bold tracking-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Dashboard</h1>
            <p className={`text-sm mt-1 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500 dark:text-slate-400'}`}>
              {timeGreeting}{displayFirstName ? `, ${displayFirstName}` : ''} —{' '}
              {myTodayDeadlinesCount > 0 || myOverdueDeadlinesCount > 0 ? (
                <>
                  você tem{' '}
                  {myTodayDeadlinesCount > 0 && (
                    <span className={`font-semibold ${theme === 'hybrid' ? 'text-amber-300' : 'text-amber-600'}`}>
                      {myTodayDeadlinesCount} {myTodayDeadlinesCount === 1 ? 'prazo hoje' : 'prazos hoje'}
                    </span>
                  )}
                  {myTodayDeadlinesCount > 0 && myOverdueDeadlinesCount > 0 && ' e '}
                  {myOverdueDeadlinesCount > 0 && (
                    <span className={`font-semibold ${theme === 'hybrid' ? 'text-rose-300' : 'text-rose-600'}`}>
                      {myOverdueDeadlinesCount} {myOverdueDeadlinesCount === 1 ? 'atrasado' : 'atrasados'}
                    </span>
                  )}
                  .
                </>
              ) : (
                'seus prazos estão em dia.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
            {/* Compact Quick Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingAction('newCase')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-600/20 transition-all active:scale-95"
              >
                <Briefcase size={14} />
                <span>Novo Processo</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingAction('newClient')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-600/20 transition-all active:scale-95"
              >
                <Users size={14} />
                <span>Novo Contato</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingAction('newDeadline')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 shadow-sm shadow-amber-500/20 transition-all active:scale-95"
              >
                <Clock size={14} />
                <span>Novo Prazo</span>
              </button>
            </div>

            <div className={`hidden sm:block h-8 w-px ${theme === 'hybrid' ? 'bg-[#354751]' : 'bg-slate-200 dark:bg-slate-800'}`} />

            <div className="text-left sm:text-right">
              <p className={`text-[10px] font-bold uppercase tracking-wider leading-none mb-1 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>Hoje</p>
              <p className={`text-sm font-bold leading-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                {formattedTodayLabel}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 md:px-7 pt-4 pb-10 flex-1 flex flex-col">

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
          <StatCard
            title="Processos Ativos"
            value={activeCases}
            icon={Briefcase}
            trend={newCasesThisMonth > 0 ? `+${newCasesThisMonth} mês` : 'Carteira'}
            color="bg-blue-500 text-blue-600"
            accentBorder="border-l-blue-500"
            subtext="Em andamento"
            onClick={() => setPage?.('cases')}
          />
          <StatCard
            title="Prazos Pendentes"
            value={pendingDeadlines}
            icon={AlertCircle}
            trend={
              overdueDeadlinesCount > 0
                ? `${overdueDeadlinesCount} ${overdueDeadlinesCount === 1 ? 'Atrasado' : 'Atrasados'}`
                : doneDeadlinesLast7Days > 0
                  ? `+${doneDeadlinesLast7Days} feitos`
                  : (urgentDeadlines > 0 ? `${urgentDeadlines} Urgentes` : 'Em dia')
            }
            trendTone={overdueDeadlinesCount > 0 ? 'danger' : undefined}
            color={overdueDeadlinesCount > 0 ? 'bg-rose-500 text-rose-600' : 'bg-amber-500 text-amber-600'}
            accentBorder={overdueDeadlinesCount > 0 ? 'border-l-rose-500' : 'border-l-amber-500'}
            subtext={
              doneDeadlinesLast7Days > 0 && overdueDeadlinesCount > 0
                ? `${doneDeadlinesLast7Days} feitos (7d)`
                : (todayDeadlinesCount > 0 ? `${todayDeadlinesCount} hoje` : 'Próximos dias')
            }
            onClick={() => setPage?.('deadlines')}
          />
          <StatCard
            title="Calendário Hoje"
            value={todayItems}
            icon={CalendarIcon}
            trend={weekAgendaItemsCount > 0 ? `${weekAgendaItemsCount} na semana` : 'Livre'}
            color="bg-purple-500 text-purple-600"
            accentBorder="border-l-purple-500"
            subtext="Próx. 7 dias"
            onClick={() => setPage?.('calendario')}
          />
          <StatCard
            title="Total de Contatos"
            value={totalClients}
            icon={Users}
            trend={newClientsThisMonth > 0 ? `+${newClientsThisMonth} mês` : 'Base'}
            color="bg-emerald-500 text-emerald-600"
            accentBorder="border-l-emerald-500"
            subtext="Clientes e partes"
            onClick={() => setPage?.('clients')}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

          {/* Center Column (Charts & Activity) */}
          <div className="lg:col-span-2 space-y-5">

            {/* Charts Row */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Chart 1: Status Distribution */}
              <div className={`rounded-xl shadow-sm border p-4 md:p-5 flex flex-col ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                <div className="flex justify-between items-center mb-3">
                  <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                    <PieChartIcon size={16} className={theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'} /> Status dos Processos
                  </h3>
                  {totalCasesCount > 0 && (
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full tabular-nums ${
                      theme === 'hybrid' ? 'bg-[#00a884]/15 text-[#00a884]' : 'bg-blue-50 text-blue-700'
                    }`}>
                      {Math.round((activeCases / totalCasesCount) * 100)}% ativos
                    </span>
                  )}
                </div>
                <div className="w-full flex-1 flex items-center justify-center">
                  {totalCasesCount > 0 ? (
                    <StatusDonut
                      active={activeCases}
                      archived={archivedCases}
                      theme={theme}
                      onNavigate={setPage ? () => setPage('cases') : undefined}
                    />
                  ) : (
                    <div className={`h-52 flex items-center justify-center text-xs ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>
                      Sem processos cadastrados
                    </div>
                  )}
                </div>
              </div>

              {/* Chart 2: Areas Distribution (All Areas Horizontal Bar Chart) */}
              <div className={`rounded-xl shadow-sm border p-4 md:p-5 flex flex-col ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                <div className="flex justify-between items-center mb-3">
                  <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                    <BarChart3 size={16} className={theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'} /> Áreas ({areaData.length})
                  </h3>
                  {areaData.length > 0 && (
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full tabular-nums truncate max-w-[55%] ${
                        theme === 'hybrid' ? 'bg-[#00a884]/15 text-[#00a884]' : 'bg-blue-50 text-blue-700'
                      }`}
                      title={`Área líder: ${areaData[0].name}`}
                    >
                      Líder: {areaData[0].name} {Math.round((areaData[0].value / totalAreasCases) * 100)}%
                    </span>
                  )}
                </div>
                <div className="w-full flex-1 flex items-center">
                  <AreaBars
                    areas={areaData.map((a, i) => ({ name: a.name, value: a.value, color: AREA_COLORS[i % AREA_COLORS.length] }))}
                    total={cases.length}
                    theme={theme}
                    onNavigate={setPage ? () => setPage('cases') : undefined}
                  />
                </div>
              </div>
            </div>

            {/* Legal News Widget */}
            <LegalNewsCard />

            {/* Recent Activity (Real Data) */}
            <div className={`rounded-xl shadow-sm border p-4 md:p-5 ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
              <div className="flex justify-between items-center mb-3.5">
                <h3 className={`text-base font-bold ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Últimas Movimentações</h3>
                {setPage && (
                  <button
                    type="button"
                    onClick={() => setPage('cases')}
                    className={`text-xs font-semibold inline-flex items-center gap-1 transition-colors ${theme === 'hybrid' ? 'text-[#00a884] hover:text-[#25d366]' : 'text-blue-600 hover:text-blue-700'}`}
                  >
                    Ver todos <ChevronRight size={14} />
                  </button>
                )}
              </div>
              <div className="space-y-2.5">
                {recentCases.map(c => (
                  <div
                    key={c.id}
                    onClick={() => setPendingAction(`editCase:${c.id}`)}
                    className={`flex gap-4 group cursor-pointer p-2 -mx-2 rounded-lg transition-colors ${
                      theme === 'hybrid' ? 'hover:bg-[#354751]' : 'hover:bg-slate-50 dark:hover:bg-dark-800/40'
                    }`}
                  >
                    <div className="flex flex-col items-center pt-1">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center border shrink-0 transition-colors ${
                        theme === 'hybrid' 
                          ? 'bg-[#111b21] border-[#354751] text-[#00a884] group-hover:bg-[#202c33]' 
                          : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 border-blue-100 dark:border-blue-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/40'
                      }`}>
                        <FileText size={14} />
                      </div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start">
                        <p className={`text-sm font-bold truncate transition-colors ${
                          theme === 'hybrid' 
                            ? 'text-[#e9edef] group-hover:text-[#00a884]' 
                            : 'text-slate-900 dark:text-white group-hover:text-primary-600 dark:group-hover:text-primary-400'
                        }`}>
                          {c.clientName} vs {c.opposingParty}
                        </p>
                        <span className={`text-[10px] whitespace-nowrap ml-2 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>{new Date(c.lastUpdate).toLocaleDateString()}</span>
                      </div>
                      <div className={`text-xs mt-0.5 flex items-center gap-1.5 min-w-0 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                        <span className="truncate tabular-nums">{c.number}</span>
                        {c.number && (
                          <button
                            type="button"
                            onClick={(e) => handleCopyProcess(e, c.number, `recent-${c.id}`)}
                            title="Copiar número do processo"
                            className={`shrink-0 p-0.5 rounded transition-colors ${
                              copiedDeadlineId === `recent-${c.id}`
                                ? 'text-emerald-600'
                                : theme === 'hybrid'
                                  ? 'text-[#8696a0] hover:text-[#e9edef]'
                                  : 'text-slate-400 hover:text-slate-700'
                            }`}
                          >
                            {copiedDeadlineId === `recent-${c.id}` ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}
                          </button>
                        )}
                        <span className={theme === 'hybrid' ? 'text-[#354751]' : 'text-slate-300 dark:text-slate-600'}>•</span>
                        <span className="truncate">{c.court}</span>
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={`text-[10px] px-2 py-0.5 rounded border ${
                          theme === 'hybrid' 
                            ? 'bg-[#111b21] text-[#8696a0] border-[#354751]' 
                            : 'bg-slate-100 dark:bg-dark-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}>{c.area}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded border ${
                          c.status === 'Ativo' 
                            ? (theme === 'hybrid' ? 'bg-[#00a884]/10 text-[#00a884] border-[#00a884]/20' : 'bg-blue-50 text-blue-600 border-blue-100 dark:bg-blue-900/20 dark:border-blue-800') 
                            : c.status === 'Arquivado' 
                              ? (theme === 'hybrid' ? 'bg-[#354751] text-[#8696a0] border-[#425866]' : 'bg-slate-50 text-slate-600 border-slate-100 dark:bg-dark-900 dark:border-slate-700') 
                              : (theme === 'hybrid' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' : 'bg-amber-50 text-amber-600 border-amber-100')
                          }`}>
                          {c.status}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                {recentCases.length === 0 && (
                  <p className={`text-sm text-center italic py-4 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>Nenhuma atividade recente registrada.</p>
                )}
              </div>
            </div>
          </div>

          {/* Right Sidebar Widgets */}
          <div className="space-y-5">

            {/* Upcoming Deadlines Widget */}
            <div className={`rounded-xl shadow-sm border p-4 md:p-5 ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
              <div className="flex justify-between items-center gap-2 mb-3">
                <h3 className={`text-base font-bold flex items-center gap-2 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                  <Clock size={17} className={theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'} /> Prazos Próximos
                </h3>
                <div className="flex items-center gap-2">
                  <div className={`inline-flex p-0.5 rounded-lg border text-[10.5px] font-bold ${
                    theme === 'hybrid' ? 'bg-[#202c33] border-[#354751]' : 'bg-slate-100 border-slate-200'
                  }`}>
                    <button
                      type="button"
                      onClick={() => setUpcomingScope('all')}
                      className={`px-2 py-0.5 rounded-md transition-colors ${
                        upcomingScope === 'all'
                          ? (theme === 'hybrid' ? 'bg-[#00a884] text-[#111b21]' : 'bg-white text-slate-900 shadow-sm')
                          : (theme === 'hybrid' ? 'text-[#aebac1] hover:text-white' : 'text-slate-500 hover:text-slate-800')
                      }`}
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setUpcomingScope('mine')}
                      className={`px-2 py-0.5 rounded-md transition-colors ${
                        upcomingScope === 'mine'
                          ? (theme === 'hybrid' ? 'bg-[#00a884] text-[#111b21]' : 'bg-white text-slate-900 shadow-sm')
                          : (theme === 'hybrid' ? 'text-[#aebac1] hover:text-white' : 'text-slate-500 hover:text-slate-800')
                      }`}
                    >
                      Meus
                    </button>
                  </div>
                  {setPage && (
                    <button
                      type="button"
                      onClick={() => setPage('deadlines')}
                      className={`text-xs font-semibold inline-flex items-center gap-0.5 transition-colors ${theme === 'hybrid' ? 'text-[#00a884] hover:text-[#25d366]' : 'text-blue-600 hover:text-blue-700'}`}
                    >
                      Ver todos <ChevronRight size={14} />
                    </button>
                  )}
                </div>
              </div>

              {(overdueDeadlinesCount > 0 || todayDeadlinesCount > 0 || weekDeadlinesCount > 0) && (
                <div className="flex flex-wrap items-center gap-1.5 mb-3">
                  {overdueDeadlinesCount > 0 && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${theme === 'hybrid' ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-100 text-rose-700'}`}>
                      {overdueDeadlinesCount} atrasado{overdueDeadlinesCount > 1 ? 's' : ''}
                    </span>
                  )}
                  {todayDeadlinesCount > 0 && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${theme === 'hybrid' ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-700'}`}>
                      {todayDeadlinesCount} hoje
                    </span>
                  )}
                  {weekDeadlinesCount > 0 && (
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${theme === 'hybrid' ? 'bg-[#00a884]/20 text-[#00a884]' : 'bg-blue-100 text-blue-700'}`}>
                      {weekDeadlinesCount} próx. 7 dias
                    </span>
                  )}
                </div>
              )}

              <div className="space-y-3.5">
                {displayedUpcomingDeadlines.length === 0 ? (
                  <div className="text-center py-8">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-2 ${
                      theme === 'hybrid' ? 'bg-[#00a884]/10 text-[#00a884]' : 'bg-green-50 dark:bg-green-900/20 text-green-500'
                    }`}>
                      <CheckCircle2 size={24} />
                    </div>
                    <p className={`text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                      {upcomingScope === 'mine' ? 'Nenhum prazo atribuído a você.' : 'Tudo em dia!'}
                    </p>
                  </div>
                ) : (() => {
                  const SHORT_WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                  const now = new Date();
                  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
                  const tomorrow = tomorrowDate.toLocaleDateString('en-CA');

                  // End of current calendar week (Sunday) & end of next calendar week (following Sunday)
                  const dayOfWeek = now.getDay(); // 0=Sun..6=Sat
                  const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
                  const thisWeekEndDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday);
                  const thisWeekEnd = thisWeekEndDate.toLocaleDateString('en-CA');
                  const nextWeekEndDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + daysUntilSunday + 7);
                  const nextWeekEnd = nextWeekEndDate.toLocaleDateString('en-CA');

                  const groups = [
                    {
                      key: 'today',
                      label: `Hoje • ${SHORT_WEEKDAYS[now.getDay()]}`,
                      hideDate: true,
                      isTodayGroup: true,
                      barClass: 'border-l-amber-500',
                      headerClass: theme === 'hybrid' ? 'text-amber-300' : 'text-amber-600',
                      dotClass: 'bg-amber-500',
                      items: displayedUpcomingDeadlines.filter(d => d.dueDate === today),
                    },
                    {
                      key: 'tomorrow',
                      label: `Amanhã • ${SHORT_WEEKDAYS[tomorrowDate.getDay()]}`,
                      hideDate: true,
                      isTodayGroup: false,
                      barClass: 'border-l-blue-500',
                      headerClass: theme === 'hybrid' ? 'text-blue-300' : 'text-blue-600',
                      dotClass: 'bg-blue-500',
                      items: displayedUpcomingDeadlines.filter(d => d.dueDate === tomorrow),
                    },
                    {
                      key: 'thisWeek',
                      label: 'Esta semana',
                      hideDate: false,
                      isTodayGroup: false,
                      barClass: theme === 'hybrid' ? 'border-l-[#00a884]' : 'border-l-emerald-500',
                      headerClass: theme === 'hybrid' ? 'text-[#00a884]' : 'text-emerald-600',
                      dotClass: theme === 'hybrid' ? 'bg-[#00a884]' : 'bg-emerald-500',
                      items: displayedUpcomingDeadlines.filter(d => d.dueDate > tomorrow && d.dueDate <= thisWeekEnd),
                    },
                    {
                      key: 'nextWeek',
                      label: 'Próxima semana',
                      hideDate: false,
                      isTodayGroup: false,
                      barClass: theme === 'hybrid' ? 'border-l-[#00a884]' : 'border-l-emerald-500',
                      headerClass: theme === 'hybrid' ? 'text-[#00a884]' : 'text-emerald-600',
                      dotClass: theme === 'hybrid' ? 'bg-[#00a884]' : 'bg-emerald-500',
                      items: displayedUpcomingDeadlines.filter(d => d.dueDate > thisWeekEnd && d.dueDate > tomorrow && d.dueDate <= nextWeekEnd),
                    },
                    {
                      key: 'later',
                      label: 'Mais adiante',
                      hideDate: false,
                      isTodayGroup: false,
                      barClass: theme === 'hybrid' ? 'border-l-[#8696a0]' : 'border-l-slate-300',
                      headerClass: theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500',
                      dotClass: 'bg-slate-400',
                      items: displayedUpcomingDeadlines.filter(d => d.dueDate > nextWeekEnd),
                    },
                  ].filter(g => g.items.length > 0);

                  return groups.map(group => (
                    <div key={group.key}>
                      <div className="flex items-center justify-between mb-1.5 px-0.5">
                        <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${group.headerClass}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${group.dotClass}`} />
                          {group.label}
                        </span>
                        <span className={`text-[10px] font-semibold tabular-nums ${theme === 'hybrid' ? 'text-[#8696a0]' : 'text-slate-400'}`}>
                          {group.items.length}
                        </span>
                      </div>
                      <div className="space-y-1.5">
                        {group.items.map(deadline => {
                          const [y, m, d] = deadline.dueDate.split('-');
                          const itemDateObj = new Date(Number(y), Number(m) - 1, Number(d));
                          const shortDay = !isNaN(itemDateObj.getTime()) ? SHORT_WEEKDAYS[itemDateObj.getDay()] : '';
                          const isUrgent = deadline.priority === 'High';
                          const associatedCase = cases.find(c => c.id === deadline.caseId);
                          const clientName = associatedCase ? associatedCase.clientName : (deadline.customerName || 'Avulso');
                          const processNumber = associatedCase ? associatedCase.number : '';
                          const timeStr = (deadline.startTime || '09:00').slice(0, 5);
                          const assignedList = (deadline.assignedIds && deadline.assignedIds.length > 0
                            ? deadline.assignedIds
                            : deadline.assignedTo ? [deadline.assignedTo] : []
                          )
                            .map(id => teamMembers.find(t => t.id === id))
                            .filter(Boolean) as typeof teamMembers;

                          return (
                            <div
                              key={deadline.id}
                              onClick={() => setPendingAction(`editDeadline:${deadline.id}`)}
                              className={`flex items-stretch justify-between gap-2 pl-2.5 pr-2.5 py-2 rounded-lg border-l-[3px] cursor-pointer group transition-colors ${
                                isUrgent ? 'border-l-rose-500' : group.barClass
                              } ${
                                group.isTodayGroup
                                  ? (theme === 'hybrid'
                                      ? 'bg-amber-500/10 hover:bg-amber-500/15'
                                      : 'bg-amber-50/75 hover:bg-amber-50 dark:bg-amber-900/15 dark:hover:bg-amber-900/25')
                                  : (theme === 'hybrid'
                                      ? 'bg-[#202c33]/70 hover:bg-[#354751]'
                                      : 'bg-slate-50/80 hover:bg-slate-100/90 dark:bg-dark-900/50 dark:hover:bg-dark-900')
                              }`}
                            >
                              <div className="flex-1 min-w-0">
                                <p
                                  className={`text-[13px] font-bold truncate leading-snug transition-colors ${
                                    theme === 'hybrid'
                                      ? 'text-[#e9edef] group-hover:text-[#00a884]'
                                      : 'text-slate-900 dark:text-white group-hover:text-blue-600'
                                  }`}
                                  title={deadline.title}
                                >
                                  {deadline.title}
                                </p>
                                <p
                                  className={`text-xs font-medium truncate mt-0.5 ${theme === 'hybrid' ? 'text-[#d1d7db]' : 'text-slate-600 dark:text-slate-400'}`}
                                  title={clientName}
                                >
                                  {clientName}
                                </p>
                                {processNumber && (
                                  <div className="flex items-center gap-1 mt-0.5 min-w-0">
                                    <span className={`text-[10.5px] truncate tabular-nums ${theme === 'hybrid' ? 'text-[#8696a0]' : 'text-slate-400'}`}>
                                      {processNumber}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={(e) => handleCopyProcess(e, processNumber, deadline.id)}
                                      title="Copiar número do processo"
                                      className={`shrink-0 p-0.5 rounded transition-colors ${
                                        copiedDeadlineId === deadline.id
                                          ? 'text-emerald-600'
                                          : theme === 'hybrid'
                                            ? 'text-[#8696a0] hover:text-[#e9edef]'
                                            : 'text-slate-400 hover:text-slate-700'
                                      }`}
                                    >
                                      {copiedDeadlineId === deadline.id ? <Check size={11} strokeWidth={3} /> : <Copy size={11} />}
                                    </button>
                                  </div>
                                )}
                              </div>
                              <div className="flex flex-col items-end justify-between shrink-0 tabular-nums">
                                <div className="text-right">
                                  {!group.hideDate ? (
                                    <p className={`text-[11px] font-bold leading-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-700 dark:text-slate-300'}`}>
                                      {shortDay ? `${shortDay}, ` : ''}{d}/{m}
                                    </p>
                                  ) : null}
                                  <p className={`text-[10.5px] font-semibold leading-tight ${
                                    group.hideDate
                                      ? (theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-700 dark:text-slate-300')
                                      : (theme === 'hybrid' ? 'text-[#8696a0]' : 'text-slate-400')
                                  }`}>
                                    {timeStr}
                                  </p>
                                </div>
                                {assignedList.length > 0 && (
                                  <div className="flex -space-x-1.5 items-center mt-1">
                                    {assignedList.slice(0, 2).map(member => (
                                      <div
                                        key={member.id}
                                        title={member.name}
                                        className={`w-5 h-5 rounded-full border flex items-center justify-center text-[8px] font-bold overflow-hidden shadow-sm ${getAvatarColorStyles(member.avatarColor || 'blue')}`}
                                      >
                                        {member.photo ? (
                                          <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                                        ) : (
                                          getInitials(member.name, member.initials)
                                        )}
                                      </div>
                                    ))}
                                    {assignedList.length > 2 && (
                                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center text-[8px] font-bold ${
                                        theme === 'hybrid' ? 'bg-[#111b21] border-[#354751] text-[#aebac1]' : 'bg-slate-100 border-slate-200 text-slate-600'
                                      }`}>
                                        +{assignedList.length - 2}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>

            {/* 14-Day Deadlines Load Chart */}
            <div className={`rounded-xl shadow-sm border p-4 md:p-5 flex flex-col ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
              <div className="flex justify-between items-center mb-2">
                <h3 className={`text-sm font-bold uppercase tracking-wider flex items-center gap-2 ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                  <BarChart3 size={16} className={theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'} /> Carga • Próx. 14 Dias
                </h3>
                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full tabular-nums ${
                  theme === 'hybrid' ? 'bg-[#00a884]/15 text-[#00a884]' : 'bg-blue-50 text-blue-700'
                }`}>
                  {totalNext14Days} {totalNext14Days === 1 ? 'prazo' : 'prazos'}
                </span>
              </div>
              <DeadlinesLoadChart
                days={next14DaysData}
                theme={theme}
                onNavigate={setPage ? () => setPage('deadlines') : undefined}
              />
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
