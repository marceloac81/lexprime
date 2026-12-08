
import React, { useState, useEffect } from 'react';
import { useStore } from '../context/Store';
import { ChevronLeft, ChevronRight, Plus, Clock, Search, CheckCircle2, AlertCircle, X, Edit, ChevronDown, User, MapPin, RefreshCw, Copy, Globe, Smartphone, Check, Trash2, RotateCcw, CalendarIcon } from '../components/Icons';
import { supabase } from '../utils/supabaseClient';
import { calculateDeadline, formatDate, isHoliday, isRecessoForense } from '../utils/dateUtils';
import { getInitials } from '../utils/textUtils';
import { getAvatarColorStyles } from '../utils/styleUtils';
import { Deadline, Case, Holiday } from '../types';

import { CalculatorModal } from '../components/CalculatorModal';

export const Calendario: React.FC = () => {
    const { theme, appointments, deadlines, cases, addDeadline, updateDeadline, deleteDeadline, holidays, teamMembers, isLoading, setIsLoading, clients, addClient, updateClient, deleteClient, clearClients, addNotification, pendingAction, setPendingAction, currentUser } = useStore();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDateStr, setSelectedDateStr] = useState(new Date().toLocaleDateString('en-CA'));

    // State for modals & picker
    const [showNewModal, setShowNewModal] = useState(false);
    const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
    const [showMonthPicker, setShowMonthPicker] = useState(false);
    const [showSyncModal, setShowSyncModal] = useState(false);
    const [copied, setCopied] = useState(false);
    const [copiedDeadlineId, setCopiedDeadlineId] = useState<string | null>(null);
    const [scope, setScope] = useState<'all' | 'mine'>('all');
    const [activeSyncTab, setActiveSyncTab] = useState<'outlook' | 'google' | 'iphone'>('outlook');
    const [syncToken, setSyncToken] = useState<string>('');
    const [isResettingToken, setIsResettingToken] = useState(false);

    const getDaysInMonth = (date: Date) => {
        const year = date.getFullYear();
        const month = date.getMonth();
        return new Date(year, month + 1, 0).getDate();
    };

    const getFirstDayOfMonth = (date: Date) => {
        return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
    };

    const prevMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    };

    const nextMonth = () => {
        setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    };

    const goToToday = () => {
        const today = new Date();
        setCurrentDate(today);
        setSelectedDateStr(today.toLocaleDateString('en-CA'));
    };

    // Picker Logic
    const changeYear = (offset: number) => {
        setCurrentDate(new Date(currentDate.getFullYear() + offset, currentDate.getMonth(), 1));
    };

    const selectMonth = (monthIndex: number) => {
        setCurrentDate(new Date(currentDate.getFullYear(), monthIndex, 1));
        setShowMonthPicker(false);
    };

    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);

    // Format Month Name
    const monthName = currentDate.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    const monthsList = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];

    // Local today & tomorrow strings
    const nowLocal = new Date();
    const todayStr = nowLocal.toLocaleDateString('en-CA');
    const tomorrowLocal = new Date(nowLocal.getFullYear(), nowLocal.getMonth(), nowLocal.getDate() + 1);
    const tomorrowStr = tomorrowLocal.toLocaleDateString('en-CA');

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

    const isAssignedToMe = (d: Deadline) => {
        if (d.assignedIds && d.assignedIds.length > 0) {
            return d.assignedIds.some(id => myTeamIds.has(id));
        }
        return Boolean(d.assignedTo && myTeamIds.has(d.assignedTo));
    };

    // Get selected day items
    const selectedDeadlines = deadlines.filter(d => d.dueDate === selectedDateStr);
    const displayedDeadlines = (scope === 'mine' ? selectedDeadlines.filter(isAssignedToMe) : selectedDeadlines)
        .slice()
        .sort((a, b) => (a.startTime || '09:00').localeCompare(b.startTime || '09:00'));
    const selectedAppointments = appointments.filter(a => a.date.startsWith(selectedDateStr));
    const selectedDateObj = new Date(selectedDateStr + 'T12:00:00'); // Safe parse
    const selectedDayHoliday = isHoliday(new Date(`${selectedDateStr}T00:00:00Z`), holidays);
    const isSelectedDayRecesso = selectedDayHoliday === 'Recesso Forense (Art. 220 CPC)' || isRecessoForense(new Date(`${selectedDateStr}T00:00:00Z`));
    const formattedSelectedDate = (() => {
        const raw = selectedDateObj.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
        return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : raw;
    })();

    const handleCopyProcess = (e: React.MouseEvent, processNum: string, deadlineId: string) => {
        e.stopPropagation();
        navigator.clipboard?.writeText(processNum);
        setCopiedDeadlineId(deadlineId);
        setTimeout(() => setCopiedDeadlineId(prev => (prev === deadlineId ? null : prev)), 1500);
    };

    const handleEditDeadline = (d: Deadline) => {
        setEditingDeadline(d);
    };

    const handleSaveDeadline = (d: Deadline) => {
        setIsLoading(true);
        setTimeout(() => {
            if (editingDeadline) {
                updateDeadline(d);
            } else {
                addDeadline(d);
            }
            setIsLoading(false);
            setEditingDeadline(null);
            setShowNewModal(false);
        }, 600);
    };

    const days = [];
    for (let i = 0; i < firstDay; i++) {
        days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
        days.push(i);
    }

    // Fetch Sync Token
    useEffect(() => {
        const fetchToken = async () => {
            const { data, error } = await supabase
                .from('office_settings')
                .select('value')
                .eq('key', 'calendar_token')
                .single();
            if (data) setSyncToken(data.value);
        };
        fetchToken();
    }, []);

    const handleCopyToken = () => {
        const url = `${(import.meta as any).env.VITE_SUPABASE_URL}/functions/v1/calendar-feed?token=${syncToken}`;
        navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleResetToken = async () => {
        if (!confirm('Ao redefinir o link, todos os calendários já sincronizados pararão de funcionar. Deseja continuar?')) return;

        setIsResettingToken(true);
        const newToken = Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);

        try {
            const { error } = await supabase
                .from('office_settings')
                .update({ value: newToken })
                .eq('key', 'calendar_token');

            if (error) throw error;
            setSyncToken(newToken);
        } catch (err) {
            alert('Erro ao redefinir link. Tente novamente.');
        } finally {
            setIsResettingToken(false);
        }
    };

    // Close picker when clicking outside (simple implementation)
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (showMonthPicker && !(e.target as Element).closest('.date-picker-container')) {
                setShowMonthPicker(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [showMonthPicker]);

    return (
        <div className={`animate-fade-in pb-20 relative min-h-full ${theme === 'hybrid' ? 'bg-[#222e35]' : ''}`}>
            {/* Header - Sticky on Desktop, Scrollable on Mobile */}
            <div className={`md:sticky md:top-0 z-40 md:z-50 px-4 md:px-8 pt-4 md:pt-6 pb-4 border-b transition-colors shadow-sm no-print ${theme === 'hybrid'
                ? 'bg-[#202c33] border-emerald-500/20'
                : 'bg-slate-50 dark:bg-dark-950 border-slate-200 dark:border-slate-800'
                }`}>
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                            <h1 className={`text-2xl md:text-3xl font-bold tracking-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Calendário</h1>
                            <CalendarIcon size={24} className={theme === 'hybrid' ? 'text-[#00a884]' : 'text-primary-500'} />
                        </div>
                        <p className={`text-sm mt-1 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500 dark:text-slate-400'}`}>Gerencie seus compromissos e prazos.</p>
                    </div>
                    <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end">
                        <div className={`flex rounded-lg border shadow-sm relative date-picker-container z-20 ${theme === 'hybrid' ? 'bg-[#202c33] border-[#202c33]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                            <button onClick={goToToday} className={`px-3 py-2 text-xs font-bold border-r transition-colors uppercase tracking-wider ${theme === 'hybrid' ? 'border-[#111b21] text-[#aebac1] hover:bg-[#2a3942]' : 'text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                                HOJE
                            </button>
                            <button onClick={prevMonth} className={`p-2 rounded-l-none transition-colors ${theme === 'hybrid' ? 'text-[#e9edef] hover:bg-[#2a3942]' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}`}><ChevronLeft size={20} /></button>

                            <button
                                onClick={() => setShowMonthPicker(!showMonthPicker)}
                                className={`px-4 py-2 font-bold text-sm border-l border-r capitalize min-w-[160px] text-center flex items-center justify-center gap-2 transition-colors ${theme === 'hybrid' ? 'border-[#111b21] text-[#e9edef] hover:bg-[#2a3942]' : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'}`}
                            >
                                {monthName} <ChevronDown size={14} className="opacity-50" />
                            </button>

                            <button onClick={nextMonth} className={`p-2 rounded-r-lg transition-colors ${theme === 'hybrid' ? 'text-[#e9edef] hover:bg-[#2a3942]' : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'}`}><ChevronRight size={20} /></button>

                            {/* DATE PICKER DROPDOWN */}
                            {showMonthPicker && (
                                <div className="absolute top-full mt-2 left-1/2 -translate-x-1/2 w-64 bg-white dark:bg-dark-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-3 z-50 animate-fade-in">
                                    {/* Year Control */}
                                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-700">
                                        <button onClick={() => changeYear(-1)} className="p-1 hover:bg-slate-100 dark:hover:bg-dark-700 rounded-lg"><ChevronLeft size={16} /></button>
                                        <span className="font-bold text-slate-900 dark:text-white">{currentDate.getFullYear()}</span>
                                        <button onClick={() => changeYear(1)} className="p-1 hover:bg-slate-100 dark:hover:bg-dark-700 rounded-lg"><ChevronRight size={16} /></button>
                                    </div>
                                    {/* Month Grid */}
                                    <div className="grid grid-cols-3 gap-2">
                                        {monthsList.map((m, idx) => (
                                            <button
                                                key={m}
                                                onClick={() => selectMonth(idx)}
                                                className={`py-2 text-xs font-medium rounded-lg transition-colors ${currentDate.getMonth() === idx
                                                    ? 'bg-primary-600 text-white'
                                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-700'
                                                    }`}
                                            >
                                                {m.substring(0, 3)}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => setShowSyncModal(true)}
                            className={`group p-2 rounded-lg transition-all flex items-center gap-2.5 text-left ${theme === 'hybrid' ? 'text-[#aebac1] hover:text-[#00a884] hover:bg-[#202c33]' : 'text-slate-500 hover:text-primary-600 dark:text-slate-400 dark:hover:text-primary-400 hover:bg-slate-100 dark:hover:bg-dark-700'}`}
                            title="Sincronizar com Outlook, Google e iPhone"
                        >
                            <RefreshCw size={22} className="group-hover:rotate-180 transition-transform duration-500" />
                            <div className="hidden lg:flex flex-col leading-tight">
                                <span className="text-sm font-bold">Sincronizar Calendário</span>
                                <span className="text-[10px] text-slate-400 font-medium">Outlook • Google • iPhone</span>
                            </div>
                        </button>

                        <button
                            onClick={() => setShowNewModal(true)}
                            className={`px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg font-medium active:scale-95 transition-transform ${theme === 'hybrid' ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20' : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-500/20'}`}
                        >
                            <Plus size={18} /> <span className="hidden md:inline">Novo Prazo</span><span className="md:hidden">Novo</span>
                        </button>
                    </div>
                </div>
            </div>

            <div className="p-4 md:px-8 pt-2">
                <div className="flex flex-col lg:flex-row gap-6 flex-1 min-h-0 pb-2">
                    {/* CALENDAR GRID */}
                    <div className={`flex-[3] rounded-2xl shadow-sm border overflow-hidden flex flex-col lg:min-h-[600px] relative ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                        <div className={`grid grid-cols-7 border-b shrink-0 ${theme === 'hybrid' ? 'border-[#354751]' : 'border-slate-100 dark:border-slate-700'}`}>
                            {['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map(d => (
                                <div key={d} className={`py-3 text-center text-[10px] font-bold uppercase tracking-widest ${theme === 'hybrid' ? 'text-[#aebac1] bg-[#202c33]/50' : 'text-slate-400 bg-slate-50/50 dark:bg-dark-900/50'}`}>{d}</div>
                            ))}
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar" style={{ direction: 'rtl' }}>
                            <div className="grid grid-cols-7 auto-rows-fr" style={{ direction: 'ltr' }}>
                                {days.map((day, idx) => {
                                    if (day === null) return <div key={idx} className={`border-b border-r ${theme === 'hybrid' ? 'bg-[#202c33]/30 border-[#354751]' : 'bg-slate-50/30 dark:bg-dark-900/30 border-slate-100 dark:border-slate-800'}`} />;

                                    const dateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                                    const cellDateUtc = new Date(Date.UTC(currentDate.getFullYear(), currentDate.getMonth(), day));
                                    const dayHolidayName = isHoliday(cellDateUtc, holidays);
                                    const isCellRecesso = isRecessoForense(cellDateUtc);
                                    const isSpecificHoliday = Boolean(dayHolidayName && dayHolidayName !== 'Recesso Forense (Art. 220 CPC)');
                                    const dayDeadlines = deadlines
                                        .filter(d => d.dueDate === dateStr)
                                        .sort((a, b) => (a.startTime || '09:00').localeCompare(b.startTime || '09:00'));
                                    const dayAppointments = appointments
                                        .filter(a => a.date.startsWith(dateStr))
                                        .sort((a, b) => a.date.substring(11, 16).localeCompare(b.date.substring(11, 16)));
                                    const isToday = todayStr === dateStr;
                                    const isSelected = selectedDateStr === dateStr;

                                    const cellSpecialBg = !isSelected && !isToday
                                        ? (isSpecificHoliday
                                            ? (theme === 'hybrid' ? 'bg-teal-500/[0.08]' : 'bg-teal-50/55')
                                            : isCellRecesso
                                                ? (theme === 'hybrid' ? 'bg-violet-500/[0.07]' : 'bg-violet-50/50')
                                                : '')
                                        : '';

                                    return (
                                        <div
                                            key={idx}
                                            onClick={() => setSelectedDateStr(dateStr)}
                                            className={`border-b border-r p-1 md:p-2 min-h-[150px] md:min-h-[180px] relative group cursor-pointer transition-colors
                                ${theme === 'hybrid' 
                                    ? `border-[#354751] ${isSelected ? 'bg-[#00a884]/10 ring-2 ring-inset ring-[#00a884]/50' : `hover:bg-[#202c33]/50 ${cellSpecialBg}`} ${isToday && !isSelected ? 'bg-[#00a884]/5' : ''}`
                                    : `${isSelected ? 'bg-primary-50 dark:bg-primary-900/10 ring-2 ring-inset ring-primary-500/50' : `hover:bg-slate-50 dark:hover:bg-dark-900/50 ${cellSpecialBg}`} ${isToday && !isSelected ? 'bg-blue-50/30 dark:bg-blue-900/10' : ''} border-slate-100 dark:border-slate-800`
                                }
                            `}
                                        >
                                            <div className="flex items-center justify-between gap-1 mb-1.5">
                                                <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full shrink-0 
                                    ${isToday 
                                        ? (theme === 'hybrid' ? 'bg-[#00a884] text-white shadow-md' : 'bg-primary-600 text-white shadow-md') 
                                        : (theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-700 dark:text-slate-300')
                                    }
                                    ${isSelected && !isToday ? (theme === 'hybrid' ? 'bg-[#354751] text-white' : 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white') : ''}
                                `}>
                                                    {day}
                                                </span>

                                                {dayHolidayName && (
                                                    isSpecificHoliday ? (
                                                        <span
                                                            title={dayHolidayName}
                                                            className={`hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[100px] ${
                                                                theme === 'hybrid'
                                                                    ? 'bg-teal-500/20 text-teal-300'
                                                                    : 'bg-teal-100 text-teal-800'
                                                            }`}
                                                        >
                                                            {dayHolidayName}
                                                        </span>
                                                    ) : isCellRecesso ? (
                                                        <span
                                                            title="Recesso Forense (Art. 220 CPC) — Curso do prazo suspenso"
                                                            className={`hidden sm:inline-block text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[100px] ${
                                                                theme === 'hybrid'
                                                                    ? 'bg-violet-500/20 text-violet-300'
                                                                    : 'bg-violet-100 text-violet-700'
                                                            }`}
                                                        >
                                                            Recesso
                                                        </span>
                                                    ) : null
                                                )}
                                            </div>

                                            <div className="space-y-1">
                                                {dayDeadlines.map(d => {
                                                    const dCase = cases.find(c => c.id === d.caseId);
                                                    const procNum = dCase?.number || 'Avulso';
                                                    const clientName = dCase?.clientName || d.customerName || 'Avulso';
                                                    const isDone = d.status === 'Done' || d.isDone;
                                                    const isCanceled = d.status === 'Canceled';
                                                    const isUrgentOrOverdue = !isDone && !isCanceled && (d.priority === 'High' || dateStr < todayStr);
                                                    const statusLabel = isDone ? 'Concluído' : isCanceled ? 'Cancelado' : 'Pendente';

                                                    const pillClass = isDone
                                                        ? (theme === 'hybrid'
                                                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500 line-through opacity-80'
                                                            : 'bg-emerald-50 text-emerald-700 border-emerald-500 line-through opacity-80')
                                                        : isCanceled
                                                            ? (theme === 'hybrid'
                                                                ? 'bg-[#354751]/70 text-[#8696a0] border-[#8696a0] line-through opacity-60'
                                                                : 'bg-slate-100 text-slate-500 border-slate-400 line-through opacity-60')
                                                            : isUrgentOrOverdue
                                                                ? (theme === 'hybrid'
                                                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500'
                                                                    : 'bg-rose-100 text-rose-700 border-rose-500')
                                                                : dateStr === todayStr
                                                                    ? (theme === 'hybrid'
                                                                        ? 'bg-amber-500/20 text-amber-300 border-amber-500'
                                                                        : 'bg-amber-100 text-amber-800 border-amber-500')
                                                                    : (theme === 'hybrid'
                                                                        ? 'bg-blue-500/20 text-blue-300 border-blue-400'
                                                                        : 'bg-blue-50 text-blue-700 border-blue-500');

                                                    return (
                                                        <div
                                                            key={d.id}
                                                            className={`text-[10px] px-1 md:px-1.5 py-0.5 rounded truncate border-l-2 font-medium ${pillClass}`}
                                                            title={`${(d.startTime || '09:00').slice(0, 5)} - ${d.title} (${statusLabel})\nCliente: ${clientName}\nProcesso: ${procNum}`}
                                                        >
                                                            <span className="hidden md:inline">
                                                                {isDone ? '✓ ' : ''}{(d.startTime || '09:00').slice(0, 5)} - {d.title}
                                                            </span>
                                                            <span className="md:hidden">
                                                                {isDone ? '✓ ' : ''}{(d.startTime || '09:00').slice(0, 5)}
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                                {dayAppointments.map(a => (
                                                    <div key={a.id} className="text-[10px] px-1 md:px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 truncate border-l-2 border-purple-500 font-medium" title={`${(a.date.substring(11, 16) || '09:00')} - ${a.title}`}>
                                                        {(a.date.substring(11, 16) || '09:00')} <span className="hidden md:inline">{a.title}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        {/* Compact Calendar Legend */}
                        <div className={`px-4 py-2 border-t flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-semibold shrink-0 ${
                            theme === 'hybrid'
                                ? 'bg-[#202c33]/70 border-[#354751] text-[#aebac1]'
                                : 'bg-slate-50/80 border-slate-100 text-slate-500'
                        }`}>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-rose-500" /> Urgente / Atrasado</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-amber-500" /> Hoje</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-blue-500" /> Pendente</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-emerald-500" /> Concluído</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-slate-400" /> Cancelado</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-teal-500" /> Feriado</span>
                            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-sm bg-violet-500" /> Recesso Art. 220</span>
                        </div>
                    </div>

                    {/* EVENTS PANEL */}
                    <div className={`flex-1 min-w-[320px] lg:max-w-md flex flex-col rounded-2xl border shadow-sm overflow-hidden ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                        <div className={`p-4 md:p-5 border-b flex items-start justify-between gap-3 ${theme === 'hybrid' ? 'border-[#354751] bg-[#202c33]/50' : 'border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-dark-900/50'}`}>
                            <div className="min-w-0">
                                <h2 className={`text-base md:text-lg font-bold leading-snug ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                                    {formattedSelectedDate}
                                </h2>
                                <p className={`text-xs mt-0.5 tabular-nums ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                    {displayedDeadlines.length} {displayedDeadlines.length === 1 ? 'prazo' : 'prazos'}
                                    {selectedAppointments.length > 0 ? ` • ${selectedAppointments.length} ${selectedAppointments.length === 1 ? 'evento' : 'eventos'}` : ''}
                                </p>
                            </div>
                            <div className={`inline-flex p-0.5 rounded-lg text-[11px] font-semibold shrink-0 ${theme === 'hybrid' ? 'bg-[#111b21]' : 'bg-slate-100'}`}>
                                <button
                                    type="button"
                                    onClick={() => setScope('all')}
                                    className={`px-2 py-0.5 rounded-md transition-colors ${
                                        scope === 'all'
                                            ? (theme === 'hybrid' ? 'bg-[#00a884] text-[#111b21]' : 'bg-white text-slate-900 shadow-sm')
                                            : (theme === 'hybrid' ? 'text-[#aebac1] hover:text-white' : 'text-slate-500 hover:text-slate-800')
                                    }`}
                                >
                                    Todos
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setScope('mine')}
                                    className={`px-2 py-0.5 rounded-md transition-colors ${
                                        scope === 'mine'
                                            ? (theme === 'hybrid' ? 'bg-[#00a884] text-[#111b21]' : 'bg-white text-slate-900 shadow-sm')
                                            : (theme === 'hybrid' ? 'text-[#aebac1] hover:text-white' : 'text-slate-500 hover:text-slate-800')
                                    }`}
                                >
                                    Meus
                                </button>
                            </div>
                        </div>

                        {selectedDayHoliday && (
                            <div className={`px-4 py-2 border-b text-xs font-semibold flex items-center gap-2 ${
                                isSelectedDayRecesso
                                    ? (theme === 'hybrid' ? 'bg-violet-500/15 border-violet-500/30 text-violet-200' : 'bg-violet-50 border-violet-100 text-violet-800')
                                    : (theme === 'hybrid' ? 'bg-teal-500/15 border-teal-500/30 text-teal-200' : 'bg-teal-50 border-teal-100 text-teal-800')
                            }`}>
                                <CalendarIcon size={14} className="shrink-0" />
                                <span className="truncate">
                                    {isSelectedDayRecesso && selectedDayHoliday === 'Recesso Forense (Art. 220 CPC)'
                                        ? 'Recesso Forense (Art. 220 CPC) — Prazo processual suspenso'
                                        : selectedDayHoliday}
                                </span>
                            </div>
                        )}

                        <div className="flex-1 overflow-y-auto p-4 space-y-1.5 custom-scrollbar">
                            {displayedDeadlines.length === 0 && selectedAppointments.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-full text-slate-400 py-12">
                                    <div className={`w-14 h-14 rounded-full flex items-center justify-center mb-3 ${theme === 'hybrid' ? 'bg-[#354751] text-[#aebac1]' : 'bg-slate-50 dark:bg-dark-900 text-slate-300'}`}>
                                        <Clock size={28} />
                                    </div>
                                    <p className={`text-sm font-medium ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                        {scope === 'mine' ? 'Nenhum prazo atribuído a você neste dia.' : 'Nenhum prazo para este dia.'}
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {displayedDeadlines.map(deadline => {
                                        const associatedCase = cases.find(c => c.id === deadline.caseId);
                                        const clientName = associatedCase ? associatedCase.clientName : (deadline.customerName || 'Avulso');
                                        const processNumber = associatedCase ? associatedCase.number : '';
                                        const timeStr = (deadline.startTime || '09:00').slice(0, 5);
                                        const isDone = deadline.status === 'Done' || deadline.isDone;
                                        const isCanceled = deadline.status === 'Canceled';
                                        const isUrgent = deadline.priority === 'High' || (!isDone && !isCanceled && selectedDateStr < todayStr);
                                        const isTodayGroup = selectedDateStr === todayStr && !isDone && !isCanceled;

                                        const barClass = isDone
                                            ? 'border-l-emerald-500'
                                            : isCanceled
                                                ? 'border-l-slate-400 opacity-60'
                                                : isUrgent
                                                    ? 'border-l-rose-500'
                                                    : selectedDateStr === todayStr
                                                        ? 'border-l-amber-500'
                                                        : selectedDateStr === tomorrowStr
                                                            ? 'border-l-blue-500'
                                                            : (theme === 'hybrid' ? 'border-l-[#00a884]' : 'border-l-emerald-500');

                                        const assignedList = (deadline.assignedIds && deadline.assignedIds.length > 0
                                            ? deadline.assignedIds
                                            : deadline.assignedTo ? [deadline.assignedTo] : []
                                        )
                                            .map(id => teamMembers.find(t => t.id === id))
                                            .filter(Boolean) as typeof teamMembers;

                                        return (
                                            <div
                                                key={deadline.id}
                                                onClick={() => handleEditDeadline(deadline)}
                                                className={`flex items-stretch justify-between gap-2 pl-2.5 pr-2.5 py-2 rounded-lg border-l-[3px] cursor-pointer group transition-colors ${barClass} ${
                                                    isTodayGroup
                                                        ? (theme === 'hybrid'
                                                            ? 'bg-amber-500/10 hover:bg-amber-500/15'
                                                            : 'bg-amber-50/75 hover:bg-amber-50 dark:bg-amber-900/15 dark:hover:bg-amber-900/25')
                                                        : (theme === 'hybrid'
                                                            ? 'bg-[#202c33]/70 hover:bg-[#354751]'
                                                            : 'bg-slate-50/80 hover:bg-slate-100/90 dark:bg-dark-900/50 dark:hover:bg-dark-900')
                                                }`}
                                            >
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p
                                                            className={`text-[13px] font-bold truncate leading-snug transition-colors ${
                                                                isDone || isCanceled ? 'line-through opacity-75 ' : ''
                                                            }${
                                                                theme === 'hybrid'
                                                                    ? 'text-[#e9edef] group-hover:text-[#00a884]'
                                                                    : 'text-slate-900 dark:text-white group-hover:text-blue-600'
                                                            }`}
                                                            title={deadline.title}
                                                        >
                                                            {deadline.title}
                                                        </p>
                                                        {isDone && (
                                                            <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                                                theme === 'hybrid' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-100 text-emerald-700'
                                                            }`}>
                                                                Concluído
                                                            </span>
                                                        )}
                                                        {isCanceled && (
                                                            <span className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                                                theme === 'hybrid' ? 'bg-slate-500/20 text-slate-300' : 'bg-slate-200 text-slate-600'
                                                            }`}>
                                                                Cancelado
                                                            </span>
                                                        )}
                                                    </div>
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
                                                    <p className={`text-[10.5px] font-semibold leading-tight ${
                                                        theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-700 dark:text-slate-300'
                                                    }`}>
                                                        {timeStr}
                                                    </p>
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

                                    {selectedAppointments.map(appointment => (
                                        <div
                                            key={appointment.id}
                                            className={`flex items-stretch justify-between gap-2 pl-2.5 pr-2.5 py-2 rounded-lg border-l-[3px] transition-colors ${
                                                theme === 'hybrid' ? 'border-l-[#00a884] bg-[#202c33]/70' : 'border-l-purple-500 bg-slate-50/80'
                                            }`}
                                        >
                                            <div className="flex-1 min-w-0">
                                                <p className={`text-[13px] font-bold truncate leading-snug ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>
                                                    {appointment.title}
                                                </p>
                                                {(appointment as any).location && (
                                                    <p className={`text-xs flex items-center gap-1 mt-0.5 truncate ${theme === 'hybrid' ? 'text-[#d1d7db]' : 'text-slate-500'}`}>
                                                        <MapPin size={11} /> {(appointment as any).location}
                                                    </p>
                                                )}
                                            </div>
                                            <div className="flex flex-col items-end justify-start shrink-0 tabular-nums">
                                                <p className={`text-[10.5px] font-semibold leading-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-700'}`}>
                                                    {appointment.date.substring(11, 16) || '09:00'}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </>
                            )}
                            <button
                                onClick={() => setShowNewModal(true)}
                                className={`w-full py-2.5 !mt-3 border rounded-lg font-bold text-xs uppercase tracking-wider transition-all border-dashed flex items-center justify-center gap-1.5 ${
                                    theme === 'hybrid'
                                        ? 'bg-[#202c33]/50 border-[#354751] text-[#aebac1] hover:bg-[#354751] hover:text-[#e9edef]'
                                        : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                                }`}
                            >
                                <Plus size={14} /> Novo Prazo
                            </button>
                        </div>
                    </div>
                </div>

                {/* Calculator Modal Reuse for New & Edit */}
                {(showNewModal || editingDeadline) && (
                    <CalculatorModal
                        onClose={() => {
                            setShowNewModal(false);
                            setEditingDeadline(null);
                        }}
                        cases={cases}
                        onSave={handleSaveDeadline}
                        initialDate={selectedDateStr}
                        initialData={editingDeadline}
                        holidays={holidays}
                        onDelete={deleteDeadline}
                        currentUser={currentUser}
                        teamMembers={teamMembers}
                    />
                )}
                {/* Sync Modal */}
                {showSyncModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
                        <div className={`rounded-2xl shadow-2xl border w-full max-w-lg overflow-hidden animate-scale-in ${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'}`}>
                            <div className={`p-6 border-b flex justify-between items-center ${theme === 'hybrid' ? 'border-[#354751] bg-[#202c33]/50' : 'border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-dark-900/50'}`}>
                                <div className="flex items-center gap-3">
                                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${theme === 'hybrid' ? 'bg-[#00a884]/10 text-[#00a884]' : 'bg-primary-100 dark:bg-primary-900/30 text-primary-600 dark:text-primary-400'}`}>
                                        <RefreshCw size={24} />
                                    </div>
                                    <div>
                                        <h3 className={`text-xl font-bold ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:white'}`}>Sincronizar Calendário</h3>
                                        <p className={`text-xs ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Outlook, Google Calendar e iPhone</p>
                                    </div>
                                </div>
                                <button onClick={() => setShowSyncModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2">
                                    <X size={20} />
                                </button>
                            </div>

                            <div className="p-6 space-y-6">
                                {/* Link Box */}
                                <div className="space-y-2">
                                    <div className="flex justify-between items-end mb-1">
                                        <label className={`text-xs font-bold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]/60' : 'text-slate-400'}`}>Seu Link de Feed (iCal)</label>
                                        <button
                                            onClick={handleResetToken}
                                            disabled={isResettingToken}
                                            className="text-[10px] font-bold text-rose-500 hover:text-rose-600 uppercase flex items-center gap-1 disabled:opacity-50"
                                        >
                                            <RotateCcw size={12} /> Redefinir Link
                                        </button>
                                    </div>
                                    <div className={`flex gap-2 p-1.5 border rounded-xl items-center ${theme === 'hybrid' ? 'bg-[#202c33] border-[#354751]' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700'}`}>
                                        <div className={`flex-1 px-3 py-2 text-sm font-mono truncate ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-300'}`}>
                                            {syncToken ? (
                                                `${(import.meta as any).env.VITE_SUPABASE_URL}/functions/v1/calendar-feed?token=${syncToken}`
                                            ) : (
                                                <div className={`flex items-center gap-2 italic ${theme === 'hybrid' ? 'text-[#aebac1]/40' : 'text-slate-400'}`}>
                                                    <RefreshCw size={14} className="animate-spin" /> Gerando link seguro...
                                                </div>
                                            )}
                                        </div>
                                        <button
                                            onClick={handleCopyToken}
                                            disabled={!syncToken}
                                            className={`${copied ? 'bg-green-500 border-green-500 text-white' : (theme === 'hybrid' ? 'bg-[#354751] border-[#425866] text-[#e9edef] hover:bg-[#425866]' : 'bg-white dark:bg-dark-800 text-slate-600 dark:text-slate-200 border-slate-200 dark:border-slate-600 hover:opacity-90')} px-4 py-2 rounded-lg border text-sm font-bold flex items-center gap-2 transition-all shadow-sm active:scale-95 min-w-[110px] justify-center disabled:opacity-50`}
                                        >
                                            {copied ? <><Check size={16} /> Copiado!</> : <><Copy size={16} /> Copiar</>}
                                        </button>
                                    </div>
                                </div>

                                {/* Device Tabs */}
                                <div className="space-y-4">
                                    <div className={`flex border-b ${theme === 'hybrid' ? 'border-[#354751]' : 'border-slate-100 dark:border-slate-700'}`}>
                                        <button
                                            onClick={() => setActiveSyncTab('outlook')}
                                            className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center justify-center gap-2 ${activeSyncTab === 'outlook' ? (theme === 'hybrid' ? 'border-[#00a884] text-[#00a884] font-black' : 'border-primary-500 text-primary-600 font-black') : (theme === 'hybrid' ? 'border-transparent text-[#aebac1]/60 hover:text-[#aebac1]' : 'border-transparent text-slate-400 hover:text-slate-600')}`}
                                        >
                                            <CalendarIcon size={14} /> Outlook
                                        </button>
                                        <button
                                            onClick={() => setActiveSyncTab('google')}
                                            className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center justify-center gap-2 ${activeSyncTab === 'google' ? (theme === 'hybrid' ? 'border-[#00a884] text-[#00a884] font-black' : 'border-primary-500 text-primary-600 font-black') : (theme === 'hybrid' ? 'border-transparent text-[#aebac1]/60 hover:text-[#aebac1]' : 'border-transparent text-slate-400 hover:text-slate-600')}`}
                                        >
                                            <Globe size={14} /> Google
                                        </button>
                                        <button
                                            onClick={() => setActiveSyncTab('iphone')}
                                            className={`flex-1 py-3 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors flex items-center justify-center gap-2 ${activeSyncTab === 'iphone' ? (theme === 'hybrid' ? 'border-[#00a884] text-[#00a884] font-black' : 'border-primary-500 text-primary-600 font-black') : (theme === 'hybrid' ? 'border-transparent text-[#aebac1]/60 hover:text-[#aebac1]' : 'border-transparent text-slate-400 hover:text-slate-600')}`}
                                        >
                                            <Smartphone size={14} /> iPhone
                                        </button>
                                    </div>

                                    <div className="min-h-[140px]">
                                        {activeSyncTab === 'outlook' && (
                                            <ol className="space-y-3 animate-fade-in">
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>1</span>
                                                    <span>No Outlook, clique em <strong>Adicionar Calendário</strong> &gt; <strong>Da Internet</strong>.</span>
                                                </li>
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>2</span>
                                                    <span>Cole o link copiado acima e clique em <strong>Assinar</strong>.</span>
                                                </li>
                                            </ol>
                                        )}
                                        {activeSyncTab === 'google' && (
                                            <ol className="space-y-3 animate-fade-in">
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>1</span>
                                                    <span>No Google Agenda, clique no <strong>+</strong> ao lado de 'Outras agendas'.</span>
                                                </li>
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>2</span>
                                                    <span>Selecione <strong>Do URL</strong>, cole o link e clique em <strong>Adicionar agenda</strong>.</span>
                                                </li>
                                            </ol>
                                        )}
                                        {activeSyncTab === 'iphone' && (
                                            <ol className="space-y-3 animate-fade-in">
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>1</span>
                                                    <span>Acesse <strong>Ajustes</strong> &gt; <strong>Calendário</strong> &gt; <strong>Contas</strong>.</span>
                                                </li>
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>2</span>
                                                    <span>Toque em <strong>Adicionar Conta</strong> &gt; <strong>Outra</strong> &gt; <strong>Adic. Calendário Assinado</strong>.</span>
                                                </li>
                                                <li className={`flex gap-3 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-400'}`}>
                                                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700'}`}>3</span>
                                                    <span>Cole o link no campo Servidor e toque em <strong>Seguinte</strong>.</span>
                                                </li>
                                            </ol>
                                        )}
                                    </div>

                                    <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800/30 flex gap-3">
                                        <AlertCircle size={18} className="text-amber-500 shrink-0" />
                                        <p className="text-[11px] text-amber-700 dark:text-amber-300 leading-relaxed">
                                            <strong>Nota sobre sincronização:</strong> Outlook e Google podem levar de 4 a 24 horas para refletir mudanças recentes devido ao cache dos servidores deles.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className={`p-6 border-t flex justify-end ${theme === 'hybrid' ? 'bg-[#202c33]/30 border-[#354751]' : 'bg-slate-50 dark:bg-dark-900/50 border-slate-100 dark:border-slate-700'}`}>
                                <button
                                    onClick={() => setShowSyncModal(false)}
                                    className={`px-6 py-2.5 rounded-xl font-bold text-sm hover:opacity-90 transition-opacity ${theme === 'hybrid' ? 'bg-[#00a884] text-white' : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'}`}
                                >
                                    Concluído
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};
