import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
    Search, Briefcase, Users, Clock, LayoutDashboard, CalendarIcon,
    FileText, Calculator, User, Settings, Plus, X, ArrowRight
} from './Icons';
import { Receipt as ReceiptIcon } from 'lucide-react';
import { useStore } from '../context/Store';
import { normalizeText } from '../utils/textUtils';
import { formatDate } from '../utils/dateUtils';
import { formatCurrencyBR } from '../utils/receiptUtils';

interface SearchModalProps {
    isOpen: boolean;
    onClose: () => void;
    setPage: (page: string) => void;
}

type SearchScope = 'all' | 'cases' | 'clients' | 'deadlines' | 'receipts';

interface PaletteItem {
    id: string;
    section: string;
    title: string;
    subtitle?: string;
    badge?: string;
    badgeTone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'slate';
    icon: React.ComponentType<any>;
    iconTone: string;
    onSelect: () => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ isOpen, onClose, setPage }) => {
    const { theme, cases, clients, deadlines, receipts, currentUser, setPendingAction } = useStore();
    const isHybrid = theme === 'hybrid';

    const [query, setQuery] = useState('');
    const [scope, setScope] = useState<SearchScope>('all');
    const [activeIndex, setActiveIndex] = useState(0);

    const inputRef = useRef<HTMLInputElement>(null);
    const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

    useEffect(() => {
        if (isOpen) {
            setQuery('');
            setScope('all');
            setActiveIndex(0);
            setTimeout(() => inputRef.current?.focus(), 20);
        }
    }, [isOpen]);

    useEffect(() => {
        setActiveIndex(0);
    }, [query, scope]);

    const trimmedQuery = query.trim();
    const normQuery = useMemo(() => normalizeText(trimmedQuery), [trimmedQuery]);
    const digitsQuery = useMemo(() => trimmedQuery.replace(/\D/g, ''), [trimmedQuery]);

    const matchesField = (value?: string, allowDigits = false): boolean => {
        if (!value) return false;
        if (normalizeText(value).includes(normQuery)) return true;
        if (allowDigits && digitsQuery.length >= 2) {
            const valDigits = value.replace(/\D/g, '');
            if (valDigits.includes(digitsQuery)) return true;
        }
        return false;
    };

    const searchMatches = useMemo(() => {
        if (!trimmedQuery) {
            return {
                cases: [] as typeof cases,
                clients: [] as typeof clients,
                deadlines: [] as typeof deadlines,
                receipts: [] as typeof receipts,
            };
        }

        const matchedCases = cases.filter(c =>
            matchesField(c.number, true) ||
            matchesField(c.title) ||
            matchesField(c.clientName) ||
            matchesField(c.opposingParty) ||
            matchesField(c.folderNumber, true) ||
            matchesField(c.court) ||
            matchesField(c.city) ||
            matchesField(c.area) ||
            matchesField(c.subject)
        );

        const matchedClients = clients.filter(cl =>
            matchesField(cl.name) ||
            matchesField(cl.document, true) ||
            matchesField(cl.phone, true) ||
            matchesField(cl.phoneHome, true) ||
            matchesField(cl.phoneWork, true) ||
            matchesField(cl.email) ||
            matchesField(cl.city) ||
            matchesField(cl.group)
        );

        const matchedDeadlines = deadlines.filter(d => {
            const relCase = d.caseId ? cases.find(c => c.id === d.caseId) : undefined;
            return (
                matchesField(d.title) ||
                matchesField(d.caseTitle) ||
                matchesField(d.customerName) ||
                matchesField(d.court) ||
                matchesField(relCase?.number, true) ||
                matchesField(relCase?.clientName)
            );
        });

        const matchedReceipts = receipts.filter(r =>
            matchesField(r.receiptNumber, true) ||
            matchesField(r.payerName) ||
            matchesField(r.payerDocument, true) ||
            matchesField(r.caseNumber, true) ||
            matchesField(r.description) ||
            matchesField(r.nature) ||
            matchesField(r.emitterName)
        );

        return {
            cases: matchedCases,
            clients: matchedClients,
            deadlines: matchedDeadlines,
            receipts: matchedReceipts,
        };
    }, [trimmedQuery, normQuery, digitsQuery, cases, clients, deadlines, receipts]);

    const items: PaletteItem[] = useMemo(() => {
        if (!trimmedQuery) {
            const quickActions: PaletteItem[] = [
                {
                    id: 'action-new-case',
                    section: 'Ações Rápidas',
                    title: 'Novo Processo',
                    subtitle: 'Cadastrar ação ou consultar no DataJud',
                    icon: Plus,
                    iconTone: isHybrid ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-600',
                    onSelect: () => { setPendingAction('newCase'); onClose(); },
                },
                {
                    id: 'action-new-client',
                    section: 'Ações Rápidas',
                    title: 'Novo Contato',
                    subtitle: 'Cadastrar cliente PF, PJ ou Espólio',
                    icon: Plus,
                    iconTone: isHybrid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600',
                    onSelect: () => { setPendingAction('newClient'); onClose(); },
                },
                {
                    id: 'action-new-deadline',
                    section: 'Ações Rápidas',
                    title: 'Novo Prazo',
                    subtitle: 'Calcular prazo CPC e agendar',
                    icon: Plus,
                    iconTone: isHybrid ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-50 text-amber-600',
                    onSelect: () => { setPendingAction('newDeadline'); onClose(); },
                },
            ];

            const navPages: Array<{ id: string; label: string; icon: React.ComponentType<any>; tone: string }> = [
                { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, tone: isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-slate-100 text-slate-600' },
                { id: 'deadlines', label: 'Prazos', icon: Clock, tone: isHybrid ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-50 text-amber-600' },
                { id: 'calendario', label: 'Calendário', icon: CalendarIcon, tone: isHybrid ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-50 text-purple-600' },
                { id: 'cases', label: 'Processos', icon: Briefcase, tone: isHybrid ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-600' },
                { id: 'clients', label: 'Contatos', icon: Users, tone: isHybrid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600' },
                { id: 'publications', label: 'Publicações', icon: FileText, tone: isHybrid ? 'bg-cyan-500/20 text-cyan-300' : 'bg-cyan-50 text-cyan-600' },
                { id: 'calculations', label: 'Cálculos', icon: Calculator, tone: isHybrid ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-50 text-indigo-600' },
                { id: 'receipts', label: 'Recibos', icon: ReceiptIcon, tone: isHybrid ? 'bg-teal-500/20 text-teal-300' : 'bg-teal-50 text-teal-600' },
                { id: 'team', label: 'Equipe', icon: User, tone: isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-slate-100 text-slate-600' },
            ];

            if (currentUser?.isAdmin) {
                navPages.push({
                    id: 'settings',
                    label: 'Configurações',
                    icon: Settings,
                    tone: isHybrid ? 'bg-[#354751] text-[#e9edef]' : 'bg-slate-100 text-slate-600',
                });
            }

            const navItems: PaletteItem[] = navPages.map(p => ({
                id: `nav-${p.id}`,
                section: 'Navegação Rápida',
                title: p.label,
                icon: p.icon,
                iconTone: p.tone,
                onSelect: () => { setPage(p.id); onClose(); },
            }));

            return [...quickActions, ...navItems];
        }

        const perGroupLimit = scope === 'all' ? 6 : 25;
        const list: PaletteItem[] = [];

        if (scope === 'all' || scope === 'cases') {
            searchMatches.cases.slice(0, perGroupLimit).forEach(c => {
                list.push({
                    id: `case-${c.id}`,
                    section: 'Processos',
                    title: `${c.number}${c.title ? ` — ${c.title}` : ''}`,
                    subtitle: [c.clientName, c.opposingParty ? `vs ${c.opposingParty}` : '', c.folderNumber ? `Pasta ${c.folderNumber}` : ''].filter(Boolean).join(' • '),
                    badge: c.status,
                    badgeTone: c.status === 'Ativo' ? 'blue' : 'slate',
                    icon: Briefcase,
                    iconTone: isHybrid ? 'bg-blue-500/20 text-blue-300' : 'bg-blue-50 text-blue-600',
                    onSelect: () => { setPendingAction(`editCase:${c.id}`); onClose(); },
                });
            });
        }

        if (scope === 'all' || scope === 'clients') {
            searchMatches.clients.slice(0, perGroupLimit).forEach(cl => {
                list.push({
                    id: `client-${cl.id}`,
                    section: 'Contatos',
                    title: cl.name,
                    subtitle: [cl.document, cl.phone, cl.city ? `${cl.city}${cl.state ? `/${cl.state}` : ''}` : ''].filter(Boolean).join(' • '),
                    badge: cl.type,
                    badgeTone: 'emerald',
                    icon: Users,
                    iconTone: isHybrid ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-emerald-600',
                    onSelect: () => { setPendingAction(`viewClient:${cl.id}`); onClose(); },
                });
            });
        }

        if (scope === 'all' || scope === 'deadlines') {
            searchMatches.deadlines.slice(0, perGroupLimit).forEach(d => {
                const relCase = d.caseId ? cases.find(c => c.id === d.caseId) : undefined;
                const isDone = d.status === 'Done' || d.isDone;
                const isCanceled = d.status === 'Canceled';
                list.push({
                    id: `deadline-${d.id}`,
                    section: 'Prazos',
                    title: d.title,
                    subtitle: [
                        d.dueDate ? formatDate(d.dueDate) : '',
                        relCase?.clientName || d.customerName || 'Avulso',
                        relCase?.number || '',
                    ].filter(Boolean).join(' • '),
                    badge: isDone ? 'Concluído' : isCanceled ? 'Cancelado' : 'Pendente',
                    badgeTone: isDone ? 'emerald' : isCanceled ? 'slate' : 'amber',
                    icon: Clock,
                    iconTone: isHybrid ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-50 text-amber-600',
                    onSelect: () => { setPendingAction(`editDeadline:${d.id}`); onClose(); },
                });
            });
        }

        if (scope === 'all' || scope === 'receipts') {
            searchMatches.receipts.slice(0, perGroupLimit).forEach(r => {
                list.push({
                    id: `receipt-${r.id}`,
                    section: 'Recibos',
                    title: `Recibo nº ${r.receiptNumber} — ${r.payerName}`,
                    subtitle: [
                        r.receiptDate ? formatDate(r.receiptDate) : '',
                        r.caseNumber || r.nature,
                    ].filter(Boolean).join(' • '),
                    badge: formatCurrencyBR(r.amount),
                    badgeTone: 'purple',
                    icon: ReceiptIcon,
                    iconTone: isHybrid ? 'bg-purple-500/20 text-purple-300' : 'bg-purple-50 text-purple-600',
                    onSelect: () => { setPendingAction(`viewReceipt:${r.id}`); onClose(); },
                });
            });
        }

        return list;
    }, [trimmedQuery, scope, searchMatches, currentUser, isHybrid, cases, setPendingAction, setPage, onClose]);

    useEffect(() => {
        if (activeIndex >= items.length && items.length > 0) {
            setActiveIndex(0);
        }
    }, [items.length, activeIndex]);

    useEffect(() => {
        const activeEl = itemRefs.current[activeIndex];
        if (activeEl) {
            activeEl.scrollIntoView({ block: 'nearest' });
        }
    }, [activeIndex]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
            return;
        }
        if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            setActiveIndex(prev => (prev + 1) % items.length);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActiveIndex(prev => (prev - 1 + items.length) % items.length);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            const target = items[activeIndex];
            if (target) target.onSelect();
        }
    };

    if (!isOpen) return null;

    const totalMatches =
        searchMatches.cases.length +
        searchMatches.clients.length +
        searchMatches.deadlines.length +
        searchMatches.receipts.length;

    const badgeStyle = (tone: PaletteItem['badgeTone']) => {
        if (isHybrid) {
            switch (tone) {
                case 'blue': return 'bg-blue-500/20 text-blue-300';
                case 'emerald': return 'bg-emerald-500/20 text-emerald-300';
                case 'amber': return 'bg-amber-500/20 text-amber-300';
                case 'rose': return 'bg-rose-500/20 text-rose-300';
                case 'purple': return 'bg-purple-500/20 text-purple-300';
                default: return 'bg-[#354751] text-[#aebac1]';
            }
        }
        switch (tone) {
            case 'blue': return 'bg-blue-50 text-blue-700';
            case 'emerald': return 'bg-emerald-50 text-emerald-700';
            case 'amber': return 'bg-amber-50 text-amber-700';
            case 'rose': return 'bg-rose-50 text-rose-700';
            case 'purple': return 'bg-purple-50 text-purple-700';
            default: return 'bg-slate-100 text-slate-600';
        }
    };

    const scopeTabs: Array<{ id: SearchScope; label: string; count: number }> = [
        { id: 'all', label: 'Tudo', count: totalMatches },
        { id: 'cases', label: 'Processos', count: searchMatches.cases.length },
        { id: 'clients', label: 'Contatos', count: searchMatches.clients.length },
        { id: 'deadlines', label: 'Prazos', count: searchMatches.deadlines.length },
        { id: 'receipts', label: 'Recibos', count: searchMatches.receipts.length },
    ];

    let lastSection = '';

    return (
        <div
            className="fixed inset-0 z-[150] bg-black/50 backdrop-blur-sm flex items-start justify-center pt-16 md:pt-24 px-4 animate-fade-in"
            onClick={onClose}
            onKeyDown={handleKeyDown}
        >
            <div
                className={`w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border flex flex-col max-h-[78vh] ${
                    isHybrid
                        ? 'bg-[#2a3942] border-[#354751] text-[#e9edef]'
                        : 'bg-white border-slate-200 text-slate-900'
                }`}
                onClick={e => e.stopPropagation()}
            >
                {/* Search Input Header */}
                <div className={`flex items-center px-4 py-3.5 border-b gap-3 ${
                    isHybrid ? 'bg-[#202c33] border-[#354751]' : 'bg-white border-slate-100'
                }`}>
                    <Search className={isHybrid ? 'text-[#00a884] shrink-0' : 'text-blue-600 shrink-0'} size={20} />
                    <input
                        ref={inputRef}
                        type="text"
                        value={query}
                        onChange={e => setQuery(e.target.value)}
                        placeholder="Buscar processos (CNJ, pasta, partes), contatos, prazos ou recibos..."
                        className={`flex-1 min-w-0 bg-transparent outline-none text-sm md:text-base ${
                            isHybrid ? 'text-[#e9edef] placeholder-[#8696a0]' : 'text-slate-900 placeholder-slate-400'
                        }`}
                    />
                    {query && (
                        <button
                            type="button"
                            onClick={() => { setQuery(''); inputRef.current?.focus(); }}
                            className={`p-1 rounded-lg transition-colors ${
                                isHybrid ? 'text-[#8696a0] hover:text-[#e9edef] hover:bg-[#354751]' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                            }`}
                            title="Limpar busca"
                        >
                            <X size={16} />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onClose}
                        className={`text-[10px] font-bold px-2 py-1 rounded border hidden sm:inline-block ${
                            isHybrid ? 'bg-[#111b21] border-[#354751] text-[#aebac1]' : 'bg-slate-100 border-slate-200 text-slate-500'
                        }`}
                    >
                        ESC
                    </button>
                </div>

                {/* Scope Filter Pills when searching */}
                {trimmedQuery && (
                    <div className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto custom-scrollbar shrink-0 ${
                        isHybrid ? 'bg-[#202c33]/60 border-[#354751]' : 'bg-slate-50/80 border-slate-100'
                    }`}>
                        {scopeTabs.map(tab => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setScope(tab.id)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold whitespace-nowrap transition-colors flex items-center gap-1.5 ${
                                    scope === tab.id
                                        ? (isHybrid ? 'bg-[#00a884] text-white' : 'bg-blue-600 text-white')
                                        : (isHybrid ? 'bg-[#2a3942] text-[#aebac1] hover:bg-[#354751]' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100')
                                }`}
                            >
                                <span>{tab.label}</span>
                                <span className={`px-1.5 py-0.2 rounded-full text-[10px] tabular-nums ${
                                    scope === tab.id
                                        ? 'bg-white/20 text-white'
                                        : (isHybrid ? 'bg-[#111b21] text-[#8696a0]' : 'bg-slate-100 text-slate-500')
                                }`}>
                                    {tab.count}
                                </span>
                            </button>
                        ))}
                    </div>
                )}

                {/* Results / Navigation List */}
                <div className="flex-1 overflow-y-auto p-2 custom-scrollbar space-y-0.5">
                    {items.length === 0 ? (
                        <div className="py-12 px-4 text-center">
                            <Search size={32} className={`mx-auto mb-2.5 opacity-30 ${isHybrid ? 'text-[#aebac1]' : 'text-slate-400'}`} />
                            <p className={`text-sm font-semibold ${isHybrid ? 'text-[#e9edef]' : 'text-slate-700'}`}>
                                Nenhum resultado para "{trimmedQuery}"
                            </p>
                            <p className={`text-xs mt-1 ${isHybrid ? 'text-[#8696a0]' : 'text-slate-400'}`}>
                                Tente buscar por número CNJ, nome do cliente, CPF/CNPJ, pasta ou número do recibo.
                            </p>
                        </div>
                    ) : (
                        items.map((item, idx) => {
                            const showHeader = item.section !== lastSection;
                            lastSection = item.section;
                            const isActive = idx === activeIndex;
                            const IconComp = item.icon;

                            return (
                                <React.Fragment key={item.id}>
                                    {showHeader && (
                                        <div className={`text-[10px] font-bold uppercase tracking-wider px-3 pt-2.5 pb-1 ${
                                            isHybrid ? 'text-[#8696a0]' : 'text-slate-400'
                                        }`}>
                                            {item.section}
                                        </div>
                                    )}
                                    <button
                                        ref={el => { itemRefs.current[idx] = el; }}
                                        type="button"
                                        onMouseEnter={() => setActiveIndex(idx)}
                                        onClick={item.onSelect}
                                        className={`w-full text-left px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 transition-colors ${
                                            isActive
                                                ? (isHybrid ? 'bg-[#354751]' : 'bg-blue-50/90')
                                                : (isHybrid ? 'hover:bg-[#202c33]/70' : 'hover:bg-slate-50')
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0 flex-1">
                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.iconTone}`}>
                                                <IconComp size={16} />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className={`text-sm font-semibold truncate ${
                                                    isActive
                                                        ? (isHybrid ? 'text-[#00a884]' : 'text-blue-700')
                                                        : (isHybrid ? 'text-[#e9edef]' : 'text-slate-900')
                                                }`}>
                                                    {item.title}
                                                </p>
                                                {item.subtitle && (
                                                    <p className={`text-xs truncate mt-0.5 ${
                                                        isHybrid ? 'text-[#aebac1]' : 'text-slate-500'
                                                    }`}>
                                                        {item.subtitle}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0">
                                            {item.badge && (
                                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums ${badgeStyle(item.badgeTone)}`}>
                                                    {item.badge}
                                                </span>
                                            )}
                                            <ArrowRight size={14} className={`transition-opacity ${
                                                isActive
                                                    ? (isHybrid ? 'text-[#00a884] opacity-100' : 'text-blue-600 opacity-100')
                                                    : 'opacity-0'
                                            }`} />
                                        </div>
                                    </button>
                                </React.Fragment>
                            );
                        })
                    )}
                </div>

                {/* Footer Shortcut Legend */}
                <div className={`px-4 py-2 border-t flex items-center justify-between text-[11px] shrink-0 ${
                    isHybrid ? 'bg-[#202c33] border-[#354751] text-[#8696a0]' : 'bg-slate-50 border-slate-100 text-slate-400'
                }`}>
                    <span>↑↓ Navegar • Enter Abrir • Esc Fechar</span>
                    {trimmedQuery && (
                        <span className="font-semibold tabular-nums">
                            {totalMatches} {totalMatches === 1 ? 'registro encontrado' : 'registros encontrados'}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};
