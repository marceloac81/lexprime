import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock } from 'lucide-react';
import { Case, CaseOccurrence, Client, Deadline, Holiday, TeamMember } from '../types';
import {
    Briefcase,
    Check,
    Clock,
    Copy,
    DollarSign,
    Edit,
    ExternalLink,
    FileText,
    MapPin,
    MessageCircle,
    Plus,
    Scale,
    User as UserIcon,
    X,
} from './Icons';
import { Status, StatusDropdown } from './StatusDropdown';
import { calculateDeadline, formatDate } from '../utils/dateUtils';
import { getTribunalPortal } from '../utils/cnjUtils';
import { getInitials, parseTextWithUrls } from '../utils/textUtils';
import { getAvatarColorStyles } from '../utils/styleUtils';

interface DeadlineQuickDrawerProps {
    deadline: Deadline | null;
    relatedCase?: Case;
    relatedClient?: Client;
    teamMembers: TeamMember[];
    holidays: Holiday[];
    todayStr: string;
    theme: string;
    onClose: () => void;
    onEditDeadline: (d: Deadline) => void;
    onUpdateStatus: (id: string, status: Status) => void;
    onQuickReschedule: (
        d: Deadline,
        newDueDate: string,
        startBase: string,
        daysCount: number,
        mode: 'calendar' | 'business'
    ) => void;
    onOpenCase: (caseId: string) => void;
    onOpenClient: (clientId: string) => void;
    onAddOccurrence?: (caseObj: Case, description: string) => void;
}

const formatCurrencyBRL = (value?: number) => {
    if (value === undefined || value === null || Number.isNaN(value)) return null;
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
};

export const DeadlineQuickDrawer: React.FC<DeadlineQuickDrawerProps> = ({
    deadline,
    relatedCase,
    relatedClient,
    teamMembers,
    holidays,
    todayStr,
    theme,
    onClose,
    onEditDeadline,
    onUpdateStatus,
    onQuickReschedule,
    onOpenCase,
    onOpenClient,
    onAddOccurrence,
}) => {
    const [copiedCnj, setCopiedCnj] = useState(false);
    const [copiedPortalHint, setCopiedPortalHint] = useState(false);
    const [showRescheduleBox, setShowRescheduleBox] = useState(false);
    const [customDate, setCustomDate] = useState('');
    const [newOccText, setNewOccText] = useState('');

    // Reset local UI states when switching deadline
    useEffect(() => {
        setShowRescheduleBox(false);
        setCopiedCnj(false);
        setCopiedPortalHint(false);
        setNewOccText('');
        if (deadline) {
            setCustomDate(deadline.dueDate < todayStr ? todayStr : deadline.dueDate);
        }
    }, [deadline?.id, todayStr]);

    // Close on Escape
    useEffect(() => {
        if (!deadline) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [deadline, onClose]);

    if (!deadline) return null;

    const isHybrid = theme === 'hybrid';
    const status: Status = (deadline.status || (deadline.isDone ? 'Done' : 'Pending')) as Status;
    const isToday = deadline.dueDate === todayStr;
    const isDelayed = deadline.dueDate < todayStr && status === 'Pending';

    const displayCustomer = relatedCase?.clientName || deadline.customerName || 'Sem Cliente';
    const displayCourt = relatedCase?.court || deadline.court || '-';
    const displayCity = relatedCase
        ? `${relatedCase.city}${relatedCase.uf ? `-${relatedCase.uf}` : ''}`
        : deadline.city && deadline.uf
            ? `${deadline.city}-${deadline.uf}`
            : '-';

    // Phone & WhatsApp
    const clientPhone =
        relatedClient?.phone ||
        relatedClient?.phoneWork ||
        relatedClient?.phoneHome ||
        relatedClient?.phoneWork2 ||
        '';
    const rawDigits = clientPhone.replace(/\D/g, '');
    const waNumber = rawDigits
        ? rawDigits.length <= 11 && !rawDigits.startsWith('55')
            ? `55${rawDigits}`
            : rawDigits
        : '';

    // Tribunal portal
    const tribunalPortal = getTribunalPortal(
        relatedCase?.tribunal,
        relatedCase?.number,
        relatedCase?.uf || deadline.uf
    );

    // Assigned team members
    const assignedIds = deadline.assignedIds || (deadline.assignedTo ? [deadline.assignedTo] : []);
    const assignedMembers = assignedIds
        .map(id => teamMembers.find(m => m.id === id))
        .filter((m): m is TeamMember => Boolean(m));

    // Occurrences sorted newest first
    const sortedOccurrences: CaseOccurrence[] = [...(relatedCase?.occurrences || [])].sort((a, b) =>
        (b.date || '').localeCompare(a.date || '')
    );
    const recentOccurrences = sortedOccurrences.slice(0, 6);

    // Reschedule presets
    const baseDateStr = deadline.dueDate < todayStr ? todayStr : deadline.dueDate;
    const buildOption = (daysCount: number, mode: 'calendar' | 'business', label: string) => {
        const res = calculateDeadline(baseDateStr, daysCount, mode, holidays);
        const targetDate = res.date.toISOString().split('T')[0];
        const [, mm, dd] = targetDate.split('-');
        return { label, daysCount, mode, targetDate, shortDate: `${dd}/${mm}` };
    };
    const followUpOpts = [
        buildOption(7, 'calendar', '+7 dias'),
        buildOption(15, 'calendar', '+15 dias'),
        buildOption(30, 'calendar', '+30 dias'),
    ];
    const cpcOpts = [
        buildOption(1, 'business', '+1d útil'),
        buildOption(5, 'business', '+5d úteis'),
        buildOption(15, 'business', '+15d úteis'),
    ];

    const handleCopyCnj = () => {
        if (!relatedCase?.number) return;
        navigator.clipboard.writeText(relatedCase.number);
        setCopiedCnj(true);
        setTimeout(() => setCopiedCnj(false), 1800);
    };

    const handleOpenTribunal = () => {
        if (!tribunalPortal) return;
        if (relatedCase?.number) {
            navigator.clipboard.writeText(relatedCase.number);
            setCopiedPortalHint(true);
            setTimeout(() => setCopiedPortalHint(false), 2600);
        }
        window.open(tribunalPortal.url, '_blank', 'noopener,noreferrer');
    };

    const handleOpenWhatsApp = () => {
        if (!waNumber) return;
        window.open(`https://wa.me/${waNumber}`, '_blank', 'noopener,noreferrer');
    };

    const handleSubmitOccurrence = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newOccText.trim();
        if (!trimmed || !relatedCase || !onAddOccurrence) return;
        onAddOccurrence(relatedCase, trimmed);
        setNewOccText('');
    };

    const panelBg = isHybrid
        ? 'bg-[#111b21] border-[#2a3942] text-[#e9edef]'
        : 'bg-white border-slate-200 text-slate-800';
    const cardBg = isHybrid
        ? 'bg-[#202c33] border-[#2a3942]'
        : 'bg-slate-50/80 border-slate-200/80';
    const mutedText = isHybrid ? 'text-[#aebac1]' : 'text-slate-500';
    const labelText = isHybrid ? 'text-[#8696a0]' : 'text-slate-400';

    return createPortal(
        <aside
            aria-label="Painel rápido do prazo"
            onClick={e => e.stopPropagation()}
            onDoubleClick={e => e.stopPropagation()}
            className={`no-print fixed top-0 right-0 h-full w-full sm:w-[430px] z-[70] border-l shadow-2xl flex flex-col animate-fade-in ${panelBg}`}
        >
            {/* Header */}
            <div className={`px-5 pt-4 pb-3.5 border-b shrink-0 ${isHybrid ? 'bg-[#202c33] border-[#2a3942]' : 'bg-white border-slate-100'}`}>
                <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`inline-flex items-center gap-1 text-xs font-bold px-2 py-0.5 rounded-md tabular-nums ${
                            isHybrid ? 'bg-[#111b21] text-[#e9edef] border border-[#354751]' : 'bg-slate-100 text-slate-700'
                        }`}>
                            <Clock size={12} />
                            {formatDate(deadline.dueDate)} • {(deadline.startTime || '09:00').substring(0, 5)}
                        </span>
                        {isDelayed && (
                            <span className="bg-rose-600 text-white text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md">
                                Atrasado
                            </span>
                        )}
                        {isToday && !isDelayed && (
                            <span className="bg-amber-400 text-slate-900 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md">
                                Hoje
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        title="Fechar painel (Esc)"
                        className={`p-1.5 rounded-lg transition-colors ${
                            isHybrid ? 'text-[#aebac1] hover:bg-[#354751] hover:text-white' : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                        }`}
                    >
                        <X size={18} />
                    </button>
                </div>

                <h2 className={`text-base font-extrabold leading-snug mb-3 ${
                    status === 'Done' || status === 'Canceled' ? 'line-through opacity-75' : ''
                }`}>
                    {parseTextWithUrls(deadline.title).map((seg, i) =>
                        seg.type === 'url' && seg.href ? (
                            <a
                                key={i}
                                href={seg.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                title={`Abrir portal: ${seg.href}`}
                                className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded-md border text-xs font-semibold align-baseline transition-colors ${
                                    isHybrid
                                        ? 'bg-blue-500/15 border-blue-400/30 text-blue-300 hover:bg-blue-500/25'
                                        : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100'
                                }`}
                            >
                                <ExternalLink size={11} className="shrink-0" />
                                <span>{seg.label}</span>
                            </a>
                        ) : (
                            <React.Fragment key={i}>{seg.value}</React.Fragment>
                        )
                    )}
                </h2>

                {/* Quick Actions Bar */}
                <div className="flex items-center gap-1.5 flex-wrap">
                    <StatusDropdown
                        id={deadline.id}
                        currentStatus={status}
                        onUpdate={onUpdateStatus}
                    />

                    <button
                        type="button"
                        onClick={() => setShowRescheduleBox(prev => !prev)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            showRescheduleBox
                                ? (isHybrid ? 'bg-[#00a884] text-white border-[#00a884]' : 'bg-blue-600 text-white border-blue-600')
                                : (isHybrid ? 'bg-[#111b21] border-[#354751] text-amber-300 hover:bg-[#2a3942]' : 'bg-white border-slate-200 text-blue-600 hover:bg-blue-50')
                        }`}
                        title="Reagendar em 1 clique"
                    >
                        <CalendarClock size={14} />
                        Reagendar
                    </button>

                    <button
                        type="button"
                        onClick={() => onEditDeadline(deadline)}
                        className={`h-8 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                            isHybrid
                                ? 'bg-[#111b21] border-[#354751] text-[#e9edef] hover:bg-[#2a3942]'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                        title="Editar prazo completo"
                    >
                        <Edit size={13} />
                        Editar
                    </button>
                </div>

                {/* Inline 1-click Reschedule Drawer Box */}
                {showRescheduleBox && (
                    <div className={`mt-3 p-3 rounded-xl border ${
                        isHybrid ? 'bg-[#111b21] border-[#354751]' : 'bg-slate-50 border-slate-200'
                    }`}>
                        <div className="flex items-center justify-between mb-1.5">
                            <span className={`text-[10px] font-bold uppercase tracking-wider ${labelText}`}>
                                Base: {formatDate(baseDateStr)}
                            </span>
                            <button
                                type="button"
                                onClick={() => setShowRescheduleBox(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X size={12} />
                            </button>
                        </div>

                        <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${isHybrid ? 'text-[#00a884]' : 'text-blue-600'}`}>
                            Acompanhamento (dia útil)
                        </p>
                        <div className="grid grid-cols-3 gap-1.5 mb-2">
                            {followUpOpts.map(opt => (
                                <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => {
                                        onQuickReschedule(deadline, opt.targetDate, baseDateStr, opt.daysCount, opt.mode);
                                        setShowRescheduleBox(false);
                                    }}
                                    className={`py-1.5 px-1 rounded-lg border text-center transition-colors ${
                                        isHybrid
                                            ? 'bg-[#202c33] border-[#354751] hover:border-[#00a884]'
                                            : 'bg-white border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                                    }`}
                                >
                                    <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                                    <div className={`text-[10px] font-mono mt-0.5 ${isHybrid ? 'text-[#00a884]' : 'text-blue-600'}`}>{opt.shortDate}</div>
                                </button>
                            ))}
                        </div>

                        <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${isHybrid ? 'text-amber-300' : 'text-amber-600'}`}>
                            Contagem CPC (úteis)
                        </p>
                        <div className="grid grid-cols-3 gap-1.5 mb-2">
                            {cpcOpts.map(opt => (
                                <button
                                    key={opt.label}
                                    type="button"
                                    onClick={() => {
                                        onQuickReschedule(deadline, opt.targetDate, baseDateStr, opt.daysCount, opt.mode);
                                        setShowRescheduleBox(false);
                                    }}
                                    className={`py-1.5 px-1 rounded-lg border text-center transition-colors ${
                                        isHybrid
                                            ? 'bg-[#202c33] border-[#354751] hover:border-amber-400'
                                            : 'bg-white border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                                    }`}
                                >
                                    <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                                    <div className={`text-[10px] font-mono mt-0.5 ${isHybrid ? 'text-amber-300' : 'text-amber-700'}`}>{opt.shortDate}</div>
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">
                            <input
                                type="date"
                                value={customDate}
                                onChange={e => setCustomDate(e.target.value)}
                                className={`flex-1 min-w-0 px-2 py-1 rounded-md border text-xs outline-none ${
                                    isHybrid ? 'bg-[#202c33] border-[#354751] text-[#e9edef]' : 'bg-white border-slate-200 text-slate-800'
                                }`}
                            />
                            <button
                                type="button"
                                disabled={!customDate}
                                onClick={() => {
                                    onQuickReschedule(deadline, customDate, customDate, 0, 'business');
                                    setShowRescheduleBox(false);
                                }}
                                className={`px-3 py-1 rounded-md text-xs font-bold text-white disabled:opacity-40 ${
                                    isHybrid ? 'bg-[#00a884] hover:bg-[#008f6f]' : 'bg-blue-600 hover:bg-blue-700'
                                }`}
                            >
                                OK
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 custom-scrollbar">
                {/* External Shortcuts: WhatsApp + Tribunal */}
                <div className="grid grid-cols-2 gap-2.5">
                    <button
                        type="button"
                        onClick={handleOpenWhatsApp}
                        disabled={!waNumber}
                        title={waNumber ? `Abrir WhatsApp (${clientPhone})` : 'Cliente sem telefone cadastrado'}
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                            waNumber
                                ? isHybrid
                                    ? 'bg-[#00a884]/15 border-[#00a884]/40 text-[#00a884] hover:bg-[#00a884]/25'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100 shadow-sm'
                                : isHybrid
                                    ? 'bg-[#202c33]/60 border-[#2a3942] text-[#8696a0] cursor-not-allowed opacity-70'
                                    : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                    >
                        <MessageCircle size={15} />
                        <span className="truncate">{waNumber ? 'WhatsApp Cliente' : 'Sem WhatsApp'}</span>
                    </button>

                    <button
                        type="button"
                        onClick={handleOpenTribunal}
                        disabled={!tribunalPortal}
                        title={
                            tribunalPortal
                                ? relatedCase?.number
                                    ? `Copia o CNJ e abre ${tribunalPortal.label}`
                                    : `Abrir ${tribunalPortal.label}`
                                : 'Tribunal não identificado'
                        }
                        className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-bold transition-all ${
                            tribunalPortal
                                ? isHybrid
                                    ? 'bg-blue-500/15 border-blue-500/40 text-blue-300 hover:bg-blue-500/25'
                                    : 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 shadow-sm'
                                : isHybrid
                                    ? 'bg-[#202c33]/60 border-[#2a3942] text-[#8696a0] cursor-not-allowed opacity-70'
                                    : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                        }`}
                    >
                        <ExternalLink size={14} />
                        <span className="truncate">
                            {copiedPortalHint
                                ? 'CNJ Copiado!'
                                : tribunalPortal
                                    ? tribunalPortal.label
                                    : 'Sem Tribunal'}
                        </span>
                    </button>
                </div>

                {/* Dados Completos do Processo */}
                <section className={`rounded-xl border p-3.5 space-y-3 ${cardBg}`}>
                    <div className="flex items-center justify-between gap-2">
                        <span className={`text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${labelText}`}>
                            <Scale size={13} />
                            {relatedCase ? 'Dados do Processo' : 'Detalhes do Prazo Avulso'}
                        </span>
                        {relatedCase?.status && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                relatedCase.status === 'Ativo'
                                    ? (isHybrid ? 'bg-[#00a884]/20 text-[#00a884]' : 'bg-emerald-100 text-emerald-700')
                                    : (isHybrid ? 'bg-[#354751] text-[#aebac1]' : 'bg-slate-200 text-slate-600')
                            }`}>
                                {relatedCase.status}
                            </span>
                        )}
                    </div>

                    {relatedCase?.number && (
                        <div className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border ${
                            isHybrid ? 'bg-[#111b21] border-[#354751]' : 'bg-white border-slate-200'
                        }`}>
                            <span className="text-xs font-mono font-bold tracking-tight truncate">
                                {relatedCase.number}
                            </span>
                            <button
                                type="button"
                                onClick={handleCopyCnj}
                                className={`shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                    copiedCnj
                                        ? 'text-emerald-600 bg-emerald-500/10'
                                        : isHybrid
                                            ? 'text-[#aebac1] hover:bg-[#2a3942] hover:text-white'
                                            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                                }`}
                            >
                                {copiedCnj ? <Check size={12} strokeWidth={3} /> : <Copy size={12} />}
                                {copiedCnj ? 'Copiado' : 'Copiar'}
                            </button>
                        </div>
                    )}

                    {/* Cliente & Parte Contrária */}
                    <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>
                                    Cliente {relatedCase?.clientPosition ? `(${relatedCase.clientPosition})` : ''}
                                </span>
                                {relatedClient ? (
                                    <button
                                        type="button"
                                        onClick={() => onOpenClient(relatedClient.id)}
                                        className={`text-sm font-bold text-left hover:underline leading-snug ${
                                            isHybrid ? 'text-[#00a884]' : 'text-blue-700'
                                        }`}
                                    >
                                        {displayCustomer}
                                    </button>
                                ) : (
                                    <p className="text-sm font-bold leading-snug">{displayCustomer}</p>
                                )}
                                {clientPhone && (
                                    <p className={`text-[11px] font-mono ${mutedText}`}>{clientPhone}</p>
                                )}
                            </div>
                        </div>

                        {relatedCase?.opposingParty && (
                            <div>
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>
                                    Parte Contrária
                                </span>
                                <p className="text-xs font-semibold">{relatedCase.opposingParty}</p>
                            </div>
                        )}
                    </div>

                    {/* Grid de Metadados */}
                    <div className={`grid grid-cols-2 gap-x-3 gap-y-2.5 pt-2.5 border-t text-xs ${
                        isHybrid ? 'border-[#2a3942]' : 'border-slate-200/80'
                    }`}>
                        <div>
                            <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Local / Vara</span>
                            <span className="font-semibold leading-tight block mt-0.5">{displayCourt}</span>
                        </div>
                        <div>
                            <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Município - UF</span>
                            <span className="font-semibold leading-tight inline-flex items-center gap-1 mt-0.5">
                                <MapPin size={11} className="opacity-60 shrink-0" />
                                {displayCity}
                            </span>
                        </div>

                        {(relatedCase?.tribunal || relatedCase?.area) && (
                            <div>
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Tribunal / Área</span>
                                <span className="font-semibold block mt-0.5">
                                    {[relatedCase.tribunal, relatedCase.area].filter(Boolean).join(' • ')}
                                </span>
                            </div>
                        )}

                        {relatedCase?.folderNumber && (
                            <div>
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Pasta Física</span>
                                <span className="font-semibold font-mono block mt-0.5">{relatedCase.folderNumber}</span>
                            </div>
                        )}

                        {formatCurrencyBRL(relatedCase?.value) && (
                            <div>
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Valor da Causa</span>
                                <span className="font-semibold inline-flex items-center gap-1 mt-0.5">
                                    <DollarSign size={11} className="opacity-60" />
                                    {formatCurrencyBRL(relatedCase?.value)}
                                </span>
                            </div>
                        )}

                        {relatedCase?.subject && (
                            <div className="col-span-2">
                                <span className={`block text-[10px] font-bold uppercase tracking-wider ${labelText}`}>Assunto</span>
                                <span className="font-medium block mt-0.5 leading-snug">{relatedCase.subject}</span>
                            </div>
                        )}
                    </div>

                    {/* Responsáveis */}
                    <div className={`pt-2.5 border-t ${isHybrid ? 'border-[#2a3942]' : 'border-slate-200/80'}`}>
                        <span className={`block text-[10px] font-bold uppercase tracking-wider mb-1.5 ${labelText}`}>
                            Responsáveis pelo Prazo
                        </span>
                        {assignedMembers.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {assignedMembers.map(member => (
                                    <span
                                        key={member.id}
                                        className={`inline-flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-full border text-xs font-semibold ${
                                            isHybrid ? 'bg-[#111b21] border-[#354751]' : 'bg-white border-slate-200'
                                        }`}
                                    >
                                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold overflow-hidden ${getAvatarColorStyles(member.avatarColor || 'blue')}`}>
                                            {member.photo ? (
                                                <img src={member.photo} alt={member.name} className="w-full h-full object-cover" />
                                            ) : (
                                                getInitials(member.name, member.initials)
                                            )}
                                        </span>
                                        {member.name}
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <span className={`text-xs italic inline-flex items-center gap-1 ${mutedText}`}>
                                <UserIcon size={12} /> Sem responsável atribuído
                            </span>
                        )}
                    </div>

                    {/* Observações do Prazo */}
                    {deadline.notes && (
                        <div className={`pt-2.5 border-t ${isHybrid ? 'border-[#2a3942]' : 'border-slate-200/80'}`}>
                            <span className={`block text-[10px] font-bold uppercase tracking-wider mb-1 ${labelText}`}>
                                Observações do Prazo
                            </span>
                            <p className={`text-xs whitespace-pre-wrap leading-relaxed ${isHybrid ? 'text-[#d1d7db]' : 'text-slate-700'}`}>
                                {deadline.notes}
                            </p>
                        </div>
                    )}
                </section>

                {/* Últimas Ocorrências do Processo */}
                {relatedCase && (
                    <section className={`rounded-xl border p-3.5 space-y-3 ${cardBg}`}>
                        <div className="flex items-center justify-between gap-2">
                            <span className={`text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${labelText}`}>
                                <FileText size={13} />
                                Últimas Ocorrências ({sortedOccurrences.length})
                            </span>
                            {sortedOccurrences.length > 6 && (
                                <button
                                    type="button"
                                    onClick={() => onOpenCase(relatedCase.id)}
                                    className={`text-[11px] font-bold hover:underline ${isHybrid ? 'text-[#00a884]' : 'text-blue-600'}`}
                                >
                                    Ver todas
                                </button>
                            )}
                        </div>

                        {/* Quick-add occurrence */}
                        {onAddOccurrence && (
                            <form onSubmit={handleSubmitOccurrence} className="flex items-center gap-1.5">
                                <input
                                    type="text"
                                    value={newOccText}
                                    onChange={e => setNewOccText(e.target.value)}
                                    placeholder="Registrar ocorrência rápida..."
                                    className={`flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border text-xs outline-none transition-colors ${
                                        isHybrid
                                            ? 'bg-[#111b21] border-[#354751] text-[#e9edef] placeholder-[#8696a0] focus:border-[#00a884]'
                                            : 'bg-white border-slate-200 text-slate-800 placeholder-slate-400 focus:border-blue-400'
                                    }`}
                                />
                                <button
                                    type="submit"
                                    disabled={!newOccText.trim()}
                                    title="Adicionar ocorrência"
                                    className={`h-8 px-2.5 rounded-lg text-xs font-bold text-white inline-flex items-center gap-1 transition-colors disabled:opacity-40 ${
                                        isHybrid ? 'bg-[#00a884] hover:bg-[#008f6f]' : 'bg-blue-600 hover:bg-blue-700'
                                    }`}
                                >
                                    <Plus size={13} />
                                </button>
                            </form>
                        )}

                        {recentOccurrences.length > 0 ? (
                            <div className="space-y-2">
                                {recentOccurrences.map(occ => (
                                    <div
                                        key={occ.id}
                                        className={`p-2.5 rounded-lg border text-xs ${
                                            isHybrid ? 'bg-[#111b21] border-[#2a3942]' : 'bg-white border-slate-200/80'
                                        }`}
                                    >
                                        <span className={`block text-[10px] font-mono font-bold mb-0.5 ${
                                            isHybrid ? 'text-[#00a884]' : 'text-blue-600'
                                        }`}>
                                            {formatDate(occ.date)}
                                        </span>
                                        <p className="leading-snug whitespace-pre-wrap">{occ.description}</p>
                                    </div>
                                ))}
                            </div>
                        ) : relatedCase.history && relatedCase.history.length > 0 ? (
                            <div className="space-y-2">
                                <p className={`text-[11px] italic ${mutedText}`}>
                                    Sem ocorrências manuais. Últimas movimentações:
                                </p>
                                {relatedCase.history.slice(0, 4).map(h => (
                                    <div
                                        key={h.id}
                                        className={`p-2.5 rounded-lg border text-xs ${
                                            isHybrid ? 'bg-[#111b21] border-[#2a3942]' : 'bg-white border-slate-200/80'
                                        }`}
                                    >
                                        <span className={`block text-[10px] font-mono font-bold mb-0.5 ${labelText}`}>
                                            {formatDate(h.date)} • {h.user}
                                        </span>
                                        <p className="leading-snug">{h.description}</p>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className={`text-xs italic py-2 text-center ${mutedText}`}>
                                Nenhuma ocorrência registrada neste processo ainda.
                            </p>
                        )}
                    </section>
                )}
            </div>

            {/* Footer */}
            <div className={`px-5 py-3 border-t shrink-0 flex items-center gap-2 ${
                isHybrid ? 'bg-[#202c33] border-[#2a3942]' : 'bg-slate-50 border-slate-200'
            }`}>
                {relatedCase && (
                    <button
                        type="button"
                        onClick={() => onOpenCase(relatedCase.id)}
                        className={`flex-1 h-9 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                            isHybrid
                                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                    >
                        <Briefcase size={14} />
                        Abrir Processo Completo
                    </button>
                )}
                <button
                    type="button"
                    onClick={() => onEditDeadline(deadline)}
                    className={`${relatedCase ? '' : 'flex-1'} h-9 px-3.5 rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        isHybrid
                            ? 'bg-[#111b21] border-[#354751] text-[#e9edef] hover:bg-[#2a3942]'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                >
                    <Edit size={13} />
                    Editar Prazo
                </button>
            </div>
        </aside>,
        document.body
    );
};
