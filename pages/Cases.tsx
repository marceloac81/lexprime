
import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/Store';
import { Search, Filter, Plus, ChevronRight, X, Briefcase, Clock, FileText, CalendarIcon, User as UserIcon, AlertCircle, Shield, Edit, Trash2, CheckCircle2, GitBranch, ChevronDown, Printer, Copy, Check } from '../components/Icons';
import { CaseStatus, Case, Deadline } from '../types';
import { normalizeText } from '../utils/textUtils';
import { Pagination } from '../components/Pagination';
import { CalculatorModal } from '../components/CalculatorModal';
import { CaseModal } from '../components/CaseModal';
import { formatCurrency, maskCurrency, parseCurrency } from '../utils/currencyUtils';

const AnimatedCounter: React.FC<{ target: number, duration?: number }> = ({ target, duration = 800 }) => {
    const [count, setCount] = useState(0);

    React.useEffect(() => {
        let startTime: number | null = null;
        let animationFrameId: number;

        const animate = (currentTime: number) => {
            if (!startTime) startTime = currentTime;
            const runtime = currentTime - startTime;
            const progress = Math.min(runtime / duration, 1);

            // Ease out quint
            const easedProgress = 1 - Math.pow(1 - progress, 5);

            setCount(Math.floor(easedProgress * target));

            if (progress < 1) {
                animationFrameId = requestAnimationFrame(animate);
            }
        };

        animationFrameId = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(animationFrameId);
    }, [target, duration]);

    return <span>{count}</span>;
};

export const Cases: React.FC = () => {
    const { theme, cases, addCase, updateCase, deleteCase, clearCases, clients, deadlines, pendingAction, setPendingAction, addNotification, setIsLoading, isLoading, currentUser, addDeadline, holidays, teamMembers } = useStore();
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState<string>('all');
    const [areaFilter, setAreaFilter] = useState<string>('all');
    const headerRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(96);

    useEffect(() => {
        const el = headerRef.current;
        if (!el) return;
        const updateHeight = () => setHeaderHeight(el.offsetHeight);
        updateHeight();
        if (typeof ResizeObserver !== 'undefined') {
            const observer = new ResizeObserver(updateHeight);
            observer.observe(el);
            return () => observer.disconnect();
        }
        window.addEventListener('resize', updateHeight);
        return () => window.removeEventListener('resize', updateHeight);
    }, []);
    const [showNewCaseModal, setShowNewCaseModal] = useState(false);
    const [selectedCase, setSelectedCase] = useState<Case | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [sortConfig, setSortConfig] = useState<{ key: keyof Case | 'clientName'; direction: 'asc' | 'desc' } | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, areaFilter, pageSize]);
    const [copiedId, setCopiedId] = useState<string | null>(null);

    const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // New Case Form State
    const [newCase, setNewCase] = useState<Partial<Case>>({
        number: '',
        title: '',
        clientName: '',
        clientPosition: 'Ativo',
        opposingParty: '',
        court: '',
        uf: '',
        city: '',
        area: '',
        folderNumber: '',
        value: undefined,
        valueDate: '',
        status: CaseStatus.Active,
    });

    const [formErrors, setFormErrors] = useState<string[]>([]);
    const [parentSearch, setParentSearch] = useState('');
    const [showParentDropdown, setShowParentDropdown] = useState(false);
    const [areaSearch, setAreaSearch] = useState('');
    const [showAreaDropdown, setShowAreaDropdown] = useState(false);
    const [clientSearch, setClientSearch] = useState('');
    const [showClientDropdown, setShowClientDropdown] = useState(false);

    // List of common legal areas
    const DEFAULT_AREAS = [
        'Cível', 'Trabalhista', 'Criminal', 'Tributário', 'Família', 'Previdenciário',
        'Administrativo', 'Sucessões', 'Empresarial', 'Ambiental'
    ];

    // Simple Brazil States list
    const BR_STATES = [
        'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO'
    ];

    const filteredCases = cases.filter(c => {
        const normalizedTerm = normalizeText(searchTerm);
        const matchesSearch = normalizeText(c.title).includes(normalizedTerm) ||
            normalizeText(c.number).includes(normalizedTerm) ||
            normalizeText(c.clientName).includes(normalizedTerm);
        const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
        const matchesArea = areaFilter === 'all' || (c.area || 'Outros') === areaFilter;
        return matchesSearch && matchesStatus && matchesArea;
    }).sort((a, b) => {
        if (!sortConfig) return 0;
        const { key, direction } = sortConfig;

        let aValue: any = a[key as keyof Case];
        let bValue: any = b[key as keyof Case];

        if (aValue < bValue) return direction === 'asc' ? -1 : 1;
        if (aValue > bValue) return direction === 'asc' ? 1 : -1;
        return 0;
    });

    const visibleCases = filteredCases.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const handleSort = (key: keyof Case | 'clientName') => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };


    const validateForm = (): boolean => {
        const errors: string[] = [];
        if (!newCase.number) errors.push("Número do Processo é obrigatório.");
        if (!newCase.clientName) errors.push("Cliente é obrigatório.");
        if (!newCase.opposingParty) errors.push("Parte Contrária é obrigatória.");
        if (!newCase.uf) errors.push("Estado (UF) é obrigatório.");
        if (!newCase.city) errors.push("Município é obrigatório.");
        if (!newCase.court) errors.push("Vara/Local é obrigatório.");
        if (!newCase.area) errors.push("Área é obrigatória.");

        setFormErrors(errors);
        return errors.length === 0;
    };

    // Handle Quick Action
    React.useEffect(() => {
        if (pendingAction === 'newCase') {
            handleOpenNew();
            setPendingAction(null);
        } else if (pendingAction?.startsWith('editCase:')) {
            const id = pendingAction.split(':')[1];
            const c = cases.find(item => item.id === id);
            if (c) {
                setSelectedCase(c);
            }
            setPendingAction(null);
        }
    }, [pendingAction, setPendingAction, cases]);

    const handleOpenNew = () => {
        setIsEditing(false);
        setNewCase({
            number: '', title: '', clientName: '', clientPosition: 'Ativo', opposingParty: '',
            court: '', uf: '', city: '', area: '', folderNumber: '', value: undefined, valueDate: '',
            status: CaseStatus.Active, parentId: '', relatedType: ''
        });
        setClientSearch('');
        setFormErrors([]);
        setShowNewCaseModal(true);
    };

    const handleOpenEdit = (c: Case) => {
        setIsEditing(true);
        setNewCase({ ...c });
        setClientSearch(c.clientName || '');
        setSelectedCase(null); // Close detail modal
        setFormErrors([]);
        setShowNewCaseModal(true);
    };

    const handlePrint = () => {
        window.print();
    };

    const handleDelete = (id: string, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        if (window.confirm("Tem certeza que deseja excluir este processo permanentemente? Todos os prazos associados também podem ser afetados.")) {
            deleteCase(id);
            setShowNewCaseModal(false);
            setSelectedCase(null);
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsLoading(true);

        // Simulation of network latency for Supabase preparation
        setTimeout(() => {
            // Auto-generate title based on Parties (internal use)
            const generatedTitle = `${newCase.clientName?.split(' ')[0]} vs ${newCase.opposingParty?.split(' ')[0]}`;

            const caseData: Case = {
                ...newCase as Case,
                title: generatedTitle,
                lastUpdate: new Date().toISOString(),
            };

            if (isEditing && newCase.id) {
                updateCase(caseData);
            } else {
                addCase({
                    ...caseData,
                    id: Date.now().toString(),
                    tags: ['Novo', newCase.area || 'Geral'],
                    documents: [],
                    history: [{
                        id: Date.now().toString(),
                        date: new Date().toISOString(),
                        description: 'Processo cadastrado no sistema',
                        user: 'Dr. Admin'
                    }]
                });
            }

            setIsLoading(false);
            setShowNewCaseModal(false);
            setFormErrors([]);
        }, 600);
    };

    const StatusBadge = ({ status }: { status: string }) => (
        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide
      ${status === CaseStatus.Active ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' : ''}
      ${status === CaseStatus.Archived ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400' : ''}
    `}>
            {status}
        </span>
    );

    return (
        <div className={`animate-fade-in pb-20 relative min-h-full ${theme === 'hybrid' ? 'bg-[#222e35]' : ''}`}>
            {/* Header - Sticky on Desktop, Scrollable on Mobile */}
            <div ref={headerRef} className={`md:sticky md:top-0 z-40 md:z-50 px-4 md:px-8 pt-4 md:pt-6 pb-4 border-b transition-colors shadow-sm no-print ${theme === 'hybrid'
                ? 'bg-[#202c33] border-emerald-500/20'
                : 'bg-slate-50 dark:bg-dark-950 border-slate-200 dark:border-slate-800'
                }`}>
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="shrink-0">
                        <h1 className={`text-2xl md:text-3xl font-bold tracking-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Processos</h1>
                        <p className={`text-sm mt-1 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500 dark:text-slate-400'}`}>
                            {cases.length === 0 ? "Nenhum processo cadastrado." :
                                filteredCases.length === cases.length ?
                                    <span key="total">Total de <AnimatedCounter target={cases.length} /> {cases.length === 1 ? 'processo' : 'processos'}.</span> :
                                    <span key="filtered">Exibindo <AnimatedCounter target={filteredCases.length} /> de {cases.length} processos.</span>
                            }
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 flex-1 xl:justify-end">
                        {/* Search Input */}
                        <div className={`relative flex-1 min-w-[200px] xl:max-w-[300px] flex items-center gap-2 px-3 py-2 rounded-lg border transition-colors ${
                            theme === 'hybrid'
                                ? 'bg-[#2a3942] border-[#354751] text-[#e9edef]'
                                : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                        }`}>
                            <Search size={16} className={theme === 'hybrid' ? 'text-[#aebac1] shrink-0' : 'text-slate-400 shrink-0'} />
                            <input
                                type="text"
                                placeholder="Buscar processos, partes ou número..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className={`flex-1 min-w-0 bg-transparent outline-none text-sm ${theme === 'hybrid' ? 'text-[#e9edef] placeholder:text-[#aebac1]/50' : 'text-slate-900 dark:text-white placeholder:text-slate-400'}`}
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="text-slate-400 hover:text-slate-600"
                                    title="Limpar busca"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        {/* Status Filter Pills */}
                        <div className={`inline-flex items-center p-1 rounded-lg border ${
                            theme === 'hybrid'
                                ? 'bg-[#2a3942] border-[#354751]'
                                : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                        }`}>
                            {['all', CaseStatus.Active, CaseStatus.Archived].map(status => (
                                <button
                                    key={status}
                                    type="button"
                                    onClick={() => setStatusFilter(status)}
                                    className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase transition-all whitespace-nowrap ${statusFilter === status
                                        ? (theme === 'hybrid' ? 'bg-[#00a884] text-white shadow-sm' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm')
                                        : (theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-700')
                                    }`}
                                >
                                    {status === 'all' ? 'Todos' : status}
                                </button>
                            ))}
                        </div>

                        {/* Area Filter Select */}
                        <select
                            value={areaFilter}
                            onChange={(e) => setAreaFilter(e.target.value)}
                            aria-label="Filtrar por área"
                            className={`px-2.5 py-2 rounded-lg text-xs md:text-sm font-semibold outline-none cursor-pointer border transition-colors ${
                                theme === 'hybrid'
                                    ? 'bg-[#2a3942] text-[#e9edef] border-[#354751] focus:border-[#00a884]'
                                    : 'bg-white text-slate-700 border-slate-200 focus:border-blue-500 dark:bg-dark-800 dark:text-slate-200 dark:border-slate-700'
                            }`}
                        >
                            <option value="all">Todas as áreas</option>
                            {Array.from(new Set(cases.map(c => c.area || 'Outros'))).sort((a, b) => a.localeCompare(b, 'pt-BR')).map(area => (
                                <option key={area} value={area}>{area}</option>
                            ))}
                        </select>

                        {/* Print Button (compact icon, matching Deadlines) */}
                        <button
                            type="button"
                            onClick={handlePrint}
                            title="Imprimir lista de processos"
                            className={`p-2 rounded-lg flex items-center justify-center transition-all shadow-sm active:scale-95 no-print border ${theme === 'hybrid'
                                ? 'bg-[#2a3942] hover:bg-[#354751] text-[#e9edef] border-[#354751]'
                                : 'bg-white dark:bg-dark-800 hover:bg-slate-50 dark:hover:bg-dark-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                }`}
                        >
                            <Printer size={18} />
                        </button>

                        {/* New Case Button */}
                        <button
                            type="button"
                            onClick={handleOpenNew}
                            className={`px-4 py-2 rounded-lg flex items-center justify-center gap-1.5 text-sm font-semibold transition-all shadow-md transform active:scale-95 no-print shrink-0 ${theme === 'hybrid'
                                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20'
                                : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-500/20'
                                }`}
                        >
                            <Plus size={18} /> Novo Processo
                        </button>
                    </div>
                </div>
            </div>

            <div className="px-4 md:px-8 pt-4">

                {/* Responsive List Container */}
                <div className={`flex-1 flex flex-col ${
                    theme === 'hybrid' 
                        ? 'bg-transparent md:bg-[#2a3942] md:rounded-xl md:shadow-sm md:border md:border-[#354751]' 
                        : 'bg-transparent md:bg-white md:dark:bg-dark-800 md:rounded-xl md:shadow-sm md:border md:border-slate-200 md:dark:border-slate-700'
                }`}>

                    {/* DESKTOP TABLE VIEW (Hidden on Mobile) */}
                    <div className="hidden md:block">
                        <table className="w-full text-left border-collapse">
                            <thead className="md:sticky z-30 shadow-sm" style={{ top: Math.max(0, headerHeight - 1) }}>
                                <tr className={`border-b ${
                                    theme === 'hybrid' 
                                        ? 'border-[#354751] bg-[#202c33]'
                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-dark-900'
                                }`}>
                                    <th onClick={() => handleSort('number')} className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider w-[26%] cursor-pointer transition-colors ${
                                        theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-900'
                                    }`}>
                                        <div className="flex items-center gap-1">Processo nº {sortConfig?.key === 'number' && (sortConfig.direction === 'asc' ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />)}</div>
                                    </th>
                                    <th onClick={() => handleSort('clientName')} className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                                        theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-900'
                                    }`}>
                                        <div className="flex items-center gap-1">Partes {sortConfig?.key === 'clientName' && (sortConfig.direction === 'asc' ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />)}</div>
                                    </th>
                                    <th onClick={() => handleSort('court')} className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                                        theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-900'
                                    }`}>
                                        <div className="flex items-center gap-1">Local {sortConfig?.key === 'court' && (sortConfig.direction === 'asc' ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />)}</div>
                                    </th>
                                    <th onClick={() => handleSort('status')} className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                                        theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-900'
                                    }`}>
                                        <div className="flex items-center gap-1">Status {sortConfig?.key === 'status' && (sortConfig.direction === 'asc' ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />)}</div>
                                    </th>
                                    <th onClick={() => handleSort('folderNumber')} className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors ${
                                        theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-900'
                                    }`}>
                                        <div className="flex items-center gap-1">Pasta {sortConfig?.key === 'folderNumber' && (sortConfig.direction === 'asc' ? <ChevronDown size={14} className="rotate-180" /> : <ChevronDown size={14} />)}</div>
                                    </th>
                                    <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider text-right ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Ações</th>
                                </tr>
                            </thead>
                            <tbody className={`divide-y ${theme === 'hybrid' ? 'divide-[#354751]' : 'divide-slate-100 dark:divide-slate-700'}`}>
                                {visibleCases.map((c, index) => (
                                    <tr
                                        key={c.id}
                                        onDoubleClick={() => setSelectedCase(c)}
                                        className={`transition-colors cursor-pointer group ${
                                            theme === 'hybrid'
                                                ? 'hover:bg-[#354751]'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-700'
                                        }`}
                                        title="Clique duplo para ver detalhes"
                                    >
                                        <td className="py-2 px-4">
                                            <div className="flex items-center gap-3">
                                                <div className={`p-1.5 rounded-lg ${
                                                    theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'
                                                }`}>
                                                    <Briefcase size={16} />
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-1.5">
                                                        <div className={`font-bold text-sm ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{c.number}</div>
                                                        <button
                                                            onClick={(e) => handleCopy(e, c.number, c.id + '-desktop')}
                                                            className={`group relative shrink-0 flex items-center justify-center rounded transition-all w-6 h-6 ${copiedId === c.id + '-desktop' ? 'text-green-500 opacity-100 bg-green-500/10' : theme === 'hybrid' ? 'text-[#aebac1] opacity-80 hover:opacity-100 hover:text-[#e9edef]' : 'text-slate-400 opacity-80 hover:opacity-100 hover:text-slate-700'}`}
                                                            title="Copiar número"
                                                        >
                                                            {copiedId === c.id + '-desktop' ? (
                                                                <Check size={14} strokeWidth={3} />
                                                            ) : (
                                                                <Copy size={14} />
                                                            )}
                                                        </button>
                                                    </div>
                                                    {(c.tribunal || c.area) && (
                                                        <div className={`text-xs mt-0.5 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>
                                                            {c.tribunal && <span>{c.tribunal} {c.area && '- '}</span>}
                                                            {c.area}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-2 px-4">
                                            <div className="flex flex-col gap-0.5">
                                                <div className="flex items-center gap-2">
                                                    <span className={`w-2 h-2 shrink-0 rounded-full ${c.clientPosition === 'Ativo' ? 'bg-green-500' : c.clientPosition === 'Passivo' ? 'bg-rose-500' : 'bg-blue-500'}`} />
                                                    <span className={`text-sm font-medium truncate max-w-[260px] ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`} title={c.clientName}>{c.clientName}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="w-2 h-2 shrink-0 rounded-full bg-slate-300" />
                                                    <span className={`text-xs truncate max-w-[260px] ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`} title={c.opposingParty}>vs {c.opposingParty}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-2 px-4">
                                            <div className={`text-sm ${theme === 'hybrid' ? 'text-[#d1d7db]' : 'text-slate-700 dark:text-slate-300'}`}>{c.court}</div>
                                            <div className={`text-xs ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>{c.city} - {c.uf}</div>
                                        </td>
                                        <td className="py-2 px-4">
                                            <StatusBadge status={c.status} />
                                        </td>
                                        <td className="py-2 px-4 text-sm font-mono text-slate-500">
                                            {c.folderNumber || '-'}
                                        </td>
                                        <td className="py-2 px-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                {(currentUser?.isAdmin || c.createdBy === currentUser?.id) && (
                                                    <button
                                                        onClick={(e) => handleDelete(c.id, e)}
                                                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                                        title="Excluir Processo"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                )}
                                                <ChevronRight size={20} className="text-slate-300 group-hover:text-primary-500 transition-colors" />
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* MOBILE CARDS VIEW (Hidden on Desktop) */}
                    <div className="md:hidden flex flex-col gap-4 pb-20">
                        {visibleCases.map((c, index) => (
                            <div
                                key={c.id}
                                onDoubleClick={() => setSelectedCase(c)}
                                className={`p-5 rounded-xl border shadow-sm active:scale-[0.99] transition-all ${
                                    theme === 'hybrid' 
                                        ? 'bg-[#2a3942] border-[#354751]' 
                                        : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                                }`}
                                title="Clique duplo para ver detalhes"
                            >
                                {/* Header: Number & Status */}
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-2">
                                        <div className={`p-1.5 rounded ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400'}`}>
                                            <Briefcase size={16} />
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <span className={`font-bold text-sm ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{c.number}</span>
                                            <button
                                                onClick={(e) => handleCopy(e, c.number, c.id + '-mobile')}
                                                className={`shrink-0 flex items-center justify-center gap-1 px-1 py-0.5 rounded transition-all min-w-[20px] ${copiedId === c.id + '-mobile' ? 'text-green-500 opacity-100 bg-green-500/10' : theme === 'hybrid' ? 'text-[#aebac1] opacity-40 hover:opacity-100 hover:text-[#e9edef]' : 'text-slate-400 opacity-40 hover:opacity-100 hover:text-slate-700'}`}
                                                title={copiedId === c.id + '-mobile' ? "Processo copiado!" : "Copiar número"}
                                            >
                                                {copiedId === c.id + '-mobile' ? (
                                                    <>
                                                        <Check size={11} strokeWidth={3} />
                                                        <span className="text-[9px] font-bold">Copiado</span>
                                                    </>
                                                ) : (
                                                    <Copy size={11} />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <StatusBadge status={c.status} />
                                        {(currentUser?.isAdmin || c.createdBy === currentUser?.id) && (
                                            <button
                                                onClick={(e) => handleDelete(c.id, e)}
                                                className={`p-1 transition-colors ${theme === 'hybrid' ? 'text-[#aebac1] hover:text-[#00a884]' : 'text-slate-300 hover:text-rose-500'}`}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Parties */}
                                <div className="mb-3 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className={`w-1.5 h-1.5 rounded-full ${c.clientPosition === 'Ativo' ? 'bg-green-500' : c.clientPosition === 'Passivo' ? 'bg-rose-500' : 'bg-blue-500'}`} />
                                        <span className={`font-bold text-sm ${theme === 'hybrid' ? 'text-[#d1d7db]' : 'text-slate-800 dark:text-slate-200'}`}>{c.clientName}</span>
                                    </div>
                                    <div className="flex items-center gap-2 pl-3.5">
                                        <span className={theme === 'hybrid' ? 'text-[#aebac1]/70' : 'text-xs text-slate-400'}>vs</span>
                                        <span className={`text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>{c.opposingParty}</span>
                                    </div>
                                </div>

                                {/* Footer: Location & Folder */}
                                <div className={`pt-3 border-t flex justify-between items-end ${theme === 'hybrid' ? 'border-[#354751]' : 'border-slate-100 dark:border-slate-700'}`}>
                                    <div>
                                        <p className={`text-xs font-medium ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{c.court}</p>
                                        <p className={`text-xs ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                            {c.city} - {c.uf} • {c.tribunal && <span>{c.tribunal} - </span>}{c.area}
                                        </p>
                                    </div>
                                    {c.folderNumber && (
                                        <div className={`px-2 py-1 rounded text-[10px] font-mono ${theme === 'hybrid' ? 'bg-[#202c33] text-[#aebac1]' : 'bg-slate-100 dark:bg-slate-800 text-slate-50'}`}>
                                            {c.folderNumber}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                <Pagination
                    currentPage={currentPage}
                    totalItems={filteredCases.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    itemLabel="processos"
                    theme={theme}
                />

                {/* Detail Modal */}
                {selectedCase && (
                    <CaseDetailModal
                        c={selectedCase}
                        onClose={() => setSelectedCase(null)}
                        deadlines={deadlines.filter(d => d.caseId === selectedCase.id)}
                        onEdit={() => handleOpenEdit(selectedCase)}
                        onDelete={() => handleDelete(selectedCase.id)}
                        onSelectCase={(newCase) => setSelectedCase(newCase)}
                    />
                )}

                {/* New/Edit Case Modal */}
                {showNewCaseModal && (
                    <CaseModal
                        onClose={() => setShowNewCaseModal(false)}
                        onSave={(caseData) => {
                            setIsLoading(true);
                            setTimeout(() => {
                                if (isEditing && newCase.id) {
                                    updateCase(caseData);
                                } else {
                                    addCase(caseData);
                                }
                                setIsLoading(false);
                                setShowNewCaseModal(false);
                            }, 600);
                        }}
                        clients={clients}
                        cases={cases}
                        initialData={isEditing ? newCase : undefined}
                        isEditing={isEditing}
                        teamMembers={teamMembers}
                    />
                )}
                {/* Print Styles */}
                <style dangerouslySetInnerHTML={{
                    __html: `
                @media print {
                    @page {
                        margin: 1cm;
                        size: landscape;
                    }
                    body {
                        background: white !important;
                        color: black !important;
                    }
                    .no-print, 
                    nav, 
                    aside, 
                    header, 
                    button,
                    .bg-primary-600,
                    .shadow-lg,
                    [role="button"] {
                        display: none !important;
                    }
                    .animate-fade-in {
                        animation: none !important;
                    }
                    .p-2, .md\\:p-8 {
                        padding: 0 !important;
                        margin: 0 !important;
                    }
                    .bg-white, .dark\\:bg-dark-800 {
                        background: transparent !important;
                        box-shadow: none !important;
                        border: none !important;
                    }
                    table {
                        width: 100% !important;
                        border-collapse: collapse !important;
                    }
                    th, td {
                        border-bottom: 1px solid #e2e8f0 !important;
                        color: black !important;
                        padding: 8px !important;
                    }
                    .text-slate-500, .text-slate-400 {
                        color: #64748b !important;
                    }
                    .dark {
                        color-scheme: light !important;
                    }
                    /* Ensure table fills page */
                    .flex-1 {
                        display: block !important;
                    }
                    .hidden.md\\:block {
                        display: block !important;
                    }
                    .md\\:hidden {
                        display: none !important;
                    }
                }
            ` }} />
            </div>
        </div>
    );
};

const CaseDetailModal: React.FC<{ c: Case, onClose: () => void, deadlines: Deadline[], onEdit: () => void, onDelete: () => void, onSelectCase?: (c: Case) => void }> = ({ c, onClose, deadlines, onEdit, onDelete, onSelectCase }) => {
    const { addDeadline, holidays, cases, updateCase, currentUser, teamMembers } = useStore();
    const [activeTab, setActiveTab] = useState<'timeline' | 'occurrences' | 'info'>('info');
    const [showDeadlineModal, setShowDeadlineModal] = useState(false);

    // Occurrences form state
    const [newOccDate, setNewOccDate] = useState(new Date().toISOString().split('T')[0]);
    const [newOccText, setNewOccText] = useState('');

    const handleAddOccurrence = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newOccText) return;

        const newOccurrence = {
            id: Date.now().toString(),
            date: newOccDate,
            description: newOccText
        };

        const updatedOccurrences = [...(c.occurrences || []), newOccurrence].sort((a, b) => b.date.localeCompare(a.date));

        updateCase({
            ...c,
            occurrences: updatedOccurrences
        });

        setNewOccText('');
    };

    const handleDeleteOccurrence = (occId: string) => {
        if (!window.confirm('Excluir esta ocorrência?')) return;
        updateCase({
            ...c,
            occurrences: (c.occurrences || []).filter(o => o.id !== occId)
        });
    };

    const handleSaveDeadline = (d: Deadline) => {
        addDeadline(d);
        setShowDeadlineModal(false);
    };

    const handleToggleArchive = () => {
        const newStatus = c.status === CaseStatus.Archived ? CaseStatus.Active : CaseStatus.Archived;
        updateCase({ ...c, status: newStatus });
        // Keeping modal open to see change, or close it? Let's keep open and update UI
        // Since 'c' prop is from parent state, it might not update immediately if parent doesn't re-render with new data. 
        // Ideally we should use internal state or rely on parent update. 
        // For now, let's close it to avoid state sync complexity in this simple view.
        onClose();
    };

    const isArchived = c.status === CaseStatus.Archived;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[200] flex items-end md:items-center justify-center animate-fade-in">
            <div className="bg-white dark:bg-dark-800 w-full md:w-[96%] md:max-w-[1400px] h-[95vh] md:h-[92vh] md:rounded-2xl rounded-t-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-700">
                {/* Header */}
                <div className="p-4 md:p-6 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-dark-900 flex justify-between items-start shrink-0">
                    <div className="flex gap-4 items-start">
                        <div className="hidden md:block p-3 bg-white dark:bg-dark-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                            <Briefcase size={24} className="text-primary-600" />
                        </div>
                        <div>
                            <div className="flex items-center gap-3 flex-wrap">
                                <h2 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white truncate max-w-[200px] md:max-w-none">{c.number}</h2>
                                <button
                                    onClick={onEdit}
                                    className="px-3 py-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 dark:bg-primary-950/30 dark:hover:bg-primary-900/30 text-primary-600 dark:text-primary-400 font-bold text-sm transition-all flex items-center gap-1.5 border border-primary-200/50 dark:border-primary-800/30 active:scale-95 shadow-sm shrink-0"
                                    title="Editar Processo"
                                >
                                    <Edit size={14} />
                                    <span>Editar Processo</span>
                                </button>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-slate-500 mt-1 flex-wrap">
                                <span className="font-semibold hidden md:inline">{c.title}</span>
                                <span className="hidden md:inline">•</span>
                                <span>{c.uf} - {c.city}</span>
                                <span>•</span>
                                <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase ${c.status === CaseStatus.Active ? 'bg-blue-100 text-blue-700' :
                                    c.status === CaseStatus.Archived ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-700'
                                    }`}>{c.status}</span>
                            </div>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors">
                        <X size={24} className="text-slate-500" />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-dark-800 px-2 md:px-6 shrink-0 overflow-x-auto">
                    {[
                        { id: 'timeline', label: 'Linha do Tempo', icon: Clock },
                        { id: 'occurrences', label: 'Ocorrências', icon: FileText },
                        { id: 'info', label: 'Informações', icon: Briefcase },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 px-4 md:px-6 py-4 font-medium text-sm border-b-2 transition-colors whitespace-nowrap ${activeTab === tab.id
                                ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                                }`}
                        >
                            <tab.icon size={16} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50/50 dark:bg-dark-900/50 custom-scrollbar">
                    {activeTab === 'timeline' && (
                        <div className="space-y-8 max-w-3xl mx-auto">
                            {/* Deadlines Integration */}
                            {deadlines.length > 0 && (
                                <div className="mb-8">
                                    <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Prazos Pendentes</h3>
                                    <div className="space-y-3">
                                        {deadlines.map(d => (
                                            <div key={d.id} className="flex flex-col md:flex-row md:items-center gap-2 md:gap-4 p-4 bg-white dark:bg-dark-800 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm border-l-4 border-l-amber-500">
                                                <div className="flex-1">
                                                    <h4 className="font-medium text-slate-900 dark:text-white">{d.title}</h4>
                                                    <p className="text-xs text-slate-500">{d.type}</p>
                                                </div>
                                                <div className="md:text-right flex justify-between md:block">
                                                    <p className="text-sm font-bold text-rose-500">{new Date(d.dueDate).toLocaleDateString()}</p>
                                                    <p className="text-xs text-slate-400">Vencimento</p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* History */}
                            <div>
                                <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4">Histórico de Movimentações</h3>
                                <div className="relative pl-8 space-y-8 before:absolute before:left-3 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700">
                                    {c.history?.map((h, idx) => (
                                        <div key={h.id} className="relative animate-slide-in">
                                            <div className="absolute -left-8 top-1 w-6 h-6 rounded-full bg-white dark:bg-dark-800 border-2 border-primary-500 flex items-center justify-center">
                                                <div className="w-2 h-2 bg-primary-500 rounded-full"></div>
                                            </div>
                                            <div className="bg-white dark:bg-dark-800 p-4 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
                                                <p className="text-sm text-slate-500 mb-1">{new Date(h.date).toLocaleString()}</p>
                                                <p className="text-slate-900 dark:text-white font-medium">{h.description}</p>
                                                <p className="text-xs text-slate-400 mt-2">Por: {h.user}</p>
                                            </div>
                                        </div>
                                    ))}
                                    {!c.history?.length && <p className="text-slate-400 italic">Nenhuma movimentação registrada.</p>}
                                </div>
                            </div>
                        </div>
                    )}

                    {activeTab === 'occurrences' && (
                        <div className="space-y-6 max-w-4xl mx-auto">
                            {/* Form */}
                            <div className="bg-white dark:bg-dark-800 p-6 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4 uppercase tracking-wider">Nova Ocorrência</h3>
                                <form onSubmit={handleAddOccurrence} className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        <div className="md:col-span-1">
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Data</label>
                                            <input
                                                type="date"
                                                value={newOccDate}
                                                onChange={e => setNewOccDate(e.target.value)}
                                                className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white text-sm"
                                            />
                                        </div>
                                        <div className="md:col-span-3">
                                            <label className="block text-xs font-semibold text-slate-500 uppercase mb-1">Ocorrência (Anotação Livre)</label>
                                            <div className="flex gap-2">
                                                <input
                                                    placeholder="Escreva o que aconteceu..."
                                                    value={newOccText}
                                                    onChange={e => setNewOccText(e.target.value)}
                                                    className="flex-1 p-2.5 rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white text-sm"
                                                />
                                                <button type="submit" className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg font-bold transition-colors">
                                                    Adicionar
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </form>
                            </div>

                            {/* List */}
                            <div className="space-y-3">
                                {(c.occurrences || []).length > 0 ? (
                                    (c.occurrences || []).map(occ => (
                                        <div key={occ.id} className="bg-white dark:bg-dark-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex gap-4 group">
                                            <div className="shrink-0 flex flex-col items-center">
                                                <span className="text-sm font-bold text-primary-600 dark:text-primary-400">{new Date(occ.date).toLocaleDateString('pt-BR')}</span>
                                                <div className="w-0.5 flex-1 bg-slate-100 dark:bg-slate-700 my-1"></div>
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-slate-800 dark:text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">{occ.description}</p>
                                            </div>
                                            {(currentUser?.isAdmin || c.createdBy === currentUser?.id) && (
                                                <button
                                                    onClick={() => handleDeleteOccurrence(occ.id)}
                                                    className="opacity-0 group-hover:opacity-100 p-2 text-slate-300 hover:text-rose-500 transition-all rounded-lg"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                            )}
                                        </div>
                                    ))
                                ) : (
                                    <div className="text-center py-12 bg-white dark:bg-dark-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                                        <FileText size={48} className="mx-auto text-slate-200 mb-3" />
                                        <p className="text-slate-400 italic">Nenhuma ocorrência registrada para este processo.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {activeTab === 'info' && (
                        <div className="space-y-6 max-w-5xl mx-auto text-sm">
                            {/* Partes Principais */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="p-4 bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-100 dark:border-emerald-900/30 rounded-xl flex items-start gap-3">
                                    <div className="p-2.5 bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 rounded-lg">
                                        <UserIcon size={22} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block mb-0.5">
                                            Cliente ({c.clientPosition === 'Ativo' ? 'Autor / Requerente' : c.clientPosition === 'Passivo' ? 'Réu / Requerido' : 'Terceiro Interessado'})
                                        </span>
                                        <p className="text-base md:text-lg font-bold text-slate-800 dark:text-slate-200 truncate">{c.clientName}</p>
                                    </div>
                                </div>

                                <div className="p-4 bg-rose-50/40 dark:bg-rose-950/10 border border-rose-100 dark:border-rose-900/30 rounded-xl flex items-start gap-3">
                                    <div className="p-2.5 bg-rose-500/10 dark:bg-rose-500/20 text-rose-600 dark:text-rose-400 rounded-lg">
                                        <UserIcon size={22} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block mb-0.5">
                                            Parte Contrária ({c.clientPosition === 'Ativo' ? 'Réu / Requerido' : c.clientPosition === 'Passivo' ? 'Autor / Requerente' : 'Terceiro Interessado'})
                                        </span>
                                        <p className="text-base md:text-lg font-bold text-slate-800 dark:text-slate-200 truncate">{c.opposingParty}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Informações Estruturadas em Grade Compacta */}
                            <div className="bg-white dark:bg-dark-800 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden shadow-sm">
                                <div className="p-4 border-b border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-dark-900/30 flex items-center justify-between">
                                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                                        <Briefcase size={16} className="text-primary-500" /> Detalhes do Processo
                                    </h4>
                                    {c.status && (
                                        <span className={`px-2.5 py-1 rounded text-xs font-bold uppercase tracking-wider ${
                                            c.status === CaseStatus.Active 
                                                ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400' 
                                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                                        }`}>
                                            Status: {c.status}
                                        </span>
                                    )}
                                </div>
                                <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-y divide-slate-100 dark:divide-slate-700/50">
                                    {/* Row 1 */}
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-t-0 border-l-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Processo nº</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200 break-all select-all">{c.number}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-t-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Tribunal</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.tribunal || '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-t-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Área do Direito</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.area || '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-t-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Assunto</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200 truncate" title={c.subject}>{c.subject || '-'}</p>
                                    </div>

                                    {/* Row 2 */}
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-l-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Juízo / Vara</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200 truncate" title={c.court}>{c.court || '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Cidade / UF</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.city && c.uf ? `${c.city} - ${c.uf}` : '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Pasta Física</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.folderNumber || '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Probabilidade</span>
                                        <p className={`text-sm font-extrabold ${
                                            c.probability === 'Alta' ? 'text-green-600 dark:text-green-400' : 
                                            c.probability === 'Média' ? 'text-amber-600 dark:text-amber-400' : 
                                            c.probability === 'Baixa' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-850 dark:text-slate-200'
                                        }`}>{c.probability || '-'}</p>
                                    </div>

                                    {/* Row 3 */}
                                    <div className="p-4 flex flex-col justify-between min-w-0 border-l-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Valor da Causa</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.value ? formatCurrency(c.value) : '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Data de Distribuição</span>
                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200">{c.valueDate ? new Date(c.valueDate + 'T12:00:00').toLocaleDateString('pt-BR') : '-'}</p>
                                    </div>
                                    <div className="p-4 flex flex-col justify-between min-w-0 col-span-2">
                                        <span className="text-xs font-bold text-slate-400 dark:text-slate-550 uppercase tracking-wider mb-1">Marcadores (Tags)</span>
                                        <div className="flex flex-wrap gap-1.5 mt-1">
                                            {c.tags && c.tags.length > 0 ? (
                                                c.tags.map(t => (
                                                    <span key={t} className="px-2.5 py-1 bg-slate-100 dark:bg-slate-700/60 text-slate-650 dark:text-slate-300 text-xs font-bold rounded uppercase tracking-wider">
                                                        {t}
                                                    </span>
                                                ))
                                            ) : (
                                                <span className="text-sm text-slate-400 italic font-medium">-</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Desdobramentos e Vínculos */}
                            {(c.parentId || cases.some(other => other.parentId === c.id)) && (
                                <div className="bg-white dark:bg-dark-800 p-5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm space-y-4">
                                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-2">
                                        <GitBranch size={16} className="text-purple-500" /> Processos Relacionados
                                    </h4>
                                    <div className="space-y-3">
                                        {/* Parent */}
                                        {c.parentId && (() => {
                                            const parent = cases.find(p => p.id === c.parentId);
                                            return parent ? (
                                                <div className="p-4 bg-purple-50/50 dark:bg-purple-950/10 border border-purple-100 dark:border-purple-900/30 rounded-lg flex items-center justify-between">
                                                    <div>
                                                        <p className="text-xs font-bold text-purple-600 dark:text-purple-400 uppercase mb-1">Processo Originário ({c.relatedType || 'Origem'})</p>
                                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200 break-all">{parent.number}</p>
                                                    </div>
                                                    <button 
                                                        onClick={() => {
                                                            if (onSelectCase) {
                                                                onSelectCase(parent);
                                                            } else {
                                                                onClose();
                                                                window.setTimeout(() => updateCase(parent), 100);
                                                            }
                                                        }} 
                                                        className="px-3 py-1.5 text-xs font-bold text-purple-600 bg-white dark:bg-dark-800 hover:bg-purple-100 dark:hover:bg-purple-900/30 border border-purple-200 dark:border-purple-800/50 rounded-lg transition-colors flex items-center gap-1.5"
                                                    >
                                                        <Briefcase size={14} />
                                                        <span>Acessar</span>
                                                    </button>
                                                </div>
                                            ) : null;
                                        })()}

                                        {/* Children */}
                                        {cases.filter(child => child.parentId === c.id).map(child => (
                                            <div key={child.id} className="p-3 ml-4 border-l-2 border-slate-200 dark:border-slate-700 pl-4 relative">
                                                <div className="absolute -left-[9px] top-1/2 -translate-y-1/2 w-4 h-[2px] bg-slate-200 dark:bg-slate-700"></div>
                                                <div className="flex justify-between items-center gap-3">
                                                    <div>
                                                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 mb-1 inline-block uppercase tracking-wider">
                                                            {child.relatedType || 'Desdobramento'}
                                                        </span>
                                                        <p className="text-sm font-bold text-slate-850 dark:text-slate-200 break-all">{child.number}</p>
                                                    </div>
                                                    <button 
                                                        onClick={() => {
                                                            if (onSelectCase) {
                                                                onSelectCase(child);
                                                            } else {
                                                                onClose();
                                                                window.setTimeout(() => updateCase(child), 100);
                                                            }
                                                        }} 
                                                        className="px-3 py-1.5 text-xs font-bold text-slate-650 bg-white dark:bg-dark-800 hover:bg-slate-100 dark:hover:bg-slate-700/60 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors flex items-center gap-1.5"
                                                    >
                                                        <Briefcase size={14} />
                                                        <span>Acessar</span>
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Descrição / Observações */}
                            {c.description && (
                                <div className="bg-white dark:bg-dark-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-2">
                                        <FileText size={16} className="text-amber-500" /> Descrição / Observações
                                    </h4>
                                    <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap bg-slate-50/50 dark:bg-dark-900/30 p-4 rounded-lg border border-slate-100 dark:border-slate-800/50">
                                        {c.description}
                                    </div>
                                </div>
                            )}

                            {/* Informações do Sistema (Metadados) */}
                            <div className="bg-slate-50/50 dark:bg-dark-900/20 p-4 rounded-xl border border-slate-200/60 dark:border-slate-800/60 grid grid-cols-1 md:grid-cols-3 gap-4 text-center md:text-left">
                                <div className="text-sm text-slate-400 font-medium">
                                    <span className="uppercase text-xs font-bold tracking-wider block mb-1 text-slate-400/80">Criado Por</span>
                                    <span className="font-bold text-slate-600 dark:text-slate-400">
                                        {teamMembers.find(t => t.id === c.createdBy)?.name || 'Dr. Admin'}
                                    </span>
                                </div>
                                <div className="text-sm text-slate-400 font-medium">
                                    <span className="uppercase text-xs font-bold tracking-wider block mb-1 text-slate-400/80">Data de Cadastro</span>
                                    <span className="font-bold text-slate-600 dark:text-slate-400">
                                        {c.createdAt ? new Date(c.createdAt).toLocaleString('pt-BR') : '-'}
                                    </span>
                                </div>
                                <div className="text-sm text-slate-400 font-medium">
                                    <span className="uppercase text-xs font-bold tracking-wider block mb-1 text-slate-400/80">Última Atualização</span>
                                    <span className="font-bold text-slate-600 dark:text-slate-400">
                                        {c.lastUpdate ? new Date(c.lastUpdate).toLocaleString('pt-BR') : '-'}
                                    </span>
                                </div>
                            </div>

                            <div className="text-xs text-slate-400 text-center pt-2 uppercase tracking-widest">
                                ID do Registro: {c.id}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <div className="p-4 bg-white dark:bg-dark-800 border-t border-slate-200 dark:border-slate-700 flex flex-col md:flex-row justify-end gap-3 shrink-0">
                    <button
                        onClick={handleToggleArchive}
                        className={`px-4 py-2 font-medium rounded-lg w-full md:w-auto transition-colors flex items-center justify-center gap-2
                            ${isArchived
                                ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400 hover:bg-blue-100'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600'}
                        `}
                    >
                        {isArchived ? <CheckCircle2 size={18} /> : <Briefcase size={18} />}
                        {isArchived ? 'Desarquivar Processo' : 'Arquivar Processo'}
                    </button>

                    {(currentUser?.isAdmin || c.createdBy === currentUser?.id) && (
                        <button
                            onClick={onDelete}
                            className="flex-1 md:flex-none border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-900/20 px-6 py-2.5 rounded-xl font-bold transition-colors flex items-center justify-center gap-2"
                        >
                            <Trash2 size={18} /> Excluir
                        </button>
                    )}

                    <button
                        onClick={() => setShowDeadlineModal(true)}
                        className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white font-medium rounded-lg shadow-lg shadow-primary-500/20 w-full md:w-auto flex items-center justify-center gap-2"
                    >
                        <Clock size={18} /> Novo Prazo
                    </button>
                </div>
            </div>

            {showDeadlineModal && (
                <CalculatorModal
                    onClose={() => setShowDeadlineModal(false)}
                    cases={cases}
                    onSave={handleSaveDeadline}
                    holidays={holidays}
                    initialData={{ caseId: c.id } as any} // Trick to pre-fill case selection
                    teamMembers={teamMembers}
                />
            )}
        </div>
    );
};
