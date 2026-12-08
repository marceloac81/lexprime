import React, { useRef, useState, useMemo } from 'react';
import { useStore } from '../context/Store';
import {
    Download, Moon, Sun, Trash2, User, Shield, ChevronRight, CheckCircle2, AlertCircle,
    Upload, CalendarIcon, Clock, Search, RefreshCw, Briefcase, Users, Edit, X, Check,
    Camera, Plus, Phone, MapPin
} from '../components/Icons';
import { Database, Receipt as ReceiptIcon, FileArchive, FileJson, Sparkles, Scale } from 'lucide-react';
import { TeamMember, Holiday, ActivityLog } from '../types';
import {
    generateContactsCSV, generateCasesCSV, generateDeadlinesCSV, generateTeamCSV,
    generateHolidaysCSV, generateReceiptsCSV, generateActivityLogsCSV,
    downloadCSV,
    parseContactsCSV, parseCasesCSV, parseDeadlinesCSV, parseTeamCSV, parseHolidaysCSV
} from '../utils/importHelpers';
import { downloadZip } from '../utils/zipUtils';
import { DEFAULT_HOLIDAYS, formatDate, generateRecessoForense } from '../utils/dateUtils';
import { getInitials, normalizeText } from '../utils/textUtils';
import { AVATAR_COLORS, getAvatarColorStyles } from '../utils/styleUtils';
import { compressAvatarDataUrl } from '../utils/imageUtils';

type SettingsTab = 'overview' | 'holidays' | 'audit';
type CsvImportType = 'clients' | 'cases' | 'deadlines' | 'team' | 'holidays';

const maskCPF = (value: string) =>
    value
        .replace(/\D/g, '')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1');

const maskPhone = (value: string) => {
    let v = value.replace(/\D/g, '');
    if (v.length > 11) v = v.slice(0, 11);
    if (v.length > 10) return v.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
    if (v.length > 6) return v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3');
    if (v.length > 2) return v.replace(/^(\d{2})(\d{0,5}).*/, '($1) $2');
    return v;
};

const getUtcWeekdayLabel = (dateStr: string): string => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    const label = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', timeZone: 'UTC' }).format(utcDate);
    return label ? label.charAt(0).toUpperCase() + label.slice(1) : '';
};

const isUtcWeekend = (dateStr: string): boolean => {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
    const [y, m, d] = dateStr.split('-').map(Number);
    const day = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return day === 0 || day === 6;
};

const getModuleMeta = (tableName: string) => {
    switch (tableName) {
        case 'cases':
            return { label: 'Processo', badgeLight: 'bg-blue-50 text-blue-700 border-blue-200', badgeHybrid: 'bg-blue-500/15 text-blue-300 border-blue-500/30' };
        case 'clients':
            return { label: 'Contato', badgeLight: 'bg-emerald-50 text-emerald-700 border-emerald-200', badgeHybrid: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' };
        case 'deadlines':
            return { label: 'Prazo', badgeLight: 'bg-amber-50 text-amber-700 border-amber-200', badgeHybrid: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };
        case 'receipts':
            return { label: 'Recibo', badgeLight: 'bg-purple-50 text-purple-700 border-purple-200', badgeHybrid: 'bg-purple-500/15 text-purple-300 border-purple-500/30' };
        case 'team_members':
            return { label: 'Equipe', badgeLight: 'bg-indigo-50 text-indigo-700 border-indigo-200', badgeHybrid: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' };
        case 'holidays':
            return { label: 'Feriado', badgeLight: 'bg-teal-50 text-teal-700 border-teal-200', badgeHybrid: 'bg-teal-500/15 text-teal-300 border-teal-500/30' };
        case 'appointments':
            return { label: 'Compromisso', badgeLight: 'bg-pink-50 text-pink-700 border-pink-200', badgeHybrid: 'bg-pink-500/15 text-pink-300 border-pink-500/30' };
        default:
            return { label: tableName, badgeLight: 'bg-slate-100 text-slate-700 border-slate-200', badgeHybrid: 'bg-[#354751] text-[#e9edef] border-[#425866]' };
    }
};

const getLogDetailString = (log: ActivityLog): string => {
    try {
        if (!log.details) return '';
        const d = log.details;

        if (log.tableName === 'cases') {
            const title = d.title || '';
            const number = d.number || '';
            return `${title}${number ? ` (${number})` : ''}`.trim();
        }
        if (log.tableName === 'clients') {
            return d.name || d.trade_name || 'Contato';
        }
        if (log.tableName === 'deadlines') {
            const title = d.title || '';
            const caseTitle = d.case_title || '';
            return `${title}${caseTitle ? ` em ${caseTitle}` : ''}`.trim();
        }
        if (log.tableName === 'receipts') {
            const num = d.receipt_number ? `Recibo ${d.receipt_number}` : 'Recibo';
            const payer = d.payer_name ? ` — ${d.payer_name}` : '';
            return `${num}${payer}`.trim();
        }
        if (log.tableName === 'team_members') {
            return d.name ? `${d.name}${d.role ? ` (${d.role})` : ''}` : '';
        }
        if (log.tableName === 'holidays') {
            const hDate = d.holiday_date ? formatDate(d.holiday_date) : '';
            return `${d.name || 'Feriado'}${hDate ? ` (${hDate})` : ''}`.trim();
        }
        if (log.tableName === 'appointments') {
            return d.title || '';
        }
        return '';
    } catch {
        return '';
    }
};

export const Settings: React.FC = () => {
    const {
        theme, setTheme, currentUser,
        holidays, addHoliday, updateHoliday, deleteHoliday, importHolidays,
        addNotification, clients, importClients, cases, importCases,
        deadlines, importDeadlines, teamMembers, updateTeamMember, importTeamMembers,
        receipts,
        exportData, syncData, isLoading,
        activityLogs, fetchActivityLogs, clearActivityLogs
    } = useStore();

    const isHybrid = theme === 'hybrid';
    const currentYear = new Date().getFullYear();
    const todayLocal = new Date().toLocaleDateString('en-CA');

    const [activeTab, setActiveTab] = useState<SettingsTab>('overview');

    // File input refs for CSV imports
    const clientsInputRef = useRef<HTMLInputElement>(null);
    const casesInputRef = useRef<HTMLInputElement>(null);
    const deadlinesInputRef = useRef<HTMLInputElement>(null);
    const teamInputRef = useRef<HTMLInputElement>(null);
    const holidayInputRef = useRef<HTMLInputElement>(null);

    // Profile Modal State (professional data only — no password/Auth)
    const myMember = useMemo(() => {
        if (!currentUser) return undefined;
        const emailLower = (currentUser.email || '').trim().toLowerCase();
        return teamMembers.find(m => (m.email || '').trim().toLowerCase() === emailLower);
    }, [teamMembers, currentUser]);

    const [showProfileModal, setShowProfileModal] = useState(false);
    const [profileForm, setProfileForm] = useState<Partial<TeamMember>>({});
    const profilePhotoRef = useRef<HTMLInputElement>(null);

    // Holidays Manager State
    const [holidayYearFilter, setHolidayYearFilter] = useState<string>(String(currentYear));
    const [holidaySearch, setHolidaySearch] = useState('');
    const [editingHolidayKey, setEditingHolidayKey] = useState<string | null>(null);
    const [holidayForm, setHolidayForm] = useState({ date: '', name: '' });
    const [recessoStartYear, setRecessoStartYear] = useState<number>(currentYear);

    // Audit / Activity Logs State
    const [logFilter, setLogFilter] = useState({ query: '', module: 'all', action: 'all', date: '' });
    const [logsLimit, setLogsLimit] = useState(50);
    const [isRefreshingLogs, setIsRefreshingLogs] = useState(false);
    const [showClearLogsModal, setShowClearLogsModal] = useState(false);

    // Derived metrics
    const totalRecords =
        cases.length +
        clients.length +
        deadlines.length +
        teamMembers.length +
        holidays.length +
        receipts.length;

    const currentYearHolidaysCount = useMemo(
        () => holidays.filter(h => h.date?.startsWith(`${currentYear}-`)).length,
        [holidays, currentYear]
    );

    const upcomingHolidays = useMemo(
        () =>
            [...holidays]
                .filter(h => h.date >= todayLocal)
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 4),
        [holidays, todayLocal]
    );

    const availableHolidayYears = useMemo(() => {
        const yearSet = new Set<string>(['2024', '2025', '2026', '2027', String(currentYear)]);
        holidays.forEach(h => {
            const y = h.date?.slice(0, 4);
            if (y && /^\d{4}$/.test(y)) yearSet.add(y);
        });
        return Array.from(yearSet).sort();
    }, [holidays, currentYear]);

    const filteredHolidays = useMemo(() => {
        const normQuery = normalizeText(holidaySearch.trim());
        return [...holidays]
            .filter(h => {
                if (holidayYearFilter !== 'all' && !h.date.startsWith(`${holidayYearFilter}-`)) return false;
                if (!normQuery) return true;
                return (
                    normalizeText(h.name).includes(normQuery) ||
                    formatDate(h.date).includes(normQuery) ||
                    h.date.includes(normQuery)
                );
            })
            .sort((a, b) => a.date.localeCompare(b.date));
    }, [holidays, holidayYearFilter, holidaySearch]);

    const filteredLogs = useMemo(() => {
        const q = normalizeText(logFilter.query.trim());
        return activityLogs.filter(log => {
            if (logFilter.module !== 'all' && log.tableName !== logFilter.module) return false;
            if (logFilter.action !== 'all' && log.action !== logFilter.action) return false;
            if (logFilter.date) {
                const localLogDate = new Date(log.createdAt).toLocaleDateString('en-CA');
                if (localLogDate !== logFilter.date) return false;
            }
            if (q) {
                const detail = getLogDetailString(log);
                const matchesUser = normalizeText(log.userName).includes(q);
                const matchesDetail = normalizeText(detail).includes(q);
                if (!matchesUser && !matchesDetail) return false;
            }
            return true;
        });
    }, [activityLogs, logFilter]);

    const logStats = useMemo(() => {
        let inserts = 0;
        let updates = 0;
        let deletes = 0;
        for (const l of filteredLogs) {
            if (l.action === 'INSERT') inserts++;
            else if (l.action === 'UPDATE') updates++;
            else if (l.action === 'DELETE') deletes++;
        }
        return { total: filteredLogs.length, inserts, updates, deletes };
    }, [filteredLogs]);

    // CSV Import Handler (100% additive & immediate safe sync of new records)
    const handleImport = (type: CsvImportType) => async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = async (event) => {
            const text = event.target?.result as string;
            try {
                if (type === 'clients') {
                    const parsed = parseContactsCSV(text);
                    if (parsed.length === 0) {
                        addNotification('Nenhum contato válido encontrado no CSV.', 'warning');
                        return;
                    }
                    await importClients(parsed);
                } else if (type === 'cases') {
                    const parsed = parseCasesCSV(text);
                    if (parsed.length === 0) {
                        addNotification('Nenhum processo válido encontrado no CSV.', 'warning');
                        return;
                    }
                    await importCases(parsed);
                } else if (type === 'deadlines') {
                    const parsed = parseDeadlinesCSV(text);
                    if (parsed.length === 0) {
                        addNotification('Nenhum prazo válido encontrado no CSV.', 'warning');
                        return;
                    }
                    await importDeadlines(parsed);
                } else if (type === 'team') {
                    const parsed = parseTeamCSV(text);
                    if (parsed.length === 0) {
                        addNotification('Nenhum membro válido encontrado no CSV.', 'warning');
                        return;
                    }
                    await importTeamMembers(parsed);
                } else if (type === 'holidays') {
                    const parsed = parseHolidaysCSV(text);
                    if (parsed.length === 0) {
                        addNotification('Nenhum feriado válido encontrado no CSV.', 'warning');
                        return;
                    }
                    await importHolidays(parsed);
                }
            } catch {
                addNotification('Erro ao processar arquivo CSV.', 'warning');
            }
        };
        reader.readAsText(file, 'UTF-8');
        if (e.target) e.target.value = '';
    };

    // Single ZIP Full Backup
    const handleBackupZip = () => {
        const dateStr = new Date().toLocaleDateString('en-CA');
        const snapshot = JSON.stringify(
            {
                cases,
                clients,
                teamMembers,
                deadlines,
                holidays,
                receipts,
                exportDate: new Date().toISOString(),
            },
            null,
            2
        );

        const files = [
            { name: `processos_${dateStr}.csv`, content: generateCasesCSV(cases), addUtf8Bom: true },
            { name: `contatos_${dateStr}.csv`, content: generateContactsCSV(clients), addUtf8Bom: true },
            { name: `prazos_${dateStr}.csv`, content: generateDeadlinesCSV(deadlines, cases), addUtf8Bom: true },
            { name: `equipe_${dateStr}.csv`, content: generateTeamCSV(teamMembers), addUtf8Bom: true },
            { name: `feriados_${dateStr}.csv`, content: generateHolidaysCSV(holidays), addUtf8Bom: true },
            { name: `recibos_${dateStr}.csv`, content: generateReceiptsCSV(receipts), addUtf8Bom: true },
            { name: `snapshot_completo_${dateStr}.json`, content: snapshot, addUtf8Bom: false },
        ];

        downloadZip(files, `lexprime_backup_${dateStr}.zip`);
        addNotification('Backup completo (.ZIP) gerado com todos os módulos!', 'success');
    };

    // Profile Modal handlers
    const handleOpenProfileModal = () => {
        if (!myMember) {
            addNotification('Seu perfil profissional não foi localizado na lista de Equipe.', 'warning');
            return;
        }
        setProfileForm({ ...myMember });
        setShowProfileModal(true);
    };

    const handleProfilePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onloadend = async () => {
            try {
                const compressed = await compressAvatarDataUrl(reader.result as string);
                if (compressed.length > 160000) {
                    addNotification('A imagem é muito grande mesmo após compressão. Escolha uma foto menor.', 'warning');
                    return;
                }
                setProfileForm(prev => ({ ...prev, photo: compressed }));
            } catch {
                addNotification('Não foi possível processar a imagem selecionada.', 'warning');
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSaveProfile = (e: React.FormEvent) => {
        e.preventDefault();
        if (!myMember || !profileForm.name?.trim()) {
            addNotification('Informe seu nome completo.', 'warning');
            return;
        }
        updateTeamMember({
            ...myMember,
            ...profileForm,
            id: myMember.id,
            email: myMember.email, // Preserves login link
        } as TeamMember);
        setShowProfileModal(false);
    };

    // Holidays Form handlers
    const handleHolidaySubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!holidayForm.date || !holidayForm.name.trim()) {
            addNotification('Informe a data e a descrição do feriado.', 'warning');
            return;
        }

        if (editingHolidayKey) {
            const ok = await updateHoliday(editingHolidayKey, holidayForm);
            if (ok) {
                setEditingHolidayKey(null);
                setHolidayForm({ date: '', name: '' });
            }
        } else {
            const ok = await addHoliday(holidayForm);
            if (ok) {
                setHolidayForm({ date: '', name: '' });
                setHolidayYearFilter(holidayForm.date.slice(0, 4));
            }
        }
    };

    const handleStartEditHoliday = (h: Holiday) => {
        setEditingHolidayKey(h.id || h.date);
        setHolidayForm({ date: h.date, name: h.name });
    };

    const handleDeleteHolidayItem = async (h: Holiday) => {
        if (!window.confirm(`Remover o feriado "${h.name}" (${formatDate(h.date)})?`)) return;
        await deleteHoliday(h.id || h.date);
        if (editingHolidayKey === (h.id || h.date)) {
            setEditingHolidayKey(null);
            setHolidayForm({ date: '', name: '' });
        }
    };

    const handleCompleteNationalHolidays = async () => {
        await importHolidays(DEFAULT_HOLIDAYS);
    };

    const handleIncludeRecesso = async () => {
        const items = generateRecessoForense(recessoStartYear);
        await importHolidays(items);
    };

    const handleRefreshLogs = async () => {
        setIsRefreshingLogs(true);
        try {
            await fetchActivityLogs();
            addNotification('Histórico de atividades atualizado.', 'info');
        } finally {
            setIsRefreshingLogs(false);
        }
    };

    const handleConfirmClearLogs = async () => {
        await clearActivityLogs();
        setShowClearLogsModal(false);
    };

    // Theme classes aligned with Dashboard, Team & Receipts
    const classes = {
        container: `animate-fade-in pb-20 relative min-h-full flex flex-col ${isHybrid ? 'bg-[#222e35]' : 'bg-slate-50/40'}`,
        headerContainer: `md:sticky md:top-0 z-40 md:z-50 px-4 md:px-8 pt-4 md:pt-5 pb-4 border-b transition-colors shadow-sm no-print ${
            isHybrid ? 'bg-[#202c33] border-emerald-500/20' : 'bg-slate-50 border-slate-200'
        }`,
        pageTitle: `text-2xl md:text-3xl font-bold tracking-tight ${isHybrid ? 'text-[#e9edef]' : 'text-slate-900'}`,
        pageSubtitle: `text-sm mt-1 ${isHybrid ? 'text-[#aebac1]' : 'text-slate-500'}`,

        panel: `rounded-xl shadow-sm border ${isHybrid ? 'bg-[#2a3942] border-[#354751]' : 'bg-white border-slate-200'}`,
        subPanel: `rounded-xl border ${isHybrid ? 'bg-[#202c33] border-[#354751]' : 'bg-slate-50/80 border-slate-200'}`,

        textPrimary: isHybrid ? 'text-[#e9edef]' : 'text-slate-900',
        textSecondary: isHybrid ? 'text-[#aebac1]' : 'text-slate-500',
        textMuted: isHybrid ? 'text-[#8696a0]' : 'text-slate-400',

        input: `w-full px-3 py-2 rounded-lg border outline-none text-sm transition-all ${
            isHybrid
                ? 'bg-[#202c33] border-[#354751] text-[#e9edef] focus:ring-1 focus:ring-[#00a884] focus:border-[#00a884] placeholder:text-[#aebac1]/50'
                : 'bg-white border-slate-200 text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 placeholder:text-slate-400'
        }`,
        inputWithIcon: `w-full pl-9 pr-3 py-2 rounded-lg border outline-none text-sm transition-all ${
            isHybrid
                ? 'bg-[#202c33] border-[#354751] text-[#e9edef] focus:ring-1 focus:ring-[#00a884] focus:border-[#00a884] placeholder:text-[#aebac1]/50'
                : 'bg-white border-slate-200 text-slate-900 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 placeholder:text-slate-400'
        }`,
        btnPrimary: `inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-bold transition-all shadow-sm active:scale-[0.99] disabled:opacity-50 ${
            isHybrid
                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-600/20'
        }`,
        btnSecondary: `inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-all border disabled:opacity-50 ${
            isHybrid
                ? 'bg-[#202c33] text-[#e9edef] border-[#354751] hover:bg-[#354751]'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
        }`,
        label: `block text-xs font-semibold mb-1 ${isHybrid ? 'text-[#aebac1]' : 'text-slate-700'}`,
    };

    const displayAvatarPhoto = myMember?.photo || currentUser?.photo;
    const displayAvatarColor = myMember?.avatarColor || currentUser?.avatarColor || 'blue';
    const displayInitials = getInitials(myMember?.name || currentUser?.name || '', myMember?.initials || currentUser?.initials);

    const csvModules: Array<{
        key: string;
        label: string;
        description: string;
        count: number;
        icon: React.ComponentType<any>;
        iconBg: string;
        inputRef: React.RefObject<HTMLInputElement | null> | null;
        exportFn: () => void;
        extraAction?: { label: string; onClick: () => void };
        readOnlyImportNote?: string;
    }> = [
        {
            key: 'cases',
            label: 'Processos',
            description: 'Autos, partes, valores e histórico',
            count: cases.length,
            icon: Briefcase,
            iconBg: isHybrid ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-600',
            inputRef: casesInputRef,
            exportFn: () => downloadCSV(generateCasesCSV(cases), `processos_${todayLocal}.csv`),
        },
        {
            key: 'clients',
            label: 'Contatos',
            description: 'Clientes, qualificação e endereços',
            count: clients.length,
            icon: Users,
            iconBg: isHybrid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600',
            inputRef: clientsInputRef,
            exportFn: () => downloadCSV(generateContactsCSV(clients), `contatos_${todayLocal}.csv`),
        },
        {
            key: 'deadlines',
            label: 'Prazos',
            description: 'Contagens, audiências e responsáveis',
            count: deadlines.length,
            icon: Clock,
            iconBg: isHybrid ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-50 text-amber-600',
            inputRef: deadlinesInputRef,
            exportFn: () => downloadCSV(generateDeadlinesCSV(deadlines, cases), `prazos_${todayLocal}.csv`),
        },
        {
            key: 'team',
            label: 'Equipe',
            description: 'Advogados, OAB e dados profissionais',
            count: teamMembers.length,
            icon: User,
            iconBg: isHybrid ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-50 text-indigo-600',
            inputRef: teamInputRef,
            exportFn: () => downloadCSV(generateTeamCSV(teamMembers), `equipe_${todayLocal}.csv`),
        },
        {
            key: 'holidays',
            label: 'Feriados',
            description: 'Feriados nacionais, locais e recesso',
            count: holidays.length,
            icon: CalendarIcon,
            iconBg: isHybrid ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-50 text-teal-600',
            inputRef: holidayInputRef,
            exportFn: () => downloadCSV(generateHolidaysCSV(holidays), `feriados_${todayLocal}.csv`),
            extraAction: { label: 'Gerenciar', onClick: () => setActiveTab('holidays') },
        },
        {
            key: 'receipts',
            label: 'Recibos',
            description: 'Recibos jurídicos e prestações de contas',
            count: receipts.length,
            icon: ReceiptIcon,
            iconBg: isHybrid ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-50 text-purple-600',
            inputRef: null,
            exportFn: () => downloadCSV(generateReceiptsCSV(receipts), `recibos_${todayLocal}.csv`),
            readOnlyImportNote: 'Exportação fiscal',
        },
    ];

    return (
        <div className={classes.container}>
            {/* Hidden File Inputs */}
            <input type="file" accept=".csv" ref={casesInputRef} className="hidden" onChange={handleImport('cases')} />
            <input type="file" accept=".csv" ref={clientsInputRef} className="hidden" onChange={handleImport('clients')} />
            <input type="file" accept=".csv" ref={deadlinesInputRef} className="hidden" onChange={handleImport('deadlines')} />
            <input type="file" accept=".csv" ref={teamInputRef} className="hidden" onChange={handleImport('team')} />
            <input type="file" accept=".csv" ref={holidayInputRef} className="hidden" onChange={handleImport('holidays')} />

            {/* Sticky Widescreen Header */}
            <div className={classes.headerContainer}>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div>
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className={classes.pageTitle}>Configurações</h1>
                            <div className={`flex items-center gap-2 px-3 py-1 rounded-full border ${
                                isHybrid
                                    ? 'bg-[#2a3942] border-[#354751]'
                                    : 'bg-blue-50 border-blue-100'
                            }`}>
                                <span className="relative flex h-2 w-2">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                </span>
                                <span className={`text-xs font-bold ${isHybrid ? 'text-[#e9edef]' : 'text-blue-700'}`}>
                                    Admin • Nuvem Ativa
                                </span>
                            </div>
                        </div>
                        <p className={classes.pageSubtitle}>
                            {activeTab === 'overview' && 'Perfil profissional, preferências da interface, backups e gestão segura de dados.'}
                            {activeTab === 'holidays' && 'Gerencie feriados nacionais, suspensões de expediente e recesso forense usados no cálculo de prazos.'}
                            {activeTab === 'audit' && 'Rastreamento completo de criações, edições e exclusões realizadas no escritório.'}
                        </p>
                    </div>

                    {/* Segmented Navigation Tabs */}
                    <div className={`inline-flex p-1 rounded-xl border self-start lg:self-auto flex-wrap gap-1 ${
                        isHybrid ? 'bg-[#111b21] border-[#354751]' : 'bg-white border-slate-200 shadow-sm'
                    }`}>
                        <button
                            type="button"
                            onClick={() => setActiveTab('overview')}
                            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                activeTab === 'overview'
                                    ? (isHybrid ? 'bg-[#00a884] text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                                    : (isHybrid ? 'text-[#aebac1] hover:text-[#e9edef] hover:bg-[#202c33]' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50')
                            }`}
                        >
                            <Database size={14} />
                            Visão Geral & Dados
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('holidays')}
                            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                activeTab === 'holidays'
                                    ? (isHybrid ? 'bg-[#00a884] text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                                    : (isHybrid ? 'text-[#aebac1] hover:text-[#e9edef] hover:bg-[#202c33]' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50')
                            }`}
                        >
                            <CalendarIcon size={14} />
                            Feriados Forenses
                            <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                activeTab === 'holidays'
                                    ? 'bg-white/20 text-white'
                                    : (isHybrid ? 'bg-[#202c33] text-[#aebac1]' : 'bg-slate-100 text-slate-600')
                            }`}>
                                {currentYearHolidaysCount}
                            </span>
                        </button>
                        {currentUser?.isAdmin && (
                            <button
                                type="button"
                                onClick={() => setActiveTab('audit')}
                                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    activeTab === 'audit'
                                        ? (isHybrid ? 'bg-[#00a884] text-white shadow-sm' : 'bg-blue-600 text-white shadow-sm')
                                        : (isHybrid ? 'text-[#aebac1] hover:text-[#e9edef] hover:bg-[#202c33]' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50')
                                }`}
                            >
                                <Clock size={14} />
                                Auditoria
                                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                                    activeTab === 'audit'
                                        ? 'bg-white/20 text-white'
                                        : (isHybrid ? 'bg-[#202c33] text-[#aebac1]' : 'bg-slate-100 text-slate-600')
                                }`}>
                                    {activityLogs.length}
                                </span>
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Widescreen Content Container */}
            <div className="px-4 md:px-8 pt-6 flex-1 flex flex-col gap-5">

                {/* ==================== TAB 1: OVERVIEW & DATA ==================== */}
                {activeTab === 'overview' && (
                    <>
                        {/* Top Row: Profile & Cloud Sync */}
                        <div className="grid grid-cols-12 gap-5">
                            {/* Profile & Preferences Card */}
                            <div className={`col-span-12 xl:col-span-7 p-5 md:p-6 flex flex-col justify-between gap-5 ${classes.panel}`}>
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div className="flex items-center gap-4 min-w-0">
                                        <div className={`w-16 h-16 md:w-20 md:h-20 rounded-2xl flex items-center justify-center text-2xl font-bold shrink-0 overflow-hidden border shadow-sm ${
                                            displayAvatarPhoto ? 'bg-white border-slate-200' : getAvatarColorStyles(displayAvatarColor)
                                        }`}>
                                            {displayAvatarPhoto ? (
                                                <img src={displayAvatarPhoto} alt={currentUser?.name} className="w-full h-full object-cover" />
                                            ) : (
                                                displayInitials
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className={`text-lg md:text-xl font-bold truncate ${classes.textPrimary}`}>
                                                    {myMember?.name || currentUser?.name}
                                                </h2>
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                                                    isHybrid ? 'bg-[#00a884]/20 text-[#00a884]' : 'bg-blue-50 text-blue-700 border border-blue-100'
                                                }`}>
                                                    {myMember?.role || currentUser?.role}
                                                </span>
                                                {currentUser?.isAdmin && (
                                                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                                                        isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-slate-100 text-slate-700'
                                                    }`}>
                                                        Administrador
                                                    </span>
                                                )}
                                            </div>
                                            <p className={`text-sm truncate mt-0.5 ${classes.textSecondary}`}>{currentUser?.email}</p>

                                            <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs ${classes.textSecondary}`}>
                                                {myMember?.oab && (
                                                    <span className="inline-flex items-center gap-1 font-medium">
                                                        <Scale size={12} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                                        OAB {myMember.oab}
                                                    </span>
                                                )}
                                                {myMember?.cpf && (
                                                    <span className="font-mono">CPF: {myMember.cpf}</span>
                                                )}
                                                {myMember?.phone && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <Phone size={12} /> {myMember.phone}
                                                    </span>
                                                )}
                                                {myMember?.addressCity && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <MapPin size={12} /> {myMember.addressCity}{myMember.addressState ? `/${myMember.addressState}` : ''}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {myMember && (
                                        <button
                                            type="button"
                                            onClick={handleOpenProfileModal}
                                            className={`${classes.btnSecondary} shrink-0`}
                                        >
                                            <Edit size={15} />
                                            Editar Dados Profissionais
                                        </button>
                                    )}
                                </div>

                                {/* Compact Theme Bar integrated into Profile Card */}
                                <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${classes.subPanel}`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${isHybrid ? 'bg-[#2a3942] text-[#00a884]' : 'bg-white text-amber-500 border border-slate-200'}`}>
                                            {isHybrid ? <Moon size={18} /> : <Sun size={18} />}
                                        </div>
                                        <div>
                                            <p className={`text-sm font-bold ${classes.textPrimary}`}>Aparência da Interface</p>
                                            <p className={`text-xs ${classes.textSecondary}`}>
                                                Tema ativo: <strong className={classes.textPrimary}>{isHybrid ? 'Escuro (Dark Verde)' : 'Claro'}</strong>
                                            </p>
                                        </div>
                                    </div>
                                    <div className={`inline-flex p-1 rounded-xl border self-start sm:self-auto ${
                                        isHybrid ? 'bg-[#111b21] border-[#354751]' : 'bg-white border-slate-200'
                                    }`}>
                                        <button
                                            type="button"
                                            onClick={() => setTheme('light')}
                                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                                theme === 'light'
                                                    ? 'bg-blue-600 text-white shadow-sm'
                                                    : (isHybrid ? 'text-[#aebac1] hover:text-white' : 'text-slate-600 hover:bg-slate-100')
                                            }`}
                                        >
                                            <Sun size={13} /> Claro
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setTheme('hybrid')}
                                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                                theme === 'hybrid'
                                                    ? 'bg-[#00a884] text-white shadow-sm'
                                                    : (isHybrid ? 'text-[#aebac1] hover:text-white' : 'text-slate-600 hover:bg-slate-100')
                                            }`}
                                        >
                                            <Moon size={13} /> Escuro
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Cloud Sync & Full Backups Card */}
                            <div className={`col-span-12 xl:col-span-5 p-5 md:p-6 flex flex-col justify-between gap-4 ${classes.panel}`}>
                                <div className="flex items-start justify-between gap-4">
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <Shield size={18} className={isHybrid ? 'text-[#00a884]' : 'text-emerald-600'} />
                                            <h3 className={`text-base font-bold ${classes.textPrimary}`}>Nuvem & Backups</h3>
                                        </div>
                                        <p className={`text-xs mt-1 ${classes.textSecondary}`}>
                                            Sincronização segura com Supabase e exportação consolidada em arquivo único.
                                        </p>
                                    </div>
                                    <div className={`px-3 py-2 rounded-xl border text-right shrink-0 ${classes.subPanel}`}>
                                        <p className={`text-[10px] font-bold uppercase tracking-wider ${classes.textMuted}`}>Base Total</p>
                                        <p className={`text-xl font-extrabold tabular-nums ${classes.textPrimary}`}>{totalRecords}</p>
                                    </div>
                                </div>

                                <div className="space-y-2.5">
                                    <button
                                        type="button"
                                        onClick={syncData}
                                        disabled={isLoading}
                                        className={`w-full py-3 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-[0.99] disabled:opacity-50 ${
                                            isHybrid
                                                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20'
                                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                                        }`}
                                    >
                                        {isLoading ? (
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <RefreshCw size={16} />
                                        )}
                                        Sincronizar Tudo com Supabase
                                    </button>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <button
                                            type="button"
                                            onClick={handleBackupZip}
                                            className={classes.btnSecondary}
                                            title="Gera um arquivo .ZIP único contendo os CSVs de todos os módulos e o snapshot JSON"
                                        >
                                            <FileArchive size={16} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                            Backup Completo (.ZIP)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={exportData}
                                            className={classes.btnSecondary}
                                            title="Baixa um snapshot único em formato JSON"
                                        >
                                            <FileJson size={16} className={isHybrid ? 'text-[#00a884]' : 'text-indigo-600'} />
                                            Snapshot (.JSON)
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Main Row: CSV Module Grid + Summaries */}
                        <div className="grid grid-cols-12 gap-5">
                            {/* Left 7 cols: Modular CSV Data Management */}
                            <div className={`col-span-12 xl:col-span-7 p-5 md:p-6 flex flex-col justify-between gap-4 ${classes.panel}`}>
                                <div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                                        <div>
                                            <h3 className={`text-base font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                                <Database size={18} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                                Gestão de Dados por Módulo (CSV)
                                            </h3>
                                            <p className={`text-xs mt-0.5 ${classes.textSecondary}`}>
                                                Importe novos registros ou exporte planilhas individuais compatíveis com Excel.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                        {csvModules.map(mod => {
                                            const IconComp = mod.icon;
                                            return (
                                                <div
                                                    key={mod.key}
                                                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${classes.subPanel}`}
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="flex items-center gap-3 min-w-0">
                                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${mod.iconBg}`}>
                                                                <IconComp size={18} />
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className={`text-sm font-bold truncate ${classes.textPrimary}`}>{mod.label}</p>
                                                                <p className={`text-[11px] truncate ${classes.textSecondary}`}>{mod.description}</p>
                                                            </div>
                                                        </div>
                                                        <span className={`px-2 py-0.5 rounded-md text-xs font-bold tabular-nums shrink-0 ${
                                                            isHybrid ? 'bg-[#2a3942] text-[#e9edef]' : 'bg-white text-slate-700 border border-slate-200'
                                                        }`}>
                                                            {mod.count}
                                                        </span>
                                                    </div>

                                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/40" style={isHybrid ? { borderColor: '#354751' } : undefined}>
                                                        <div className="flex items-center gap-2">
                                                            {mod.inputRef ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => mod.inputRef?.current?.click()}
                                                                    disabled={isLoading}
                                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                                        isHybrid
                                                                            ? 'bg-[#2a3942] text-[#00a884] hover:bg-[#354751]'
                                                                            : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                                                    }`}
                                                                >
                                                                    <Upload size={13} /> Importar
                                                                </button>
                                                            ) : (
                                                                <span className={`text-[11px] font-medium px-2 py-1 rounded ${
                                                                    isHybrid ? 'bg-[#2a3942] text-[#aebac1]' : 'bg-slate-200/70 text-slate-600'
                                                                }`}>
                                                                    {mod.readOnlyImportNote}
                                                                </span>
                                                            )}

                                                            <button
                                                                type="button"
                                                                onClick={mod.exportFn}
                                                                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                                                    isHybrid
                                                                        ? 'bg-[#2a3942] text-[#e9edef] hover:bg-[#354751]'
                                                                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                                                                }`}
                                                            >
                                                                <Download size={13} /> Exportar
                                                            </button>
                                                        </div>

                                                        {mod.extraAction && (
                                                            <button
                                                                type="button"
                                                                onClick={mod.extraAction.onClick}
                                                                className={`text-xs font-bold inline-flex items-center gap-1 ${
                                                                    isHybrid ? 'text-[#00a884] hover:underline' : 'text-blue-600 hover:underline'
                                                                }`}
                                                            >
                                                                {mod.extraAction.label} <ChevronRight size={13} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                                    isHybrid
                                        ? 'bg-[#202c33] border-[#354751] text-[#aebac1]'
                                        : 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                                }`}>
                                    <CheckCircle2 size={16} className={`shrink-0 mt-0.5 ${isHybrid ? 'text-[#00a884]' : 'text-emerald-600'}`} />
                                    <span>
                                        <strong>Importação segura e aditiva:</strong> registros já cadastrados são preservados e ignorados automaticamente na importação, sem risco de sobrescrever ou apagar dados existentes.
                                    </span>
                                </div>
                            </div>

                            {/* Right 5 cols: Holidays Summary + Recent Audit */}
                            <div className="col-span-12 xl:col-span-5 flex flex-col gap-5">
                                {/* Forensic Holidays Quick Summary */}
                                <div className={`p-5 md:p-6 flex flex-col gap-4 ${classes.panel}`}>
                                    <div className="flex items-center justify-between gap-2">
                                        <div>
                                            <h3 className={`text-base font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                                <CalendarIcon size={18} className={isHybrid ? 'text-[#00a884]' : 'text-teal-600'} />
                                                Calendário Forense ({currentYear})
                                            </h3>
                                            <p className={`text-xs mt-0.5 ${classes.textSecondary}`}>
                                                {currentYearHolidaysCount} feriados/suspensões cadastrados em {currentYear}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setActiveTab('holidays')}
                                            className={`text-xs font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors ${
                                                isHybrid ? 'bg-[#202c33] text-[#00a884] hover:bg-[#354751]' : 'bg-teal-50 text-teal-700 hover:bg-teal-100'
                                            }`}
                                        >
                                            Abrir Gerenciador <ChevronRight size={14} />
                                        </button>
                                    </div>

                                    <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                                        isHybrid
                                            ? 'bg-[#00a884]/10 border-[#00a884]/30 text-[#e9edef]'
                                            : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                    }`}>
                                        <CheckCircle2 size={15} className={`shrink-0 mt-0.5 ${isHybrid ? 'text-[#00a884]' : 'text-emerald-600'}`} />
                                        <span>
                                            <strong>Recesso Forense Automático (Art. 220 CPC):</strong> Os dias de 20/12 a 20/01 (inclusive) são considerados automaticamente como não úteis na contagem de prazos em todos os anos.
                                        </span>
                                    </div>

                                    {currentYearHolidaysCount < 8 && (
                                        <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                            isHybrid ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-200 text-amber-800'
                                        }`}>
                                            <div className="flex items-start gap-2 text-xs">
                                                <AlertCircle size={15} className="shrink-0 mt-0.5" />
                                                <span>Poucos feriados cadastrados para {currentYear}. Complete o calendário nacional sem apagar nada.</span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleCompleteNationalHolidays}
                                                disabled={isLoading}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                                                    isHybrid ? 'bg-[#00a884] text-white hover:bg-[#008f6f]' : 'bg-amber-600 text-white hover:bg-amber-700'
                                                }`}
                                            >
                                                Completar 2024–2027
                                            </button>
                                        </div>
                                    )}

                                    <div className="space-y-2">
                                        {upcomingHolidays.length > 0 ? (
                                            upcomingHolidays.map(h => (
                                                <div key={h.id || h.date} className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-3 ${classes.subPanel}`}>
                                                    <div className="min-w-0">
                                                        <p className={`text-xs font-bold truncate ${classes.textPrimary}`}>{h.name}</p>
                                                        <p className={`text-[11px] ${classes.textSecondary}`}>{getUtcWeekdayLabel(h.date)}</p>
                                                    </div>
                                                    <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0 ${
                                                        isHybrid ? 'bg-[#2a3942] text-[#00a884]' : 'bg-white text-slate-700 border border-slate-200'
                                                    }`}>
                                                        {formatDate(h.date)}
                                                    </span>
                                                </div>
                                            ))
                                        ) : (
                                            <p className={`text-xs italic py-3 text-center ${classes.textMuted}`}>
                                                Nenhum feriado futuro cadastrado a partir de hoje.
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* Recent Activity Preview */}
                                {currentUser?.isAdmin && (
                                    <div className={`p-5 md:p-6 flex flex-col gap-4 ${classes.panel}`}>
                                        <div className="flex items-center justify-between gap-2">
                                            <div>
                                                <h3 className={`text-base font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                                    <Clock size={18} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                                    Últimas Atividades
                                                </h3>
                                                <p className={`text-xs mt-0.5 ${classes.textSecondary}`}>
                                                    Registro recente de alterações na nuvem
                                                </p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('audit')}
                                                className={`text-xs font-bold inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors ${
                                                    isHybrid ? 'bg-[#202c33] text-[#00a884] hover:bg-[#354751]' : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                                                }`}
                                            >
                                                Ver Auditoria Completa <ChevronRight size={14} />
                                            </button>
                                        </div>

                                        <div className="space-y-2">
                                            {activityLogs.length > 0 ? (
                                                activityLogs.slice(0, 5).map(log => {
                                                    const detail = getLogDetailString(log);
                                                    const modMeta = getModuleMeta(log.tableName);
                                                    return (
                                                        <div key={log.id} className={`p-2.5 rounded-lg border flex items-start gap-2.5 ${classes.subPanel}`}>
                                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                                                isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-white text-slate-700 border border-slate-200'
                                                            }`}>
                                                                {log.userName.substring(0, 2).toUpperCase()}
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <p className={`text-xs font-bold truncate ${classes.textPrimary}`}>{log.userName}</p>
                                                                    <span className={`text-[10px] shrink-0 ${classes.textMuted}`}>
                                                                        {new Date(log.createdAt).toLocaleString('pt-BR')}
                                                                    </span>
                                                                </div>
                                                                <p className={`text-[11px] mt-0.5 truncate ${classes.textSecondary}`}>
                                                                    <span className={`font-bold mr-1 ${
                                                                        log.action === 'INSERT' ? 'text-emerald-600' :
                                                                        log.action === 'UPDATE' ? 'text-blue-600' : 'text-rose-600'
                                                                    }`}>
                                                                        {log.action === 'INSERT' ? 'Criou' : log.action === 'UPDATE' ? 'Editou' : 'Excluiu'}
                                                                    </span>
                                                                    <span className="mr-1">{modMeta.label.toLowerCase()}</span>
                                                                    {detail && <span className={`font-medium ${classes.textPrimary}`}>"{detail}"</span>}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <p className={`text-xs italic py-4 text-center ${classes.textMuted}`}>
                                                    Nenhuma atividade registrada até o momento.
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    </>
                )}

                {/* ==================== TAB 2: FORENSIC HOLIDAYS ==================== */}
                {activeTab === 'holidays' && (
                    <div className="grid grid-cols-12 gap-5">
                        {/* Left 4 cols: Add/Edit Form + Safe Additive Packages */}
                        <div className="col-span-12 lg:col-span-4 flex flex-col gap-5">
                            {/* Add or Edit Single Holiday */}
                            <div className={`p-5 ${classes.panel}`}>
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className={`text-base font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                        {editingHolidayKey ? (
                                            <><Edit size={17} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} /> Editar Feriado / Suspensão</>
                                        ) : (
                                            <><Plus size={17} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} /> Novo Feriado / Suspensão</>
                                        )}
                                    </h3>
                                    {editingHolidayKey && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setEditingHolidayKey(null);
                                                setHolidayForm({ date: '', name: '' });
                                            }}
                                            className={`text-xs font-semibold ${classes.textSecondary} hover:underline`}
                                        >
                                            Cancelar edição
                                        </button>
                                    )}
                                </div>

                                <form onSubmit={handleHolidaySubmit} className="space-y-3.5">
                                    <div>
                                        <label className={classes.label}>Data</label>
                                        <input
                                            type="date"
                                            required
                                            className={classes.input}
                                            value={holidayForm.date}
                                            onChange={e => setHolidayForm(prev => ({ ...prev, date: e.target.value }))}
                                        />
                                    </div>
                                    <div>
                                        <label className={classes.label}>Descrição (Feriado ou Portaria de Suspensão)</label>
                                        <input
                                            type="text"
                                            required
                                            placeholder="Ex: São Jorge (RJ) ou Aniversário de Resende"
                                            className={classes.input}
                                            value={holidayForm.name}
                                            onChange={e => setHolidayForm(prev => ({ ...prev, name: e.target.value }))}
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={isLoading}
                                        className={`w-full ${classes.btnPrimary}`}
                                    >
                                        {editingHolidayKey ? <Check size={16} /> : <Plus size={16} />}
                                        {editingHolidayKey ? 'Salvar Alterações' : 'Adicionar ao Calendário'}
                                    </button>
                                </form>
                            </div>

                                {/* Safe Additive Packages */}
                            <div className={`p-5 space-y-4 ${classes.panel}`}>
                                <div>
                                    <h3 className={`text-base font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                        <Sparkles size={17} className={isHybrid ? 'text-[#00a884]' : 'text-emerald-600'} />
                                        Pacotes Forenses (100% Aditivos)
                                    </h3>
                                    <p className={`text-xs mt-1 ${classes.textSecondary}`}>
                                        Adiciona apenas datas que ainda não existem na sua base. Nenhum feriado já salvo é apagado ou substituído.
                                    </p>
                                </div>

                                <div className={`p-3 rounded-xl border flex items-start gap-2.5 text-xs ${
                                    isHybrid
                                        ? 'bg-[#00a884]/10 border-[#00a884]/30 text-[#e9edef]'
                                        : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                }`}>
                                    <CheckCircle2 size={15} className={`shrink-0 mt-0.5 ${isHybrid ? 'text-[#00a884]' : 'text-emerald-600'}`} />
                                    <span>
                                        <strong>Recesso Forense Automático (Art. 220 CPC):</strong> Os dias de 20/12 a 20/01 (inclusive) são considerados automaticamente como não úteis na contagem de prazos em todos os anos, mesmo sem precisar listá-los abaixo.
                                    </span>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleCompleteNationalHolidays}
                                    disabled={isLoading}
                                    className={`w-full ${classes.btnSecondary} justify-between`}
                                >
                                    <span className="flex items-center gap-2">
                                        <CalendarIcon size={15} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                        Completar Feriados Nacionais (2024–2027)
                                    </span>
                                    <Plus size={15} />
                                </button>

                                <div className={`p-3.5 rounded-xl border space-y-2.5 ${classes.subPanel}`}>
                                    <label className={classes.label}>Listar dias do Recesso na tabela/CSV (Opcional)</label>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={recessoStartYear}
                                            onChange={e => setRecessoStartYear(Number(e.target.value))}
                                            className={`w-36 px-2.5 py-2 rounded-lg border text-sm font-medium outline-none ${
                                                isHybrid ? 'bg-[#2a3942] border-[#354751] text-[#e9edef]' : 'bg-white border-slate-200 text-slate-800'
                                            }`}
                                        >
                                            {[2024, 2025, 2026, 2027].map(y => (
                                                <option key={y} value={y}>{y}/{y + 1}</option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={handleIncludeRecesso}
                                            disabled={isLoading}
                                            className={`flex-1 ${classes.btnSecondary}`}
                                        >
                                            <Plus size={15} /> Listar na tabela
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t" style={isHybrid ? { borderColor: '#354751' } : undefined}>
                                    <button
                                        type="button"
                                        onClick={() => holidayInputRef.current?.click()}
                                        disabled={isLoading}
                                        className={classes.btnSecondary}
                                    >
                                        <Upload size={14} /> Importar CSV
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadCSV(generateHolidaysCSV(holidays), `feriados_${todayLocal}.csv`)}
                                        className={classes.btnSecondary}
                                    >
                                        <Download size={14} /> Exportar CSV
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Right 8 cols: Interactive Holidays Table */}
                        <div className={`col-span-12 lg:col-span-8 p-5 flex flex-col gap-4 ${classes.panel}`}>
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setHolidayYearFilter('all')}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                            holidayYearFilter === 'all'
                                                ? (isHybrid ? 'bg-[#00a884] text-white' : 'bg-blue-600 text-white')
                                                : (isHybrid ? 'bg-[#202c33] text-[#aebac1] hover:bg-[#354751]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')
                                        }`}
                                    >
                                        Todos ({holidays.length})
                                    </button>
                                    {availableHolidayYears.map(yr => {
                                        const yrCount = holidays.filter(h => h.date.startsWith(`${yr}-`)).length;
                                        return (
                                            <button
                                                key={yr}
                                                type="button"
                                                onClick={() => setHolidayYearFilter(yr)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                                    holidayYearFilter === yr
                                                        ? (isHybrid ? 'bg-[#00a884] text-white' : 'bg-blue-600 text-white')
                                                        : (isHybrid ? 'bg-[#202c33] text-[#aebac1] hover:bg-[#354751]' : 'bg-slate-100 text-slate-600 hover:bg-slate-200')
                                                }`}
                                            >
                                                {yr} ({yrCount})
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="relative w-full md:w-64">
                                    <Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${classes.textMuted}`} />
                                    <input
                                        type="text"
                                        placeholder="Buscar por nome ou data..."
                                        className={classes.inputWithIcon}
                                        value={holidaySearch}
                                        onChange={e => setHolidaySearch(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className={`rounded-xl border overflow-hidden ${isHybrid ? 'border-[#354751]' : 'border-slate-200'}`}>
                                <div className="max-h-[540px] overflow-y-auto custom-scrollbar">
                                    <table className="w-full text-left border-collapse">
                                        <thead className={`sticky top-0 z-10 border-b text-[11px] font-bold uppercase tracking-wider ${
                                            isHybrid ? 'bg-[#202c33] border-[#354751] text-[#aebac1]' : 'bg-slate-50 border-slate-200 text-slate-500'
                                        }`}>
                                            <tr>
                                                <th className="py-2.5 px-4">Data</th>
                                                <th className="py-2.5 px-4">Dia da Semana</th>
                                                <th className="py-2.5 px-4">Descrição</th>
                                                <th className="py-2.5 px-4">Status</th>
                                                <th className="py-2.5 px-4 text-right">Ações</th>
                                            </tr>
                                        </thead>
                                        <tbody className={`divide-y ${isHybrid ? 'divide-[#354751]' : 'divide-slate-100'}`}>
                                            {filteredHolidays.length > 0 ? (
                                                filteredHolidays.map(h => {
                                                    const weekend = isUtcWeekend(h.date);
                                                    const isToday = h.date === todayLocal;
                                                    const isPast = h.date < todayLocal;
                                                    return (
                                                        <tr
                                                            key={h.id || h.date}
                                                            className={`transition-colors ${
                                                                isHybrid ? 'hover:bg-[#354751]/60' : 'hover:bg-slate-50'
                                                            }`}
                                                        >
                                                            <td className={`py-2.5 px-4 text-sm font-mono font-bold whitespace-nowrap ${classes.textPrimary}`}>
                                                                {formatDate(h.date)}
                                                            </td>
                                                            <td className={`py-2.5 px-4 text-xs whitespace-nowrap ${classes.textSecondary}`}>
                                                                {getUtcWeekdayLabel(h.date)}
                                                            </td>
                                                            <td className={`py-2.5 px-4 text-sm font-medium ${classes.textPrimary}`}>
                                                                {h.name}
                                                            </td>
                                                            <td className="py-2.5 px-4 whitespace-nowrap">
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                        isToday
                                                                            ? 'bg-emerald-100 text-emerald-700'
                                                                            : isPast
                                                                                ? (isHybrid ? 'bg-[#202c33] text-[#8696a0]' : 'bg-slate-100 text-slate-500')
                                                                                : (isHybrid ? 'bg-[#00a884]/20 text-[#00a884]' : 'bg-blue-50 text-blue-700')
                                                                    }`}>
                                                                        {isToday ? 'Hoje' : isPast ? 'Passado' : 'Próximo'}
                                                                    </span>
                                                                    {weekend && (
                                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                                                            isHybrid ? 'bg-amber-500/15 text-amber-300' : 'bg-amber-50 text-amber-700'
                                                                        }`}>
                                                                            Fim de semana
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </td>
                                                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                                                <div className="inline-flex items-center gap-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleStartEditHoliday(h)}
                                                                        title="Editar feriado"
                                                                        className={`p-1.5 rounded-lg transition-colors ${
                                                                            isHybrid ? 'text-[#aebac1] hover:bg-[#202c33] hover:text-[#00a884]' : 'text-slate-400 hover:bg-blue-50 hover:text-blue-600'
                                                                        }`}
                                                                    >
                                                                        <Edit size={15} />
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDeleteHolidayItem(h)}
                                                                        title="Remover feriado"
                                                                        className={`p-1.5 rounded-lg transition-colors ${
                                                                            isHybrid ? 'text-rose-400 hover:bg-rose-500/15' : 'text-slate-400 hover:bg-rose-50 hover:text-rose-600'
                                                                        }`}
                                                                    >
                                                                        <Trash2 size={15} />
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            ) : (
                                                <tr>
                                                    <td colSpan={5} className={`py-10 text-center text-sm ${classes.textMuted}`}>
                                                        Nenhum feriado encontrado para o filtro selecionado.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ==================== TAB 3: AUDIT LOGS ==================== */}
                {activeTab === 'audit' && currentUser?.isAdmin && (
                    <div className="flex flex-col gap-5">
                        {/* Quick KPIs */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {[
                                { label: 'Registros Filtrados', value: logStats.total, border: 'border-l-blue-500', text: isHybrid ? 'text-[#e9edef]' : 'text-slate-900' },
                                { label: 'Criações', value: logStats.inserts, border: 'border-l-emerald-500', text: 'text-emerald-600' },
                                { label: 'Edições', value: logStats.updates, border: 'border-l-blue-500', text: 'text-blue-600' },
                                { label: 'Exclusões', value: logStats.deletes, border: 'border-l-rose-500', text: 'text-rose-600' },
                            ].map((kpi, i) => (
                                <div key={i} className={`p-4 rounded-xl border border-l-4 ${kpi.border} ${classes.panel}`}>
                                    <p className={`text-[11px] font-bold uppercase tracking-wider ${classes.textSecondary}`}>{kpi.label}</p>
                                    <p className={`text-2xl font-extrabold tabular-nums mt-1 ${kpi.text}`}>{kpi.value}</p>
                                </div>
                            ))}
                        </div>

                        {/* Filters & Table Panel */}
                        <div className={`p-5 md:p-6 space-y-4 ${classes.panel}`}>
                            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
                                    <div className="relative">
                                        <Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${classes.textMuted}`} />
                                        <input
                                            type="text"
                                            placeholder="Buscar usuário ou registro..."
                                            className={classes.inputWithIcon}
                                            value={logFilter.query}
                                            onChange={e => setLogFilter(prev => ({ ...prev, query: e.target.value }))}
                                        />
                                    </div>

                                    <select
                                        className={classes.input}
                                        value={logFilter.module}
                                        onChange={e => setLogFilter(prev => ({ ...prev, module: e.target.value }))}
                                    >
                                        <option value="all">Todos os módulos</option>
                                        <option value="cases">Processos</option>
                                        <option value="deadlines">Prazos</option>
                                        <option value="clients">Contatos</option>
                                        <option value="receipts">Recibos</option>
                                        <option value="team_members">Equipe</option>
                                        <option value="holidays">Feriados</option>
                                    </select>

                                    <select
                                        className={classes.input}
                                        value={logFilter.action}
                                        onChange={e => setLogFilter(prev => ({ ...prev, action: e.target.value }))}
                                    >
                                        <option value="all">Todas as ações</option>
                                        <option value="INSERT">Criações</option>
                                        <option value="UPDATE">Edições</option>
                                        <option value="DELETE">Exclusões</option>
                                    </select>

                                    <div className="relative">
                                        <CalendarIcon size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${classes.textMuted}`} />
                                        <input
                                            type="date"
                                            className={classes.inputWithIcon}
                                            value={logFilter.date}
                                            onChange={e => setLogFilter(prev => ({ ...prev, date: e.target.value }))}
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    {(logFilter.query || logFilter.module !== 'all' || logFilter.action !== 'all' || logFilter.date) && (
                                        <button
                                            type="button"
                                            onClick={() => setLogFilter({ query: '', module: 'all', action: 'all', date: '' })}
                                            className={classes.btnSecondary}
                                        >
                                            <X size={14} /> Limpar Filtros
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        onClick={handleRefreshLogs}
                                        disabled={isRefreshingLogs}
                                        className={classes.btnSecondary}
                                    >
                                        <RefreshCw size={14} className={isRefreshingLogs ? 'animate-spin' : ''} />
                                        Atualizar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => downloadCSV(generateActivityLogsCSV(filteredLogs), `auditoria_${todayLocal}.csv`)}
                                        disabled={filteredLogs.length === 0}
                                        className={classes.btnSecondary}
                                    >
                                        <Download size={14} /> Exportar CSV
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setShowClearLogsModal(true)}
                                        disabled={activityLogs.length === 0}
                                        className={`inline-flex items-center gap-1.5 py-2.5 px-3.5 rounded-lg text-sm font-bold border transition-colors disabled:opacity-40 ${
                                            isHybrid
                                                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 hover:bg-rose-500/20'
                                                : 'bg-rose-50 border-rose-200 text-rose-600 hover:bg-rose-100'
                                        }`}
                                    >
                                        <Trash2 size={14} /> Limpar Histórico
                                    </button>
                                </div>
                            </div>

                            <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1 custom-scrollbar">
                                {filteredLogs.length > 0 ? (
                                    filteredLogs.slice(0, logsLimit).map(log => {
                                        const detailStr = getLogDetailString(log);
                                        const modMeta = getModuleMeta(log.tableName);
                                        return (
                                            <div
                                                key={log.id}
                                                className={`flex items-start gap-3.5 p-3.5 rounded-xl border transition-colors ${classes.subPanel}`}
                                            >
                                                <div className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${
                                                    isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-white text-slate-700 border border-slate-200'
                                                }`}>
                                                    {log.userName.substring(0, 2).toUpperCase()}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <p className={`text-sm font-bold ${classes.textPrimary}`}>{log.userName}</p>
                                                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                                                isHybrid ? modMeta.badgeHybrid : modMeta.badgeLight
                                                            }`}>
                                                                {modMeta.label}
                                                            </span>
                                                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                                                log.action === 'INSERT'
                                                                    ? (isHybrid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-700')
                                                                    : log.action === 'UPDATE'
                                                                        ? (isHybrid ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-700')
                                                                        : (isHybrid ? 'bg-rose-500/20 text-rose-300' : 'bg-rose-50 text-rose-700')
                                                            }`}>
                                                                {log.action === 'INSERT' ? 'Criou' : log.action === 'UPDATE' ? 'Editou' : 'Excluiu'}
                                                            </span>
                                                        </div>
                                                        <span className={`text-xs tabular-nums ${classes.textMuted}`}>
                                                            {new Date(log.createdAt).toLocaleString('pt-BR')}
                                                        </span>
                                                    </div>
                                                    {detailStr && (
                                                        <p className={`text-xs mt-1 ${classes.textSecondary}`}>
                                                            Registro: <span className={`font-semibold ${classes.textPrimary}`}>"{detailStr}"</span>
                                                        </p>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                ) : (
                                    <div className="text-center py-12">
                                        <p className={`text-sm ${classes.textMuted}`}>Nenhuma atividade encontrada para os filtros aplicados.</p>
                                    </div>
                                )}
                            </div>

                            {filteredLogs.length > logsLimit && (
                                <div className="flex justify-center pt-2">
                                    <button
                                        type="button"
                                        onClick={() => setLogsLimit(prev => prev + 50)}
                                        className={classes.btnSecondary}
                                    >
                                        Carregar mais ({filteredLogs.length - logsLimit} restantes)
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>

            {/* ==================== MODAL: EDIT PROFESSIONAL PROFILE ==================== */}
            {showProfileModal && myMember && (
                <div className={`fixed inset-0 backdrop-blur-sm z-[70] flex items-center justify-center p-4 animate-fade-in ${isHybrid ? 'bg-black/80' : 'bg-black/60'}`}>
                    <div className={`w-full max-w-3xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ring-1 ${
                        isHybrid ? 'bg-[#2a3942] ring-[#354751]' : 'bg-white ring-slate-200'
                    }`}>
                        <div className={`px-5 py-3.5 border-b flex items-center justify-between ${
                            isHybrid ? 'bg-[#202c33] border-[#354751]' : 'bg-slate-50 border-slate-200'
                        }`}>
                            <div>
                                <h2 className={`text-lg font-bold flex items-center gap-2 ${classes.textPrimary}`}>
                                    <User size={18} className={isHybrid ? 'text-[#00a884]' : 'text-blue-600'} />
                                    Editar Dados Profissionais
                                </h2>
                                <p className={`text-xs ${classes.textSecondary}`}>
                                    Usados automaticamente em procurações, contratos e recibos.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowProfileModal(false)}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    isHybrid ? 'text-[#aebac1] hover:bg-[#354751]' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                                }`}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveProfile} className="p-5 overflow-y-auto custom-scrollbar space-y-4">
                            {/* Avatar Bar */}
                            <div className={`p-3.5 rounded-xl border flex flex-col sm:flex-row items-center gap-4 ${classes.subPanel}`}>
                                <div className="relative shrink-0">
                                    <div
                                        onClick={() => profilePhotoRef.current?.click()}
                                        className={`w-16 h-16 rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden ${
                                            isHybrid ? 'border-[#354751] bg-[#2a3942]' : 'border-slate-300 bg-slate-100'
                                        }`}
                                    >
                                        {profileForm.photo ? (
                                            <img src={profileForm.photo} alt="Preview" className="w-full h-full object-cover" />
                                        ) : (
                                            <div className={`w-full h-full flex items-center justify-center text-base font-bold ${getAvatarColorStyles(profileForm.avatarColor || 'blue')}`}>
                                                {getInitials(profileForm.name || '', profileForm.initials)}
                                            </div>
                                        )}
                                    </div>
                                    <div className="absolute -bottom-1 -right-1 flex gap-1">
                                        {profileForm.photo && (
                                            <button
                                                type="button"
                                                onClick={() => setProfileForm(prev => ({ ...prev, photo: undefined }))}
                                                className="p-1 rounded-full bg-white border border-rose-200 text-rose-600 shadow"
                                                title="Remover foto"
                                            >
                                                <Trash2 size={11} />
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => profilePhotoRef.current?.click()}
                                            className="p-1 rounded-full bg-white border border-slate-200 text-blue-600 shadow"
                                            title="Alterar foto"
                                        >
                                            <Camera size={11} />
                                        </button>
                                    </div>
                                    <input type="file" ref={profilePhotoRef} className="hidden" accept="image/*" onChange={handleProfilePhotoUpload} />
                                </div>

                                <div className="flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
                                    <div>
                                        <span className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${classes.textMuted}`}>Cor do Avatar</span>
                                        <div className="flex flex-wrap gap-1.5">
                                            {AVATAR_COLORS.map(c => (
                                                <button
                                                    key={c.id}
                                                    type="button"
                                                    onClick={() => setProfileForm(prev => ({ ...prev, avatarColor: c.id }))}
                                                    className={`w-6 h-6 rounded-full ${c.bg} ${c.text} ${c.border} border flex items-center justify-center transition-all ${
                                                        profileForm.avatarColor === c.id ? 'ring-2 ring-blue-500 ring-offset-1 scale-110' : 'opacity-50 hover:opacity-100'
                                                    }`}
                                                >
                                                    {profileForm.avatarColor === c.id && <Check size={12} />}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${classes.textMuted}`}>Iniciais (Máx 3)</label>
                                        <input
                                            className={`w-24 py-1.5 px-2 text-sm rounded-lg border outline-none uppercase text-center font-bold ${classes.input}`}
                                            value={profileForm.initials || ''}
                                            onChange={e => setProfileForm(prev => ({ ...prev, initials: e.target.value.toUpperCase().slice(0, 3) }))}
                                            placeholder={getInitials(profileForm.name || '')}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-12 gap-3">
                                <div className="col-span-12 md:col-span-6">
                                    <label className={classes.label}>Nome Completo *</label>
                                    <input
                                        required
                                        className={classes.input}
                                        value={profileForm.name || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, name: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-6 md:col-span-3">
                                    <label className={classes.label}>Cargo</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.role || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, role: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-6 md:col-span-3">
                                    <label className={classes.label}>OAB</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.oab || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, oab: e.target.value }))}
                                        placeholder="157.095/RJ"
                                    />
                                </div>

                                <div className="col-span-6 md:col-span-4">
                                    <label className={classes.label}>CPF</label>
                                    <input
                                        className={`${classes.input} font-mono`}
                                        value={profileForm.cpf || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, cpf: maskCPF(e.target.value) }))}
                                        maxLength={14}
                                        placeholder="000.000.000-00"
                                    />
                                </div>
                                <div className="col-span-6 md:col-span-4">
                                    <label className={classes.label}>Celular / WhatsApp</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.phone || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, phone: maskPhone(e.target.value) }))}
                                        placeholder="(24) 99999-9999"
                                    />
                                </div>
                                <div className="col-span-6 md:col-span-2">
                                    <label className={classes.label}>Nacionalidade</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.nationality || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, nationality: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-6 md:col-span-2">
                                    <label className={classes.label}>Estado Civil</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.maritalStatus || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, maritalStatus: e.target.value }))}
                                    />
                                </div>

                                <div className="col-span-12 md:col-span-5">
                                    <label className={classes.label}>Rua / Avenida (Escritório)</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.addressStreet || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressStreet: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-4 md:col-span-2">
                                    <label className={classes.label}>Número</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.addressNumber || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressNumber: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-8 md:col-span-5">
                                    <label className={classes.label}>Complemento</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.addressComplement || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressComplement: e.target.value }))}
                                    />
                                </div>

                                <div className="col-span-12 md:col-span-5">
                                    <label className={classes.label}>Bairro</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.addressNeighborhood || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressNeighborhood: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-8 md:col-span-5">
                                    <label className={classes.label}>Cidade</label>
                                    <input
                                        className={classes.input}
                                        value={profileForm.addressCity || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressCity: e.target.value }))}
                                    />
                                </div>
                                <div className="col-span-4 md:col-span-2">
                                    <label className={classes.label}>UF</label>
                                    <input
                                        className={`${classes.input} uppercase`}
                                        maxLength={2}
                                        value={profileForm.addressState || ''}
                                        onChange={e => setProfileForm(prev => ({ ...prev, addressState: e.target.value.toUpperCase() }))}
                                    />
                                </div>
                            </div>

                            <div className="pt-3 border-t flex justify-end gap-2.5" style={isHybrid ? { borderColor: '#354751' } : undefined}>
                                <button type="button" onClick={() => setShowProfileModal(false)} className={classes.btnSecondary}>
                                    Cancelar
                                </button>
                                <button type="submit" disabled={isLoading} className={classes.btnPrimary}>
                                    <Check size={16} /> Salvar Dados
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ==================== MODAL: CONFIRM CLEAR AUDIT LOGS ==================== */}
            {showClearLogsModal && (
                <div className={`fixed inset-0 backdrop-blur-sm z-[70] flex items-center justify-center p-4 animate-fade-in ${isHybrid ? 'bg-black/80' : 'bg-black/60'}`}>
                    <div className={`w-full max-w-md rounded-2xl shadow-2xl p-6 space-y-4 ring-1 ${
                        isHybrid ? 'bg-[#2a3942] ring-[#354751]' : 'bg-white ring-slate-200'
                    }`}>
                        <div className="flex items-start gap-3">
                            <div className="p-2.5 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                                <AlertCircle size={22} />
                            </div>
                            <div>
                                <h3 className={`text-lg font-bold ${classes.textPrimary}`}>Limpar Histórico de Auditoria?</h3>
                                <p className={`text-xs mt-1 leading-relaxed ${classes.textSecondary}`}>
                                    Esta ação remove apenas os registros de auditoria (<code>activity_logs</code>). Seus processos, prazos, contatos, recibos e feriados <strong>não serão afetados</strong>.
                                </p>
                            </div>
                        </div>

                        <div className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${classes.subPanel}`}>
                            <span className={`text-xs ${classes.textSecondary}`}>Deseja guardar uma cópia antes?</span>
                            <button
                                type="button"
                                onClick={() => downloadCSV(generateActivityLogsCSV(activityLogs), `auditoria_completa_${todayLocal}.csv`)}
                                className={`text-xs font-bold inline-flex items-center gap-1 ${
                                    isHybrid ? 'text-[#00a884] hover:underline' : 'text-blue-600 hover:underline'
                                }`}
                            >
                                <Download size={13} /> Baixar CSV
                            </button>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button type="button" onClick={() => setShowClearLogsModal(false)} className={classes.btnSecondary}>
                                Cancelar
                            </button>
                            <button
                                type="button"
                                onClick={handleConfirmClearLogs}
                                disabled={isLoading}
                                className="inline-flex items-center gap-1.5 py-2.5 px-4 rounded-lg text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors disabled:opacity-50"
                            >
                                <Trash2 size={15} /> Confirmar Limpeza
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
