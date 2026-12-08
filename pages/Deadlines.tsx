
import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useStore } from '../context/Store';
import { Clock, Check, X, Printer, CalendarIcon, Edit, ChevronLeft, ChevronRight, User as UserIcon, Users, Search, Plus, Trash2, Copy, Scale, Briefcase } from '../components/Icons';
import { CalendarClock } from 'lucide-react';
import { formatDate, calculateDeadline } from '../utils/dateUtils';
import { normalizeText, getInitials } from '../utils/textUtils';
import { getAvatarColorStyles } from '../utils/styleUtils';
import { Case, Deadline } from '../types';
import { CalculatorModal } from '../components/CalculatorModal';
import { StatusDropdown, Status } from '../components/StatusDropdown';
import { DateRangePicker } from '../components/DateRangePicker';
import { DeadlineQuickDrawer } from '../components/DeadlineQuickDrawer';

const AnimatedCounter: React.FC<{ target: number, duration?: number }> = ({ target, duration = 800 }) => {
    const [count, setCount] = useState(0);

    useEffect(() => {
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



export const Deadlines: React.FC = () => {
    const { deadlines, cases, clients, updateCase, addDeadline, updateDeadline, updateDeadlineStatus, deleteDeadline, clearDeadlines, holidays, resetHolidays, pendingAction, setPendingAction, addNotification, theme, isDarkMode, currentUser, teamMembers } = useStore();

    // State
    const [showCalculator, setShowCalculator] = useState(false);
    const [editingDeadline, setEditingDeadline] = useState<Deadline | null>(null);
    const [pendingProcessNumber, setPendingProcessNumber] = useState<string | null>(null);
    const headerRef = useRef<HTMLDivElement>(null);
    const [headerHeight, setHeaderHeight] = useState(100);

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

    const today = new Date();
    const todayStr = today.toLocaleDateString('en-CA');
    const getOffsetDate = (offsetDays: number) => {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offsetDays);
        return d.toLocaleDateString('en-CA');
    };
    const tomorrowStr = getOffsetDate(1);
    const daysUntilSunday = today.getDay() === 0 ? 0 : 7 - today.getDay();
    const endOfWeekStr = getOffsetDate(daysUntilSunday);
    const next7Str = getOffsetDate(7);
    const next15Str = getOffsetDate(15);
    const next30Str = getOffsetDate(30);
    const past30Str = getOffsetDate(-30);

    // Filters State
    const [filterStartDate, setFilterStartDate] = useState('');
    const [filterEndDate, setFilterEndDate] = useState('');
    const [filterResponsible, setFilterResponsible] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [tacticalFilter, setTacticalFilter] = useState<'default' | 'pending' | 'overdue' | 'today' | 'next7' | 'hearings' | 'done'>('default');
    const [onlyMine, setOnlyMine] = useState(false);

    // Dropdown States
    const [showResponsibleDropdown, setShowResponsibleDropdown] = useState(false);
    const [showPrintModal, setShowPrintModal] = useState(false);
    const responsibleFilterRef = useRef<HTMLDivElement>(null);
    const [printRange, setPrintRange] = useState({ start: todayStr, end: getOffsetDate(30) });

    const [copiedId, setCopiedId] = useState<string | null>(null);
    const [rescheduleMenuId, setRescheduleMenuId] = useState<string | null>(null);
    const [openStatusMenuId, setOpenStatusMenuId] = useState<string | null>(null);
    const [rescheduleAnchor, setRescheduleAnchor] = useState<{ top?: number; bottom?: number; left: number } | null>(null);
    const [customRescheduleDate, setCustomRescheduleDate] = useState<string>('');
    const [selectedDeadlineId, setSelectedDeadlineId] = useState<string | null>(null);

    const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Click Outside / Escape / Scroll to close Dropdowns & Reschedule Popover
    useEffect(() => {
        const closeReschedule = () => {
            setRescheduleMenuId(null);
            setRescheduleAnchor(null);
        };
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target instanceof Element ? event.target : null;
            if (showResponsibleDropdown && responsibleFilterRef.current && !responsibleFilterRef.current.contains(target)) {
                setShowResponsibleDropdown(false);
            }
            if (rescheduleMenuId && !target?.closest('[data-reschedule-popover]')) {
                closeReschedule();
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && rescheduleMenuId) {
                closeReschedule();
            }
        };
        const handleScroll = (event: Event) => {
            if (!rescheduleMenuId || rescheduleMenuId.endsWith('-mobile')) return;
            const target = event.target instanceof Element ? event.target : null;
            if (target?.closest('[data-reschedule-popover]')) return;
            closeReschedule();
        };
        const handleResize = () => {
            if (rescheduleMenuId && !rescheduleMenuId.endsWith('-mobile')) {
                closeReschedule();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        if (rescheduleMenuId && !rescheduleMenuId.endsWith('-mobile')) {
            window.addEventListener('scroll', handleScroll, true);
            window.addEventListener('resize', handleResize);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('scroll', handleScroll, true);
            window.removeEventListener('resize', handleResize);
        };
    }, [showResponsibleDropdown, rescheduleMenuId]);

    const getRescheduleOptions = (d: Deadline) => {
        const baseDateStr = d.dueDate < todayStr ? todayStr : d.dueDate;
        const calcOption = (daysCount: number, mode: 'calendar' | 'business', label: string) => {
            const res = calculateDeadline(baseDateStr, daysCount, mode, holidays);
            const targetDate = res.date.toISOString().split('T')[0];
            const [, mm, dd] = targetDate.split('-');
            return {
                label,
                daysCount,
                mode,
                baseDateStr,
                targetDate,
                shortDate: `${dd}/${mm}`,
            };
        };
        return {
            baseDateStr,
            followUp: [
                calcOption(7, 'calendar', '+7 dias'),
                calcOption(15, 'calendar', '+15 dias'),
                calcOption(30, 'calendar', '+30 dias'),
            ],
            cpc: [
                calcOption(1, 'business', '+1d útil'),
                calcOption(5, 'business', '+5d úteis'),
                calcOption(15, 'business', '+15d úteis'),
            ],
        };
    };

    const applyQuickReschedule = (
        d: Deadline,
        newDueDate: string,
        startBase: string,
        daysCount: number,
        mode: 'calendar' | 'business'
    ) => {
        if (!newDueDate) return;
        updateDeadline({
            ...d,
            dueDate: newDueDate,
            startDate: startBase,
            days: daysCount,
            countType: mode,
            status: 'Pending',
            isDone: false,
        });
        setRescheduleMenuId(null);
        setRescheduleAnchor(null);
    };

    const handleQuickAddOccurrence = (caseObj: Case, description: string) => {
        const newOccurrence = {
            id: Date.now().toString(),
            date: todayStr,
            description,
        };
        const updatedOccurrences = [...(caseObj.occurrences || []), newOccurrence].sort((a, b) =>
            (b.date || '').localeCompare(a.date || '')
        );
        updateCase({
            ...caseObj,
            occurrences: updatedOccurrences,
            lastUpdate: todayStr,
        });
    };

    // Helper to get case details inside filter
    const getCaseDetails = (caseId?: string) => {
        return cases.find(c => c.id === caseId);
    };

    const getStatus = (d: Deadline): Status => (d.status || (d.isDone ? 'Done' : 'Pending')) as Status;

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

    const myMemberObj = teamMembers.find(m => myTeamIds.has(m.id));
    const myInitials = myMemberObj ? getInitials(myMemberObj.name, myMemberObj.initials) : getInitials(currentUser?.name || '', currentUser?.initials);

    const isAssignedToMe = (d: Deadline) => {
        if (d.assignedIds && d.assignedIds.length > 0) {
            return d.assignedIds.some(id => myTeamIds.has(id));
        }
        return Boolean(d.assignedTo && myTeamIds.has(d.assignedTo));
    };

    const isHearingOrJudgment = (d: Deadline): boolean => {
        if (d.type === 'Audiência') return true;
        const norm = normalizeText(d.title || '');
        return norm.includes('audiencia') || norm.includes('julgamento') || norm.includes('sessao') || norm.includes('sustentacao');
    };

    const selectedResponsibleMember = filterResponsible ? teamMembers.find(m => m.id === filterResponsible) : undefined;



    // Handle Quick Action
    useEffect(() => {
        if (pendingAction === 'newDeadline' || pendingAction?.startsWith('newDeadline:')) {
            if (pendingAction.startsWith('newDeadline:')) {
                const processNumber = pendingAction.split(':')[1];
                // I need to trigger the calculator with this process number.
                // Looking at CalculatorModal, I should probably pass initialData or something.
                // But for now, let's just show the calculator. 
                // Wait, if I want to pre-fill the process number, I should probably use the same logic as editDeadline.
                // Or modify Deadlines state to pass it to CalculatorModal.
                setPendingProcessNumber(processNumber);
            }
            setShowCalculator(true);
            setPendingAction(null);
        } else if (pendingAction?.startsWith('editDeadline:')) {
            const id = pendingAction.split(':')[1];
            const deadline = deadlines.find(d => d.id === id);
            if (deadline) {
                setEditingDeadline(deadline);
            }
            setPendingAction(null);
        }
    }, [pendingAction, setPendingAction, deadlines]);

    const scopedDeadlines = deadlines.filter(d => {
        if (onlyMine) return isAssignedToMe(d);
        if (filterResponsible) {
            const assignedIds = d.assignedIds || (d.assignedTo ? [d.assignedTo] : []);
            if (!assignedIds.includes(filterResponsible)) return false;
        }
        return true;
    });

    const pendingTotalCount = scopedDeadlines.filter(d => getStatus(d) === 'Pending').length;
    const overdueCount = scopedDeadlines.filter(d => getStatus(d) === 'Pending' && d.dueDate < todayStr).length;
    const todayCount = scopedDeadlines.filter(d => getStatus(d) === 'Pending' && d.dueDate === todayStr).length;
    const next7Count = scopedDeadlines.filter(d => getStatus(d) === 'Pending' && d.dueDate >= todayStr && d.dueDate <= next7Str).length;
    const hearingsCount = scopedDeadlines.filter(d => getStatus(d) === 'Pending' && isHearingOrJudgment(d)).length;
    const doneRecentCount = scopedDeadlines.filter(d => {
        if (getStatus(d) !== 'Done') return false;
        if (filterStartDate && filterEndDate) {
            return d.dueDate >= filterStartDate && d.dueDate <= filterEndDate;
        }
        return d.dueDate >= past30Str;
    }).length;
    const minePendingCount = deadlines.filter(d => getStatus(d) === 'Pending' && isAssignedToMe(d)).length;

    const handleSelectTacticalFilter = (next: typeof tacticalFilter) => {
        const target = tacticalFilter === next && next !== 'default' ? 'default' : next;
        setTacticalFilter(target);
        if (target === 'overdue' || target === 'today' || target === 'next7') {
            setFilterStartDate('');
            setFilterEndDate('');
        }
    };

    const handleDateRangeChange = (start: string, end: string) => {
        setFilterStartDate(start);
        setFilterEndDate(end);
        if (start && (tacticalFilter === 'overdue' || tacticalFilter === 'today' || tacticalFilter === 'next7')) {
            setTacticalFilter('default');
        }
    };

    const handlePresetRange = (start: string, end: string) => {
        if (filterStartDate === start && filterEndDate === end) {
            setFilterStartDate('');
            setFilterEndDate('');
        } else {
            setFilterStartDate(start);
            setFilterEndDate(end);
            if (tacticalFilter === 'overdue' || tacticalFilter === 'today' || tacticalFilter === 'next7') {
                setTacticalFilter('default');
            }
        }
    };

    const hasAnyFilter = Boolean(
        tacticalFilter !== 'default' ||
        onlyMine ||
        filterResponsible ||
        searchTerm ||
        filterStartDate ||
        filterEndDate
    );

    const clearAllFilters = () => {
        setTacticalFilter('default');
        setOnlyMine(false);
        setFilterResponsible('');
        setSearchTerm('');
        setFilterStartDate('');
        setFilterEndDate('');
    };

    const filteredDeadlines = deadlines.filter(d => {
        const status = getStatus(d);
        const relatedCase = getCaseDetails(d.caseId);

        if (onlyMine && !isAssignedToMe(d)) return false;

        if (!onlyMine && filterResponsible) {
            const assignedIds = d.assignedIds || (d.assignedTo ? [d.assignedTo] : []);
            if (!assignedIds.includes(filterResponsible)) return false;
        }

        if (filterStartDate && filterEndDate) {
            if (d.dueDate < filterStartDate || d.dueDate > filterEndDate) return false;
        }

        if (tacticalFilter === 'default') {
            if (filterStartDate && filterEndDate) {
                const includesPastDates = filterStartDate < todayStr;
                if (!includesPastDates && d.dueDate < todayStr && status !== 'Pending') {
                    return false;
                }
            } else {
                if (d.dueDate < todayStr && status !== 'Pending') {
                    return false;
                }
            }
        } else if (tacticalFilter === 'pending') {
            if (status !== 'Pending') return false;
        } else if (tacticalFilter === 'overdue') {
            if (status !== 'Pending' || d.dueDate >= todayStr) return false;
        } else if (tacticalFilter === 'today') {
            if (d.dueDate !== todayStr || status === 'Canceled') return false;
        } else if (tacticalFilter === 'next7') {
            if (status !== 'Pending' || d.dueDate < todayStr || d.dueDate > next7Str) return false;
        } else if (tacticalFilter === 'hearings') {
            if (!isHearingOrJudgment(d) || status === 'Canceled') return false;
            if (!(filterStartDate && filterEndDate) && d.dueDate < todayStr && status !== 'Pending') {
                return false;
            }
        } else if (tacticalFilter === 'done') {
            if (status !== 'Done') return false;
            if (!(filterStartDate && filterEndDate) && d.dueDate < past30Str) {
                return false;
            }
        }

        if (searchTerm) {
            const normalizedTerm = normalizeText(searchTerm);
            const matches =
                normalizeText(d.title).includes(normalizedTerm) ||
                normalizeText(d.customerName || '').includes(normalizedTerm) ||
                normalizeText(d.court || '').includes(normalizedTerm) ||
                normalizeText(d.city || '').includes(normalizedTerm) ||
                normalizeText(d.caseTitle || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.number || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.folderNumber || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.clientName || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.court || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.city || '').includes(normalizedTerm) ||
                normalizeText(relatedCase?.opposingParty || '').includes(normalizedTerm);

            if (!matches) return false;
        }

        return true;
    });

    filteredDeadlines.sort((a, b) => {
        const dateA = new Date(a.dueDate).getTime();
        const dateB = new Date(b.dueDate).getTime();
        if (dateA !== dateB) return dateA - dateB;
        if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
        return 0;
    });

    const groupedDeadlines: { [date: string]: Deadline[] } = {};
    filteredDeadlines.forEach(d => {
        if (d.dueDate) {
            if (!groupedDeadlines[d.dueDate]) groupedDeadlines[d.dueDate] = [];
            groupedDeadlines[d.dueDate].push(d);
        }
    });

    const dates = Object.keys(groupedDeadlines).sort();

    // Helper to get color based on day of week for Light Mode
    const getDayColor = (dateStr: string) => {
        if (!dateStr || isDarkMode) return "transparent";
        if (dateStr === todayStr) return "#FEF3C7"; // Subtle Amber 100

        const parts = dateStr.split('-');
        if (parts.length === 3) {
            const [y, m, d] = parts.map(Number);
            const dateObj = new Date(y, m - 1, d);
            const day = dateObj.getDay();

            switch (day) {
                case 1: return "#D6DCE4"; // Segunda-feira
                case 2: return "#D9E1F2"; // Terça-feira
                case 3: return "#FCE4D6"; // Quarta-feira
                case 4: return "#EDEDED"; // Quinta-feira
                case 5: return "#F0FDF4"; // Sexta-feira (Light Green)
                default: return "transparent";
            }
        }
        return "transparent";
    };

    // Helper to get color for Headers in Light Mode (now matches row colors)
    const getHeaderColor = (dateStr: string) => {
        if (!dateStr || isDarkMode) return "transparent";
        return getDayColor(dateStr);
    };

    // Styles - Updated for Better Dark Mode Contrast
    const getDateStyle = (dateStr: string) => {
        if (!dateStr) return "";
        // Today Style
        if (dateStr === todayStr) return "text-slate-900 dark:text-amber-400 font-bold border-gray-300 dark:border-slate-700";

        // Everything else
        return "text-slate-700 border-slate-300 dark:text-slate-300 dark:border-slate-700";
    };

    const getRowStyle = (dateStr: string) => {
        if (!dateStr) return "";
        // Today Row
        if (dateStr === todayStr) return "hover:bg-amber-200/80 hover:brightness-95 text-slate-900 font-bold border-gray-300 dark:text-white dark:hover:bg-slate-800/30 dark:border-slate-700";

        // For other days, we'll use inline style for background in light mode
        // Added hover:brightness-95 for light mode effect on top of inline bg
        return "hover:brightness-95 dark:hover:brightness-110 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600";
    };

    const handleEditClick = (d: Deadline) => {
        setEditingDeadline(d);
    };



    const handleSaveDeadline = (d: Deadline) => {
        if (editingDeadline) {
            updateDeadline(d);
        } else {
            addDeadline(d);
        }
        setEditingDeadline(null);
        setShowCalculator(false);
    };

    // --- Date Picker Logic removed ---

    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;

        const filtered = deadlines.filter(d => d.dueDate >= printRange.start && d.dueDate <= printRange.end)
            .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

        // Group by date for the list layout
        const grouped: Record<string, Deadline[]> = {};
        filtered.forEach(d => {
            if (!grouped[d.dueDate]) grouped[d.dueDate] = [];
            grouped[d.dueDate].push(d);
        });

        const sortedDates = Object.keys(grouped).sort();

        printWindow.document.write(`
            <html>
                <head>
                    <title>&nbsp;</title>
                    <style>
                        body { 
                            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; 
                            padding: 40px; 
                            color: #000; 
                            line-height: 1.4;
                        }
                        .header { margin-bottom: 30px; }
                        .office-name { font-size: 24px; font-weight: bold; margin-bottom: 5px; }
                        
                        .date-section { margin-top: 25px; page-break-inside: avoid; }
                        .date-header { 
                            border-bottom: 2px solid #000; 
                            padding-bottom: 5px; 
                            margin-bottom: 15px;
                            display: flex;
                            align-items: baseline;
                            gap: 15px;
                        }
                        .date-text { font-size: 16px; font-weight: bold; }
                        .weekday-text { font-size: 14px; text-transform: capitalize; }
                        
                        .deadline-row { 
                            display: grid;
                            grid-template-columns: 80px 1fr 220px;
                            gap: 20px;
                            padding-bottom: 12px;
                            margin-bottom: 12px;
                            border-bottom: 0.5px solid #eee;
                            page-break-inside: avoid;
                        }
                        .deadline-row:last-child {
                            border-bottom: none;
                        }
                        .time { font-size: 13px; font-weight: bold; font-style: italic; }
                        .description { font-size: 13px; }
                        .desc-title { font-weight: bold; }
                        .desc-location { font-size: 12px; color: #333; margin-top: 2px; }
                        
                        .process-info { text-align: right; font-size: 13px; }
                        .process-number { font-weight: bold; }
                        .folder-info { font-size: 12px; color: #333; margin-top: 2px; }

                        @media print {
                            body { padding: 0; }
                            @page { margin: 1.5cm; }
                        }
                    </style>
                </head>
                <body>
                    <div class="header">
                        <div class="office-name">Escritório de Advocacia</div>
                    </div>

                    ${sortedDates.map(dateStr => {
            const items = grouped[dateStr];
            const dateObj = new Date(dateStr + 'T12:00:00');
            const formattedDate = dateObj.toLocaleDateString('pt-BR');
            const weekday = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });

            return `
                            <div class="date-section">
                                <div class="date-header">
                                    <span class="date-text">${formattedDate}</span>
                                    <span class="weekday-text">${weekday}</span>
                                </div>
                                ${items.map(d => {
                const relCase = getCaseDetails(d.caseId);
                const customer = relCase?.clientName || d.customerName || '';
                const court = relCase?.court || d.court || '';
                const city = relCase ? `${relCase.city}-${relCase.uf}` : (d.city ? `${d.city}-${d.uf || ''}` : '');
                const process = relCase?.number || '';
                const folder = relCase?.folderNumber ? `(Pasta nº ${relCase.folderNumber})` : (relCase ? '(Pasta nº sem pasta)' : '');

                return `
                                        <div class="deadline-row">
                                            <div class="time">${(d.startTime || '09:00').substring(0, 5)}</div>
                                            <div class="description">
                                                <div class="desc-title">${d.title}${customer ? `: ${customer}` : ''}</div>
                                                <div class="desc-location">${court}${city ? ` de ${city}` : ''}</div>
                                            </div>
                                            <div class="process-info">
                                                <div class="process-number">${process}</div>
                                                <div class="folder-info">${folder}</div>
                                            </div>
                                        </div>
                                    `;
            }).join('')}
                            </div>
                        `;
        }).join('')}

                    <div style="margin-top: 50px; font-size: 10px; border-top: 1px solid #000; padding-top: 10px;">
                        Impresso em: ${new Date().toLocaleDateString('pt-BR')}
                    </div>

                    <script>
                        window.onload = () => {
                            window.print();
                            // Optional: window.close();
                        };
                    </script>
                </body>
            </html>
        `);
        printWindow.document.close();
        setShowPrintModal(false);
    };

    return (
        <div className={`animate-fade-in pb-20 relative min-h-full ${theme === 'hybrid' ? 'bg-[#222e35]' : ''}`}>
            {/* Header - Sticky Compact Command Header */}
            <div ref={headerRef} className={`sticky top-0 z-40 md:z-50 px-4 md:px-8 pt-2.5 md:pt-3 pb-2.5 border-b transition-colors shadow-sm no-print ${theme === 'hybrid'
                ? 'bg-[#202c33] border-emerald-500/20'
                : 'bg-slate-50 dark:bg-dark-950 border-slate-200 dark:border-slate-800'
                }`}>
                {/* Row 1: Title + Standardized h-9 Controls */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
                        <h1 className={`text-xl md:text-2xl font-bold tracking-tight leading-none ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Prazos</h1>

                        {pendingTotalCount > 0 && (
                            <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border shadow-sm animate-badge-entrance ${
                                theme === 'hybrid'
                                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                                    : 'bg-amber-50/90 border-amber-200/70 text-amber-700'
                            }`}>
                                <div className="relative flex h-1.5 w-1.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-amber-500"></span>
                                </div>
                                <Clock size={12} className={theme === 'hybrid' ? 'text-amber-300' : 'text-amber-600'} />
                                <span className="text-[11px] font-bold whitespace-nowrap tabular-nums">
                                    <AnimatedCounter target={pendingTotalCount} /> Pendentes
                                </span>
                            </div>
                        )}

                        {hasAnyFilter && (
                            <span className={`text-[11px] font-semibold tabular-nums ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                • Exibindo {filteredDeadlines.length}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                        {/* Compact Search h-9 */}
                        <div className={`relative h-9 w-full sm:w-[215px] xl:w-[260px] rounded-lg border flex items-center px-2.5 gap-1.5 transition-colors ${
                            theme === 'hybrid'
                                ? 'bg-[#2a3942] border-[#354751] text-[#e9edef] focus-within:border-[#00a884]'
                                : 'bg-white dark:bg-dark-900 border-slate-200 dark:border-slate-700 focus-within:border-blue-500'
                        }`}>
                            <Search className={`${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'} shrink-0`} size={15} />
                            <input
                                type="text"
                                placeholder="Pesquisar prazos, CNJ, pasta, cliente..."
                                className={`flex-1 min-w-0 bg-transparent outline-none text-xs ${theme === 'hybrid' ? 'text-[#e9edef] placeholder:text-[#aebac1]/50' : 'text-slate-700 dark:text-slate-200 placeholder:text-slate-400'}`}
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                            />
                            {searchTerm && (
                                <button
                                    type="button"
                                    onClick={() => setSearchTerm('')}
                                    className="text-slate-400 hover:text-rose-500 shrink-0"
                                    title="Limpar pesquisa"
                                >
                                    <X size={13} />
                                </button>
                            )}
                        </div>

                        {/* Compact DateRangePicker h-9 */}
                        <div className="relative shrink-0 w-full sm:w-[175px] xl:w-[195px]">
                            <DateRangePicker
                                compact
                                alignRight
                                startDate={filterStartDate}
                                endDate={filterEndDate}
                                onChange={handleDateRangeChange}
                            />
                        </div>

                        {/* Responsible Filter h-9 */}
                        <div className="relative shrink-0" ref={responsibleFilterRef}>
                            <button
                                type="button"
                                onClick={() => setShowResponsibleDropdown(!showResponsibleDropdown)}
                                className={`h-9 px-2.5 rounded-lg border transition-all shadow-sm active:scale-95 no-print flex items-center justify-center gap-1.5 text-xs font-bold ${
                                    theme === 'hybrid'
                                        ? (filterResponsible ? 'bg-[#00a884]/20 border-[#00a884]/50 text-[#00a884]' : 'bg-[#2a3942] border-[#354751] text-[#e9edef] hover:bg-[#354751]')
                                        : (filterResponsible ? 'bg-primary-50 border-primary-200 text-primary-700' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50')
                                }`}
                                title="Filtrar por Responsável"
                            >
                                <Users size={16} />
                                {selectedResponsibleMember && (
                                    <span>{getInitials(selectedResponsibleMember.name, selectedResponsibleMember.initials)}</span>
                                )}
                            </button>

                            {showResponsibleDropdown && (
                                <div className={`absolute top-full right-0 mt-2 w-56 rounded-xl shadow-xl border z-50 overflow-hidden animate-fade-in no-print ${
                                    theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                                }`}>
                                    <div className={`p-2 border-b ${theme === 'hybrid' ? 'border-[#354751] bg-[#202c33]' : 'border-slate-100 dark:border-slate-700 bg-slate-50/50 dark:bg-dark-900/50'}`}>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-2">Responsáveis</span>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto pt-1 pb-1 custom-scrollbar">
                                        <button
                                            type="button"
                                            onClick={() => { setFilterResponsible(''); setOnlyMine(false); setShowResponsibleDropdown(false); }}
                                            className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors ${
                                                !filterResponsible && !onlyMine
                                                    ? (theme === 'hybrid' ? 'bg-[#00a884]/20 text-[#00a884] font-bold' : 'bg-primary-50 text-primary-600 font-bold')
                                                    : (theme === 'hybrid' ? 'text-[#e9edef] hover:bg-[#354751]' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50')
                                            }`}
                                        >
                                            <div className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                                                theme === 'hybrid' ? 'bg-[#202c33] border-[#354751]' : 'bg-slate-100 border-slate-200'
                                            }`}>
                                                <Users size={12} />
                                            </div>
                                            Todos
                                        </button>
                                        {teamMembers.map(member => (
                                            <button
                                                type="button"
                                                key={member.id}
                                                onClick={() => { setFilterResponsible(member.id); setOnlyMine(false); setShowResponsibleDropdown(false); }}
                                                className={`w-full flex items-center gap-2 px-3 py-2 text-sm transition-colors ${
                                                    filterResponsible === member.id && !onlyMine
                                                        ? (theme === 'hybrid' ? 'bg-[#00a884]/20 text-[#00a884] font-bold' : 'bg-primary-50 text-primary-600 font-bold')
                                                        : (theme === 'hybrid' ? 'text-[#e9edef] hover:bg-[#354751]' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50')
                                                }`}
                                            >
                                                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border overflow-hidden shrink-0 ${getAvatarColorStyles(member.avatarColor || 'blue')}`}>
                                                    {member.photo ? (
                                                        <img src={member.photo} className="w-full h-full object-cover" alt={member.name} />
                                                    ) : (
                                                        getInitials(member.name, member.initials)
                                                    )}
                                                </div>
                                                <span className="truncate">{member.name}</span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Print h-9 */}
                        <button
                            type="button"
                            onClick={() => setShowPrintModal(true)}
                            className={`h-9 w-9 rounded-lg flex items-center justify-center transition-all border shadow-sm active:scale-95 no-print shrink-0 ${theme === 'hybrid'
                                ? 'bg-[#2a3942] hover:bg-[#354751] text-[#e9edef] border-[#354751]'
                                : 'bg-white dark:bg-dark-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                }`}
                            title="Imprimir Prazos"
                        >
                            <Printer size={16} />
                        </button>

                        {/* New Deadline h-9 */}
                        <button
                            type="button"
                            onClick={() => setShowCalculator(true)}
                            className={`h-9 px-3.5 rounded-lg flex items-center justify-center gap-1.5 text-xs font-bold transition-all shadow-md active:scale-95 no-print whitespace-nowrap shrink-0 ${theme === 'hybrid'
                                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20'
                                : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-500/20'
                                }`}
                        >
                            <Plus size={16} /> Novo Prazo
                        </button>
                    </div>
                </div>

                {/* Row 2: Tactical 1-Click Chips + Period Shortcuts */}
                <div className={`mt-2 pt-2 border-t flex flex-wrap items-center justify-between gap-1.5 ${
                    theme === 'hybrid' ? 'border-[#354751]' : 'border-slate-200/80 dark:border-slate-800'
                }`}>
                    <div className="flex flex-wrap items-center gap-1.5">
                        {/* Todos */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('default')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border ${
                                tacticalFilter === 'default'
                                    ? (theme === 'hybrid' ? 'bg-[#00a884] border-[#00a884] text-white' : 'bg-slate-900 border-slate-900 text-white')
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100')
                            }`}
                        >
                            Todos
                        </button>

                        {/* Só Pendentes */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('pending')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'pending'
                                    ? (theme === 'hybrid' ? 'bg-[#00a884] border-[#00a884] text-white' : 'bg-blue-600 border-blue-600 text-white')
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100')
                            }`}
                        >
                            <span>Só Pendentes</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'pending'
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{pendingTotalCount}</span>
                        </button>

                        {/* Atrasados */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('overdue')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'overdue'
                                    ? 'bg-rose-600 border-rose-600 text-white'
                                    : overdueCount > 0
                                        ? (theme === 'hybrid' ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25' : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100')
                                        : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#8696a0]' : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50')
                            }`}
                        >
                            <span className={`w-1.5 h-1.5 rounded-full ${tacticalFilter === 'overdue' ? 'bg-white' : 'bg-rose-500'}`} />
                            <span>Atrasados</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'overdue'
                                    ? 'bg-white/20 text-white'
                                    : overdueCount > 0
                                        ? (theme === 'hybrid' ? 'bg-rose-500/25 text-rose-200' : 'bg-rose-100 text-rose-800')
                                        : (theme === 'hybrid' ? 'bg-[#202c33] text-[#8696a0]' : 'bg-slate-100 text-slate-500')
                            }`}>{overdueCount}</span>
                        </button>

                        {/* Hoje */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('today')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'today'
                                    ? 'bg-amber-500 border-amber-500 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-amber-50')
                            }`}
                        >
                            <span className={`w-1.5 h-1.5 rounded-full ${tacticalFilter === 'today' ? 'bg-white' : 'bg-amber-500'}`} />
                            <span>Hoje</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'today'
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{todayCount}</span>
                        </button>

                        {/* Próx. 7 dias */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('next7')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'next7'
                                    ? (theme === 'hybrid' ? 'bg-[#00a884] border-[#00a884] text-white' : 'bg-blue-600 border-blue-600 text-white')
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-blue-50')
                            }`}
                        >
                            <span className={`w-1.5 h-1.5 rounded-full ${tacticalFilter === 'next7' ? 'bg-white' : 'bg-blue-500'}`} />
                            <span>Próx. 7 dias</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'next7'
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{next7Count}</span>
                        </button>

                        {/* Audiências / Julgamentos */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('hearings')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'hearings'
                                    ? 'bg-purple-600 border-purple-600 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-purple-50')
                            }`}
                        >
                            <Scale size={12} className={tacticalFilter === 'hearings' ? 'text-white' : 'text-purple-500'} />
                            <span>Audiências</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'hearings'
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{hearingsCount}</span>
                        </button>

                        {/* Concluídos */}
                        <button
                            type="button"
                            onClick={() => handleSelectTacticalFilter('done')}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                tacticalFilter === 'done'
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-emerald-50')
                            }`}
                            title="Concluídos nos últimos 30 dias (ou dentro do período selecionado)"
                        >
                            <Check size={12} className={tacticalFilter === 'done' ? 'text-white' : 'text-emerald-500'} />
                            <span>Concluídos</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                tacticalFilter === 'done'
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{doneRecentCount}</span>
                        </button>

                        <div className={`hidden sm:block h-4 w-px mx-0.5 ${theme === 'hybrid' ? 'bg-[#354751]' : 'bg-slate-200'}`} />

                        {/* Meus Toggle */}
                        <button
                            type="button"
                            onClick={() => {
                                const next = !onlyMine;
                                setOnlyMine(next);
                                if (next) setFilterResponsible('');
                            }}
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors border inline-flex items-center gap-1.5 tabular-nums ${
                                onlyMine
                                    ? (theme === 'hybrid' ? 'bg-[#00a884] border-[#00a884] text-white' : 'bg-indigo-600 border-indigo-600 text-white')
                                    : (theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-600 hover:bg-indigo-50')
                            }`}
                            title="Filtrar prazos atribuídos a mim"
                        >
                            <UserIcon size={12} />
                            <span>Meus{myInitials ? ` (${myInitials})` : ''}</span>
                            <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                                onlyMine
                                    ? 'bg-white/20 text-white'
                                    : (theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 text-slate-700')
                            }`}>{minePendingCount}</span>
                        </button>
                    </div>

                    {/* Right Side: Period Quick Presets + Clear */}
                    <div className="flex flex-wrap items-center gap-1">
                        {[
                            { label: 'Amanhã', start: tomorrowStr, end: tomorrowStr },
                            { label: 'Semana', start: todayStr, end: endOfWeekStr },
                            { label: '15d', start: todayStr, end: next15Str },
                            { label: '30d', start: todayStr, end: next30Str },
                        ].map(preset => {
                            const isActive = filterStartDate === preset.start && filterEndDate === preset.end;
                            return (
                                <button
                                    key={preset.label}
                                    type="button"
                                    onClick={() => handlePresetRange(preset.start, preset.end)}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors border ${
                                        isActive
                                            ? (theme === 'hybrid' ? 'bg-[#00a884]/20 border-[#00a884]/50 text-[#00a884]' : 'bg-blue-50 border-blue-200 text-blue-700')
                                            : (theme === 'hybrid' ? 'bg-[#2a3942]/70 border-[#354751] text-[#aebac1] hover:text-white' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100')
                                    }`}
                                >
                                    {preset.label}
                                </button>
                            );
                        })}

                        {hasAnyFilter && (
                            <button
                                type="button"
                                onClick={clearAllFilters}
                                className={`ml-1 px-2 py-0.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 transition-colors ${
                                    theme === 'hybrid'
                                        ? 'text-rose-300 hover:bg-rose-500/15'
                                        : 'text-rose-600 hover:bg-rose-50'
                                }`}
                                title="Limpar todos os filtros"
                            >
                                <X size={12} /> Limpar
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="px-4 md:px-8 pt-2.5">
                <div className="hidden md:block bg-white dark:bg-dark-900 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 relative">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-slate-800 dark:bg-dark-950 text-white transition-all sticky z-30 shadow-sm" style={{ top: Math.max(0, headerHeight - 1) }}>
                            <tr>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider w-24">Prazo</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider">Atividade</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider w-[265px] min-w-[265px] max-w-[265px]">Processo</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider">Nome</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider">Local</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider">Município-UF</th>
                                <th className="py-3 px-2 text-xs font-semibold uppercase tracking-wider w-16 text-center" title="Responsável">Resp.</th>
                                <th className="py-3 px-4 text-xs font-semibold uppercase tracking-wider w-40 text-center status-col">Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dates.map((dateStr, idx) => {
                                const groupItems = groupedDeadlines[dateStr];
                                const isAltGroup = idx % 2 !== 0;
                                const parts = dateStr.split('-');
                                let formattedDate = dateStr;
                                let weekday = '';
                                let isToday = dateStr === todayStr;
                                const isPast = dateStr < todayStr;
                                const pendingInGroup = groupItems.filter(d => getStatus(d) === 'Pending').length;
                                const hasPending = pendingInGroup > 0;
                                const isDelayed = isPast && hasPending;

                                if (parts.length === 3) {
                                    const [y, m, d] = parts.map(Number);
                                    const dateObj = new Date(y, m - 1, d);
                                    if (!isNaN(dateObj.getTime())) {
                                        const rawWeekday = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
                                        weekday = rawWeekday ? rawWeekday.charAt(0).toUpperCase() + rawWeekday.slice(1) : '';
                                        formattedDate = dateObj.toLocaleDateString('pt-BR');
                                    }
                                }

                                return (
                                    <React.Fragment key={dateStr}>
                                        <tr
                                            className={`${getDateStyle(dateStr)} border-b-[2.5px] border-t-[3px] border-t-slate-800 dark:border-t-slate-500 ${isDarkMode ? (isAltGroup ? 'dark:bg-dark-800/60' : 'dark:bg-dark-900') : ''}`}
                                            style={!isDarkMode ? { backgroundColor: getHeaderColor(dateStr) } : {}}
                                        >
                                            <td colSpan={8} className="py-1.5 px-4">
                                                <div className="flex items-center gap-3">
                                                    <span className={`text-base ${isToday ? 'font-extrabold' : 'font-bold'}`}>{formattedDate}</span>
                                                    <span className={`opacity-80 font-medium text-xs ${isToday ? 'text-black dark:text-white' : ''}`}>{weekday}</span>
                                                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                                                        pendingInGroup > 0
                                                            ? (theme === 'hybrid' ? 'bg-[#111b21]/50 text-[#aebac1]' : 'bg-black/5 text-slate-600 dark:bg-white/10 dark:text-slate-300')
                                                            : (theme === 'hybrid' ? 'bg-[#00a884]/15 text-[#00a884]' : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300')
                                                    }`}>
                                                        {pendingInGroup > 0
                                                            ? `${pendingInGroup} ${pendingInGroup === 1 ? 'pendente' : 'pendentes'}`
                                                            : 'Tudo concluído'}
                                                    </span>
                                                    {isToday && <span className="bg-slate-900 text-amber-400 text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider shadow-sm animate-pulse">HOJE</span>}
                                                    {isDelayed && (
                                                    <div className="inline-flex items-center gap-2">
                                                        <span className="bg-rose-600 text-white dark:bg-rose-500/20 dark:text-rose-400 dark:border dark:border-rose-500/30 text-[10px] px-2 py-0.5 rounded font-bold uppercase tracking-wider shadow-sm">
                                                            ATRASADO
                                                        </span>
                                                        <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                                            Reagende, cumpra ou cancele a atividade.
                                                        </span>
                                                    </div>
                                                )}
                                                </div>
                                            </td>
                                        </tr>

                                        {groupItems.map(d => {
                                            const relatedCase = getCaseDetails(d.caseId);
                                            const status = getStatus(d);
                                            const isFinished = status === 'Done' || status === 'Canceled';
                                            // Fix Contrast: remove explicit dark:text-white when active to allow row style to dictate color
                                            const textStyle = isFinished ? 'line-through text-slate-500 dark:text-slate-500 opacity-80' : '';
                                            const displayCustomer = relatedCase?.clientName || d.customerName || 'Sem Cliente';
                                            const displayCourt = relatedCase?.court || d.court || '-';
                                            const displayCity = relatedCase ? `${relatedCase.city}-${relatedCase.uf}` : d.city && d.uf ? `${d.city}-${d.uf}` : '-';
                                            const isItemDelayed = isPast && status === 'Pending';

                                            return (
                                                <tr
                                                    key={d.id}
                                                    onClick={() => setSelectedDeadlineId(prev => (prev === d.id ? null : d.id))}
                                                    onDoubleClick={() => handleEditClick(d)}
                                                    className={`relative ${getRowStyle(dateStr)} border-b transition-colors cursor-pointer group ${isDarkMode ? (isAltGroup ? 'dark:bg-dark-800/60' : 'dark:bg-dark-900') : ''} ${
                                                        selectedDeadlineId === d.id
                                                            ? (theme === 'hybrid' ? 'ring-1 ring-inset ring-[#00a884]/80' : 'ring-2 ring-inset ring-blue-500/60')
                                                            : ''
                                                    }`}
                                                    style={!isDarkMode ? { backgroundColor: getDayColor(dateStr) } : {}}
                                                    title="1 clique para painel rápido • Clique duplo para editar"
                                                >
                                                    <td className={`py-1.5 px-4 text-sm font-bold ${textStyle}`}>
                                                        
                                                        {(d.startTime || '09:00').substring(0, 5)}
                                                    </td>
                                                    <td className={`py-1.5 px-4 text-sm font-bold leading-snug ${textStyle}`}>
                                                        {d.title}
                                                    </td>
                                                    <td className={`py-1.5 px-4 w-[265px] min-w-[265px] max-w-[265px] overflow-hidden ${textStyle}`}>
                                                        <div className="text-sm font-bold flex items-center gap-1.5 whitespace-nowrap">
                                                            <span>{relatedCase?.number || '-'}</span>
                                                            {relatedCase?.number && (
                                                                <button
                                                                    onClick={(e) => handleCopy(e, relatedCase.number, d.id + '-desktop')}
                                                                    className={`group relative shrink-0 flex items-center justify-center rounded transition-all w-6 h-6 ${copiedId === d.id + '-desktop' ? 'text-green-500 opacity-100 bg-green-500/10' : theme === 'hybrid' ? 'text-[#aebac1] opacity-80 hover:opacity-100 hover:text-[#e9edef]' : 'text-slate-400 opacity-80 hover:opacity-100 hover:text-slate-700'}`}
                                                                    title="Copiar número"
                                                                >
                                                                    {copiedId === d.id + '-desktop' ? (
                                                                        <Check size={14} strokeWidth={3} />
                                                                    ) : (
                                                                        <Copy size={14} />
                                                                    )}
                                                                </button>
                                                            )}
                                                        </div>
                                                        {(relatedCase?.tribunal || relatedCase?.area) && (
                                                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-normal">
                                                                {relatedCase?.tribunal && <span>{relatedCase.tribunal} {relatedCase.area && '- '}</span>}
                                                                {relatedCase?.area}
                                                            </div>
                                                        )}
                                                    </td>
                                                    <td className="py-1.5 px-4">
                                                        <div className="flex flex-col gap-0.5 max-w-[200px]">
                                                            <div className={`inline-block px-2.5 py-0.5 rounded-lg border text-sm font-medium truncate ${isFinished
                                                                ? 'bg-slate-50/50 border-slate-200 text-slate-500 line-through dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-500 opacity-80'
                                                                : 'bg-white/80 border-slate-200 text-slate-700 shadow-sm dark:bg-dark-800/80 dark:border-slate-600 dark:text-slate-200'
                                                                }`}>
                                                                {displayCustomer}
                                                            </div>
                                                            {relatedCase?.opposingParty && (
                                                                <div className={`text-xs text-slate-500 dark:text-slate-400 pl-1 flex items-center gap-1 leading-none ${isFinished ? 'line-through opacity-70' : ''}`}>
                                                                    <span className="opacity-75">vs</span>
                                                                    <span className="truncate" title={relatedCase.opposingParty}>{relatedCase.opposingParty}</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>
                                                    <td className={`py-1.5 px-4 text-sm font-medium leading-tight max-w-[200px] ${textStyle}`} title={displayCourt}>
                                                        {displayCourt}
                                                    </td>
                                                    <td className={`py-1.5 px-4 text-sm font-medium max-w-[150px] truncate ${textStyle}`} title={displayCity}>
                                                        {displayCity}
                                                    </td>
                                                    <td className="py-1.5 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                                                        <div className="avatar-container flex -space-x-2 justify-center items-center">
                                                            {(d.assignedIds || (d.assignedTo ? [d.assignedTo] : [])).length > 0 ? (() => {
                                                                const ids = d.assignedIds || (d.assignedTo ? [d.assignedTo] : []);
                                                                const displayIds = ids.slice(0, ids.length > 3 ? 2 : 3);
                                                                const remainingCount = ids.length - displayIds.length;

                                                                return (
                                                                    <>
                                                                        {displayIds.map((id, index) => {
                                                                            const member = teamMembers.find(t => t.id === id);
                                                                            if (!member) return <div key={id} className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200"><UserIcon size={12} className="text-slate-300" /></div>;
                                                                            const avatarStyle = isFinished
                                                                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-500 border-slate-300'
                                                                                : `${getAvatarColorStyles(member.avatarColor || 'blue')} border-opacity-30`;

                                                                            return (
                                                                                <div
                                                                                    key={id}
                                                                                    className={`w-7 h-7 rounded-full ${avatarStyle} border flex items-center justify-center text-[10px] font-bold ${isFinished ? 'opacity-50 grayscale' : 'shadow-sm'} relative overflow-hidden z-[${10 - index}]`}
                                                                                    title={member.name}
                                                                                >
                                                                                    {member.photo ? (
                                                                                        <img src={member.photo} className="w-full h-full object-cover" alt={member.name} />
                                                                                    ) : (
                                                                                        getInitials(member.name, member.initials)
                                                                                    )}
                                                                                </div>
                                                                            );
                                                                        })}
                                                                        {remainingCount > 0 && (
                                                                            <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-dark-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-[10px] font-bold text-slate-500 dark:text-slate-400 z-0">
                                                                                +{remainingCount}
                                                                            </div>
                                                                        )}
                                                                    </>
                                                                );
                                                            })() : (
                                                                <UserIcon size={16} className={`mx-auto text-slate-300 dark:text-slate-600 ${isFinished ? 'opacity-30' : ''}`} title="Sem Responsável" />
                                                            )}
                                                        </div>
                                                        <div className="hidden print-initials text-xs">
                                                            {(d.assignedIds || (d.assignedTo ? [d.assignedTo] : [])).map(id => {
                                                                const member = teamMembers.find(t => t.id === id);
                                                                return member ? getInitials(member.name, member.initials) : '';
                                                            }).filter(Boolean).join(', ')}
                                                        </div>
                                                    </td>
                                                    <td
                                                        className="py-1.5 px-2 text-center status-col relative group/status"
                                                        title=""
                                                        onClick={(e) => e.stopPropagation()}
                                                        onDoubleClick={(e) => e.stopPropagation()}
                                                    >
                                                        {(() => {
                                                            const isStatusActionsPinned = rescheduleMenuId === d.id || openStatusMenuId === d.id;
                                                            return (
                                                                <>
                                                                    <div className={`transition-opacity duration-150 ${
                                                                        isStatusActionsPinned
                                                                            ? 'opacity-0 pointer-events-none'
                                                                            : 'group-hover/status:opacity-0 group-hover/status:pointer-events-none'
                                                                    }`}>
                                                                        <StatusDropdown
                                                                            id={d.id}
                                                                            currentStatus={status}
                                                                            onUpdate={(id, s) => updateDeadlineStatus(id, s)}
                                                                        />
                                                                    </div>

                                                                    {/* Quick Actions Bar on Hover over Status Cell */}
                                                                    <div
                                                                        data-reschedule-popover
                                                                        className={`no-print absolute inset-0 flex items-center justify-center transition-opacity duration-150 ${
                                                                            isStatusActionsPinned
                                                                                ? 'opacity-100 pointer-events-auto z-30'
                                                                                : 'opacity-0 pointer-events-none group-hover/status:opacity-100 group-hover/status:pointer-events-auto z-20'
                                                                        }`}
                                                                    >
                                                                        <div className={`inline-flex items-center gap-0.5 px-1 py-1 rounded-lg border shadow-sm ${
                                                                            theme === 'hybrid'
                                                                                ? 'bg-[#202c33] border-[#354751] text-[#e9edef]'
                                                                                : 'bg-white border-slate-200 text-slate-700'
                                                                        }`}>
                                                                            <StatusDropdown
                                                                                id={d.id}
                                                                                currentStatus={status}
                                                                                onUpdate={(id, s) => updateDeadlineStatus(id, s)}
                                                                                compact
                                                                                onOpenChange={(open) => setOpenStatusMenuId(prev => (open ? d.id : prev === d.id ? null : prev))}
                                                                            />

                                                                            <button
                                                                                type="button"
                                                                                onClick={(e) => {
                                                                                    const nextId = rescheduleMenuId === d.id ? null : d.id;
                                                                                    if (!nextId) {
                                                                                        setRescheduleMenuId(null);
                                                                                        setRescheduleAnchor(null);
                                                                                        return;
                                                                                    }
                                                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                                                    const popoverWidth = 256;
                                                                                    const estimatedHeight = 265;
                                                                                    const openUpward = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
                                                                                    const left = Math.min(
                                                                                        window.innerWidth - popoverWidth - 12,
                                                                                        Math.max(12, Math.round(rect.right - popoverWidth))
                                                                                    );
                                                                                    setRescheduleAnchor(
                                                                                        openUpward
                                                                                            ? { bottom: window.innerHeight - rect.top + 6, left }
                                                                                            : { top: rect.bottom + 6, left }
                                                                                    );
                                                                                    setRescheduleMenuId(nextId);
                                                                                    setCustomRescheduleDate(d.dueDate < todayStr ? todayStr : d.dueDate);
                                                                                }}
                                                                                title="Reagendar em 1 clique"
                                                                                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                                                                    rescheduleMenuId === d.id
                                                                                        ? (theme === 'hybrid' ? 'bg-[#00a884] text-white' : 'bg-blue-600 text-white')
                                                                                        : (theme === 'hybrid' ? 'text-amber-300 hover:bg-[#354751]' : 'text-blue-600 hover:bg-blue-50')
                                                                                }`}
                                                                            >
                                                                                <CalendarClock size={14} />
                                                                            </button>

                                                                            {d.caseId && relatedCase && (
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setPendingAction(`editCase:${d.caseId}`)}
                                                                                    title={`Abrir processo ${relatedCase.number}`}
                                                                                    className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                                                                        theme === 'hybrid'
                                                                                            ? 'text-[#aebac1] hover:bg-[#354751] hover:text-white'
                                                                                            : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                                                                                    }`}
                                                                                >
                                                                                    <Briefcase size={14} />
                                                                                </button>
                                                                            )}

                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleEditClick(d)}
                                                                                title="Editar prazo"
                                                                                className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors ${
                                                                                    theme === 'hybrid'
                                                                                        ? 'text-[#aebac1] hover:bg-[#354751] hover:text-white'
                                                                                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                                                                                }`}
                                                                            >
                                                                                <Edit size={14} />
                                                                            </button>
                                                                        </div>
                                                                    </div>

                                                                    {rescheduleMenuId === d.id && rescheduleAnchor && createPortal(
                                                                        (() => {
                                                                            const opts = getRescheduleOptions(d);
                                                                            return (
                                                                                <div
                                                                                    data-reschedule-popover
                                                                                    onClick={e => e.stopPropagation()}
                                                                                    onDoubleClick={e => e.stopPropagation()}
                                                                                    style={{
                                                                                        position: 'fixed',
                                                                                        top: rescheduleAnchor.top,
                                                                                        bottom: rescheduleAnchor.bottom,
                                                                                        left: rescheduleAnchor.left,
                                                                                        zIndex: 9999,
                                                                                    }}
                                                                                    className={`no-print w-64 p-3 rounded-xl border shadow-2xl animate-scale-in text-left ${
                                                                                        theme === 'hybrid'
                                                                                            ? 'bg-[#2a3942] border-[#354751] text-[#e9edef]'
                                                                                            : 'bg-white border-slate-200 text-slate-800'
                                                                                    }`}
                                                                                >
                                                                                    <div className="flex items-center justify-between mb-2">
                                                                                        <span className={`text-[10px] font-bold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-400'}`}>
                                                                                            Base: {formatDate(opts.baseDateStr)}
                                                                                        </span>
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => {
                                                                                                setRescheduleMenuId(null);
                                                                                                setRescheduleAnchor(null);
                                                                                            }}
                                                                                            className="text-slate-400 hover:text-slate-600 p-0.5"
                                                                                        >
                                                                                            <X size={12} />
                                                                                        </button>
                                                                                    </div>

                                                                                    <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${theme === 'hybrid' ? 'text-[#00a884]' : 'text-blue-600'}`}>
                                                                                        Acompanhamento (dia útil)
                                                                                    </p>
                                                                                    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                                                                                        {opts.followUp.map(opt => (
                                                                                            <button
                                                                                                key={opt.label}
                                                                                                type="button"
                                                                                                onClick={() => applyQuickReschedule(d, opt.targetDate, opt.baseDateStr, opt.daysCount, opt.mode)}
                                                                                                className={`py-1.5 px-1 rounded-lg border text-center transition-colors ${
                                                                                                    theme === 'hybrid'
                                                                                                        ? 'bg-[#202c33] border-[#354751] hover:border-[#00a884] hover:bg-[#354751]'
                                                                                                        : 'bg-slate-50 border-slate-200 hover:bg-blue-50 hover:border-blue-300'
                                                                                                }`}
                                                                                            >
                                                                                                <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                                                                                                <div className={`text-[10px] font-mono mt-0.5 ${theme === 'hybrid' ? 'text-[#00a884]' : 'text-blue-600'}`}>{opt.shortDate}</div>
                                                                                            </button>
                                                                                        ))}
                                                                                    </div>

                                                                                    <p className={`text-[10px] font-bold uppercase tracking-wider mb-1 ${theme === 'hybrid' ? 'text-amber-300' : 'text-amber-600'}`}>
                                                                                        Contagem CPC (úteis)
                                                                                    </p>
                                                                                    <div className="grid grid-cols-3 gap-1.5 mb-2.5">
                                                                                        {opts.cpc.map(opt => (
                                                                                            <button
                                                                                                key={opt.label}
                                                                                                type="button"
                                                                                                onClick={() => applyQuickReschedule(d, opt.targetDate, opt.baseDateStr, opt.daysCount, opt.mode)}
                                                                                                className={`py-1.5 px-1 rounded-lg border text-center transition-colors ${
                                                                                                    theme === 'hybrid'
                                                                                                        ? 'bg-[#202c33] border-[#354751] hover:border-amber-400 hover:bg-[#354751]'
                                                                                                        : 'bg-slate-50 border-slate-200 hover:bg-amber-50 hover:border-amber-300'
                                                                                                }`}
                                                                                            >
                                                                                                <div className="text-[11px] font-bold leading-tight">{opt.label}</div>
                                                                                                <div className={`text-[10px] font-mono mt-0.5 ${theme === 'hybrid' ? 'text-amber-300' : 'text-amber-700'}`}>{opt.shortDate}</div>
                                                                                            </button>
                                                                                        ))}
                                                                                    </div>

                                                                                    <div className={`pt-2 border-t flex items-center gap-1.5 ${theme === 'hybrid' ? 'border-[#354751]' : 'border-slate-100'}`}>
                                                                                        <input
                                                                                            type="date"
                                                                                            value={customRescheduleDate}
                                                                                            onChange={e => setCustomRescheduleDate(e.target.value)}
                                                                                            className={`flex-1 min-w-0 px-2 py-1 rounded-md border text-xs outline-none ${
                                                                                                theme === 'hybrid'
                                                                                                    ? 'bg-[#202c33] border-[#354751] text-[#e9edef]'
                                                                                                    : 'bg-slate-50 border-slate-200 text-slate-800'
                                                                                            }`}
                                                                                        />
                                                                                        <button
                                                                                            type="button"
                                                                                            onClick={() => applyQuickReschedule(d, customRescheduleDate, customRescheduleDate, 0, 'business')}
                                                                                            disabled={!customRescheduleDate}
                                                                                            className={`px-2.5 py-1 rounded-md text-xs font-bold text-white disabled:opacity-40 ${
                                                                                                theme === 'hybrid' ? 'bg-[#00a884] hover:bg-[#008f6f]' : 'bg-blue-600 hover:bg-blue-700'
                                                                                            }`}
                                                                                        >
                                                                                            OK
                                                                                        </button>
                                                                                    </div>
                                                                                </div>
                                                                            );
                                                                        })(),
                                                                        document.body
                                                                    )}
                                                                </>
                                                            );
                                                        })()}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </React.Fragment>
                                );
                            })}
                            {dates.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="p-8 text-center text-slate-400 bg-white dark:bg-dark-900 text-lg">
                                        {searchTerm || filterStartDate ? 'Nenhum prazo encontrado para os filtros atuais.' : 'Nenhum prazo pendente.'}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="md:hidden flex flex-col gap-6 pb-20 no-print">
                    {dates.map(dateStr => {
                        const groupItems = groupedDeadlines[dateStr];
                        let formattedDate = dateStr;
                        let weekday = '';
                        let isToday = dateStr === todayStr;
                        const isPast = dateStr < todayStr;
                        const hasPending = groupItems.some(d => getStatus(d) === 'Pending');
                        const isDelayed = isPast && hasPending;

                        const parts = dateStr.split('-');
                        if (parts.length === 3) {
                            const [y, m, d] = parts.map(Number);
                            const dateObj = new Date(y, m - 1, d);
                            if (!isNaN(dateObj.getTime())) {
                                weekday = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
                                formattedDate = dateObj.toLocaleDateString('pt-BR');
                            }
                        }

                        return (
                            <div key={dateStr} className={`${!isToday ? 'border-t-4 border-slate-800 dark:border-slate-500 pt-4 mt-4' : ''}`}>
                                <div className={`px-4 py-2 mb-2 rounded-lg shadow-sm flex items-center justify-between
                                    ${isToday ? 'bg-amber-400 text-slate-900 border-b-2 border-amber-500' : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'}
                                `}>
                                    <div className={`font-bold ${isToday ? 'text-lg' : ''}`}>{formattedDate} <span className="text-sm font-normal opacity-80 capitalize ml-1">{weekday}</span></div>
                                    {isToday && <span className="bg-slate-900 text-amber-400 text-xs px-2 py-0.5 rounded font-bold uppercase animate-pulse">HOJE</span>}
                                    {isDelayed && (
                                    <div className="flex flex-col sm:flex-row items-end sm:items-center gap-1.5">
                                        <span className="bg-rose-600 text-white dark:bg-rose-500/20 dark:text-rose-400 dark:border dark:border-rose-500/30 text-xs px-2 py-0.5 rounded font-bold uppercase">
                                            ATRASADO
                                        </span>
                                        <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                                            Reagende, cumpra ou cancele a atividade.
                                        </span>
                                    </div>
                                )}
                                </div>

                                <div className="space-y-3">
                                    {groupItems.map(d => {
                                        const relatedCase = getCaseDetails(d.caseId);
                                        const status = getStatus(d);
                                        const isFinished = status === 'Done' || status === 'Canceled';
                                        const textStyle = isFinished ? 'line-through text-slate-500 dark:text-slate-500 opacity-80' : '';
                                        const displayCustomer = relatedCase?.clientName || d.customerName || 'Sem Cliente';
                                        const displayCourt = relatedCase?.court || d.court || '-';
                                        const displayCity = relatedCase ? `${relatedCase.city}-${relatedCase.uf}` : d.city && d.uf ? `${d.city}-${d.uf}` : '';

                                        return (
                                            <div key={d.id} onClick={() => setSelectedDeadlineId(d.id)} onDoubleClick={() => handleEditClick(d)} className={`bg-white dark:bg-dark-800 p-5 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 relative active:scale-[0.99] transition-transform ${isToday ? 'border-amber-200 bg-amber-50/50' : ''}`} title="Toque para detalhes • Toque duplo para editar">
                                                <div className="flex justify-between items-start mb-3">
                                                    <div className={`bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded text-xs font-mono font-bold text-slate-600 dark:text-slate-300 ${textStyle}`}>
                                                        {(d.startTime || '09:00').substring(0, 5)}
                                                    </div>
                                                    <div className="relative z-10" onClick={(e) => e.stopPropagation()}>
                                                        <StatusDropdown
                                                            id={d.id}
                                                            currentStatus={status}
                                                            onUpdate={(id, s) => updateDeadlineStatus(id, s)}
                                                        />
                                                    </div>
                                                </div>
                                                <h3 className={`font-bold mb-2 text-lg leading-tight text-slate-900 dark:text-white ${textStyle}`}>{d.title}</h3>
                                                {relatedCase && (
                                                    <div className="flex flex-col gap-1 mb-3">
                                                        <div className="bg-slate-50 dark:bg-dark-900 border border-slate-100 dark:border-slate-700 rounded-lg px-2 py-1 w-fit">
                                                            <div className="flex items-center gap-1.5">
                                                                <p className={`text-xs font-bold text-slate-700 dark:text-slate-300 ${textStyle}`}>{relatedCase.number}</p>
                                                                <button
                                                                    onClick={(e) => handleCopy(e, relatedCase.number, d.id + '-mobile')}
                                                                    className={`group relative shrink-0 flex items-center justify-center rounded transition-all w-6 h-6 ${copiedId === d.id + '-mobile' ? 'text-green-500 opacity-100 bg-green-500/10' : theme === 'hybrid' ? 'text-[#aebac1] opacity-80 hover:opacity-100 hover:text-[#e9edef]' : 'text-slate-400 opacity-80 hover:opacity-100 hover:text-slate-700'}`}
                                                                    title="Copiar número"
                                                                >
                                                                    {copiedId === d.id + '-mobile' ? (
                                                                        <Check size={14} strokeWidth={3} />
                                                                    ) : (
                                                                        <Copy size={14} />
                                                                    )}
                                                                </button>
                                                            </div>
                                                        </div>
                                                        {(relatedCase.tribunal || relatedCase.area) && (
                                                            <p className="text-[10px] text-slate-500 dark:text-slate-400 pl-1">
                                                                {relatedCase.tribunal && <span>{relatedCase.tribunal} {relatedCase.area && '- '}</span>}
                                                                {relatedCase.area}
                                                            </p>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="text-sm text-slate-600 dark:text-slate-400 flex flex-col gap-1">
                                                    <div className="flex flex-col gap-0.5">
                                                        <div className={`font-medium bg-slate-50 dark:bg-dark-900 p-1.5 rounded-lg border border-slate-100 dark:border-slate-700 inline-block w-fit ${textStyle}`}>{displayCustomer}</div>
                                                        {relatedCase?.opposingParty && (
                                                            <div className={`text-xs text-slate-500 dark:text-slate-400 pl-1 flex items-center gap-1 ${isFinished ? 'line-through opacity-70' : ''}`}>
                                                                <span className="opacity-75">vs</span>
                                                                <span className="truncate">{relatedCase.opposingParty}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <span className={`${textStyle}`}>{displayCourt} {displayCity && `• ${displayCity}`}</span>
                                                </div>

                                                {/* Assigned User + Mobile Quick Actions */}
                                                <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2" onClick={(e) => e.stopPropagation()} data-reschedule-popover>
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <span className="text-xs text-slate-500 font-medium whitespace-nowrap">Resps:</span>
                                                            <div className="flex -space-x-1.5 items-center">
                                                                {(d.assignedIds || (d.assignedTo ? [d.assignedTo] : [])).length > 0 ? (() => {
                                                                    const ids = d.assignedIds || (d.assignedTo ? [d.assignedTo] : []);
                                                                    const displayIds = ids.slice(0, 3);
                                                                    const remainingCount = ids.length - displayIds.length;

                                                                    return (
                                                                        <>
                                                                            {displayIds.map((id, index) => {
                                                                                const member = teamMembers.find(t => t.id === id);
                                                                                if (!member) return <div key={id} className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200"><UserIcon size={10} className="text-slate-300" /></div>;
                                                                                return (
                                                                                    <div
                                                                                        key={id}
                                                                                        className={`w-5 h-5 rounded-full ${getAvatarColorStyles(member.avatarColor || 'blue')} border-opacity-30 text-primary-700 dark:text-primary-300 flex items-center justify-center text-[7px] font-bold ring-1 ring-primary-200 dark:ring-primary-800 ${isFinished ? 'opacity-50 grayscale' : ''} relative overflow-hidden z-[${10 - index}]`}
                                                                                        title={member.name}
                                                                                    >
                                                                                        {member.photo ? (
                                                                                            <img src={member.photo} className="w-full h-full object-cover" alt={member.name} />
                                                                                        ) : (
                                                                                            getInitials(member.name, member.initials)
                                                                                        )}
                                                                                    </div>
                                                                                );
                                                                            })}
                                                                            {remainingCount > 0 && (
                                                                                <div className="w-5 h-5 rounded-full bg-slate-100 dark:bg-dark-700 border border-slate-200 dark:border-slate-600 flex items-center justify-center text-[7px] font-bold text-slate-500 dark:text-slate-400 z-0">
                                                                                    +{remainingCount}
                                                                                </div>
                                                                            )}
                                                                        </>
                                                                    );
                                                                })() : (
                                                                    <div className="flex items-center gap-1.5 opacity-50">
                                                                        <UserIcon size={14} className="text-slate-400" />
                                                                        <span className="text-[10px] text-slate-400 font-medium italic">Não Atribuído</span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1 shrink-0">
                                                            {status === 'Pending' && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => updateDeadlineStatus(d.id, 'Done')}
                                                                    title="Concluir"
                                                                    className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                                                >
                                                                    <Check size={14} strokeWidth={2.5} />
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    const key = `${d.id}-mobile`;
                                                                    const nextId = rescheduleMenuId === key ? null : key;
                                                                    setRescheduleMenuId(nextId);
                                                                    if (nextId) {
                                                                        setCustomRescheduleDate(d.dueDate < todayStr ? todayStr : d.dueDate);
                                                                    }
                                                                }}
                                                                title="Reagendar"
                                                                className={`p-1.5 rounded-lg ${
                                                                    rescheduleMenuId === `${d.id}-mobile`
                                                                        ? 'bg-blue-600 text-white'
                                                                        : 'bg-blue-50 text-blue-600 hover:bg-blue-100'
                                                                }`}
                                                            >
                                                                <CalendarClock size={14} />
                                                            </button>
                                                            {d.caseId && relatedCase && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPendingAction(`editCase:${d.caseId}`)}
                                                                    title="Abrir processo"
                                                                    className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                                >
                                                                    <Briefcase size={14} />
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => handleEditClick(d)}
                                                                title="Editar prazo"
                                                                className="p-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200"
                                                            >
                                                                <Edit size={14} />
                                                            </button>
                                                        </div>
                                                    </div>

                                                    {rescheduleMenuId === `${d.id}-mobile` && (() => {
                                                        const opts = getRescheduleOptions(d);
                                                        return (
                                                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 animate-fade-in">
                                                                <div className="grid grid-cols-3 gap-1.5">
                                                                    {[...opts.followUp, ...opts.cpc].map(opt => (
                                                                        <button
                                                                            key={opt.label}
                                                                            type="button"
                                                                            onClick={() => applyQuickReschedule(d, opt.targetDate, opt.baseDateStr, opt.daysCount, opt.mode)}
                                                                            className="py-1.5 px-1 rounded-lg bg-white border border-slate-200 text-center"
                                                                        >
                                                                            <div className="text-[11px] font-bold text-slate-800">{opt.label}</div>
                                                                            <div className="text-[10px] font-mono text-blue-600">{opt.shortDate}</div>
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <input
                                                                        type="date"
                                                                        value={customRescheduleDate}
                                                                        onChange={e => setCustomRescheduleDate(e.target.value)}
                                                                        className="flex-1 min-w-0 px-2 py-1 rounded-md border border-slate-200 bg-white text-xs text-slate-800"
                                                                    />
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => applyQuickReschedule(d, customRescheduleDate, customRescheduleDate, 0, 'business')}
                                                                        disabled={!customRescheduleDate}
                                                                        className="px-2.5 py-1 rounded-md text-xs font-bold bg-blue-600 text-white disabled:opacity-40"
                                                                    >
                                                                        OK
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        );
                                                    })()}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* New/Edit Deadline Modal */}
                {(editingDeadline || showCalculator) && (
                    <CalculatorModal
                        onClose={() => {
                            setEditingDeadline(null);
                            setShowCalculator(false);
                            setPendingProcessNumber(null);
                        }}
                        onSave={handleSaveDeadline}
                        holidays={holidays}
                        initialData={editingDeadline || (pendingProcessNumber ? { processNumber: pendingProcessNumber } : undefined)}
                        isEditing={!!editingDeadline}
                        cases={cases}
                        onDelete={deleteDeadline}
                        currentUser={currentUser}
                        teamMembers={teamMembers}
                    />
                )}

                {/* Print Modal */}
                {showPrintModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[200] flex items-center justify-center animate-fade-in p-4">
                        <div className="bg-white dark:bg-dark-800 rounded-2xl p-6 md:p-8 w-full max-w-md shadow-2xl border border-slate-200 dark:border-slate-700">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="p-3 bg-primary-50 dark:bg-primary-900/20 rounded-xl">
                                    <Printer size={24} className="text-primary-600 dark:text-primary-400" />
                                </div>
                                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Imprimir Relatório</h2>
                            </div>

                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Data Inicial</label>
                                    <input
                                        type="date"
                                        value={printRange.start}
                                        onChange={e => setPrintRange({ ...printRange, start: e.target.value })}
                                        className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-primary-500 text-slate-700 dark:text-white"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5">Data Final</label>
                                    <input
                                        type="date"
                                        value={printRange.end}
                                        onChange={e => setPrintRange({ ...printRange, end: e.target.value })}
                                        className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none focus:ring-2 focus:ring-primary-500 text-slate-700 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="flex gap-3 mt-8">
                                <button
                                    onClick={() => setShowPrintModal(false)}
                                    className="flex-1 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-50 dark:hover:bg-dark-700 transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    onClick={handlePrint}
                                    className="flex-1 px-4 py-2.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white font-medium shadow-lg shadow-primary-500/20 transition-all"
                                >
                                    Imprimir
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                <style dangerouslySetInnerHTML={{
                    __html: `
                @media print {
                    @page {
                        margin: 1cm 1.5cm;
                        size: A4 portrait;
                        @bottom-right {
                            content: "Página " counter(page) " de " counter(pages);
                            font-size: 8pt;
                        }
                    }
                    .no-print { display: none !important; }
                    .print-only { display: block !important; }
                    body { background: white !important; color: #000 !important; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif !important; }
                    .main-content { margin: 0 !important; padding: 0 !important; width: 100% !important; }

                    /* List Style Print */
                    .print-report-container { width: 100%; color: #000; }
                    .print-date-section { margin-top: 20px; page-break-inside: avoid; }
                    .print-date-header {
                        border-bottom: 2px solid #000;
                        padding-bottom: 4px;
                        margin-bottom: 15px;
                        display: flex;
                        gap: 15px;
                        align-items: baseline;
                    }
                    .print-date-text { font-size: 14pt; font-weight: bold; }
                    .print-weekday-text { font-size: 11pt; color: #000; text-transform: capitalize; }

                    .print-deadline-row {
                        display: grid;
                        grid-template-columns: 80px 1fr 200px;
                        gap: 20px;
                        padding-bottom: 12px;
                        margin-bottom: 12px;
                        border-bottom: 0.5px solid #eee;
                        page-break-inside: avoid;
                        align-items: start;
                    }
                    .print-deadline-row:last-child {
                        border-bottom: none;
                    }
                    .print-time { font-size: 10pt; font-style: italic; font-weight: bold; }
                    .print-description-col { display: flex; flex-col; gap: 2px; }
                    .print-title { font-size: 10pt; font-weight: bold; line-height: 1.2; }
                    .print-location { font-size: 9pt; line-height: 1.2; }
                    .print-process-col { text-align: right; display: flex; flex-direction: column; gap: 2px; }
                    .print-process-number { font-size: 10pt; font-weight: bold; }
                    .print-folder-number { font-size: 9pt; }

                    * { color: #000 !important; text-shadow: none !important; box-shadow: none !important; }
                }
                .print-only { display: none; }
            `}} />

                {/* Print Only Header */}
                <div className="print-only mb-6">
                    <h1 className="text-3xl font-bold">Escritório de Advocacia</h1>

                    <div className="print-report-container mt-8">
                        {dates.map((dateStr) => {
                            const groupItems = groupedDeadlines[dateStr];
                            const parts = dateStr.split('-');
                            let formattedDate = dateStr;
                            let weekday = '';

                            if (parts.length === 3) {
                                const [y, m, d] = parts.map(Number);
                                const dateObj = new Date(y, m - 1, d);
                                if (!isNaN(dateObj.getTime())) {
                                    weekday = dateObj.toLocaleDateString('pt-BR', { weekday: 'long' });
                                    formattedDate = dateObj.toLocaleDateString('pt-BR');
                                }
                            }

                            return (
                                <div key={dateStr} className="print-date-section">
                                    <div className="print-date-header">
                                        <span className="print-date-text">{formattedDate}</span>
                                        <span className="print-weekday-text capitalize">{weekday}</span>
                                    </div>

                                    {groupItems.map(d => {
                                        const relatedCase = getCaseDetails(d.caseId);
                                        const displayTitle = d.title;
                                        const displayCustomer = relatedCase?.clientName || d.customerName || '';
                                        const displayCourt = relatedCase?.court || d.court || '';
                                        const displayCity = relatedCase ? `${relatedCase.city}-${relatedCase.uf}` : d.city && d.uf ? `${d.city}-${d.uf}` : '';
                                        const displayProcess = relatedCase?.number || '';
                                        const displayFolder = relatedCase?.folderNumber ? `(Pasta nº ${relatedCase.folderNumber})` : (relatedCase ? '(Pasta nº sem pasta)' : '');

                                        return (
                                            <div key={d.id} className="print-deadline-row">
                                                <div className="print-time">{(d.startTime || '09:00').substring(0, 5)}</div>

                                                <div className="print-description-col">
                                                    <div className="print-title">{displayTitle}{displayCustomer ? `: ${displayCustomer}` : ''}</div>
                                                    <div className="print-location">{displayCourt}{displayCity ? ` de ${displayCity}` : ''}</div>
                                                </div>

                                                <div className="print-process-col">
                                                    <div className="print-process-number">{displayProcess}</div>
                                                    <div className="print-folder-number">{displayFolder}</div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            );
                        })}
                    </div>

                    <div className="mt-10 pt-4 border-t border-black text-[10px]">
                        Impresso em: {new Date().toLocaleString('pt-BR')}
                    </div>
                </div>
            </div>

            {/* Quick Side Drawer (1-click on row) */}
            {(() => {
                const selectedDeadline = selectedDeadlineId
                    ? deadlines.find(item => item.id === selectedDeadlineId) || null
                    : null;
                const selectedCase = selectedDeadline?.caseId
                    ? cases.find(c => c.id === selectedDeadline.caseId)
                    : undefined;
                const targetClientName = normalizeText(
                    selectedCase?.clientName || selectedDeadline?.customerName || ''
                );
                const selectedClient = selectedCase?.clientId
                    ? clients.find(cl => cl.id === selectedCase.clientId)
                    : targetClientName
                        ? clients.find(cl => normalizeText(cl.name) === targetClientName)
                        : undefined;

                return (
                    <DeadlineQuickDrawer
                        deadline={selectedDeadline}
                        relatedCase={selectedCase}
                        relatedClient={selectedClient}
                        teamMembers={teamMembers}
                        holidays={holidays}
                        todayStr={todayStr}
                        theme={theme}
                        onClose={() => setSelectedDeadlineId(null)}
                        onEditDeadline={(d) => handleEditClick(d)}
                        onUpdateStatus={(id, s) => updateDeadlineStatus(id, s)}
                        onQuickReschedule={applyQuickReschedule}
                        onOpenCase={(caseId) => {
                            setSelectedDeadlineId(null);
                            setPendingAction(`editCase:${caseId}`);
                        }}
                        onOpenClient={(clientId) => {
                            setSelectedDeadlineId(null);
                            setPendingAction(`viewClient:${clientId}`);
                        }}
                        onAddOccurrence={handleQuickAddOccurrence}
                    />
                );
            })()}
        </div>
    );
};
