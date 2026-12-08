
import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertCircle, X, Loader2, ChevronDown } from './Icons';

export type Status = 'Pending' | 'Done' | 'Canceled';

interface StatusDropdownProps {
    id: string;
    currentStatus: Status;
    onUpdate: (id: string, status: Status) => void;
    compact?: boolean;
    onOpenChange?: (isOpen: boolean) => void;
}

// 2. Hook de Mutação Simulado
const useUpdateStatus = (onUpdate: (id: string, status: Status) => void) => {
    const [isPending, setIsPending] = useState(false);

    const mutate = (id: string, status: Status) => {
        setIsPending(true);
        // Simula delay de rede/API
        setTimeout(() => {
            onUpdate(id, status);
            setIsPending(false);
            console.log(`Status atualizado para: ${status}`); // onSuccess simulation
        }, 500);
    };

    return { mutate, isPending };
};

// 3. Componente StatusDropdown
export const StatusDropdown: React.FC<StatusDropdownProps> = ({ id, currentStatus, onUpdate, compact = false, onOpenChange }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({ top: 0, left: 0 });
    const { mutate, isPending } = useUpdateStatus(onUpdate);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const setOpenState = (next: boolean) => {
        setIsOpen(next);
        onOpenChange?.(next);
    };

    // Atualiza coordenadas ao abrir (fixed na viewport com flip automático)
    useLayoutEffect(() => {
        if (isOpen && dropdownRef.current) {
            const rect = dropdownRef.current.getBoundingClientRect();
            const menuWidth = 160; // w-40
            const estimatedHeight = 148;
            const openUpward = window.innerHeight - rect.bottom < estimatedHeight && rect.top > estimatedHeight;
            const left = Math.min(
                window.innerWidth - menuWidth - 12,
                Math.max(12, Math.round(rect.left + rect.width / 2 - menuWidth / 2))
            );
            setCoords(
                openUpward
                    ? { bottom: window.innerHeight - rect.top + 6, left }
                    : { top: rect.bottom + 6, left }
            );
        }
    }, [isOpen]);

    // Fecha ao clicar fora, dar scroll ou redimensionar
    useEffect(() => {
        const handleOutsideClick = (event: Event) => {
            const target = event.target as Node;
            const clickedInsideTrigger = dropdownRef.current?.contains(target);
            const clickedInsideMenu = menuRef.current?.contains(target);

            if (!clickedInsideTrigger && !clickedInsideMenu) {
                setOpenState(false);
            }
        };

        const handleResize = () => setOpenState(false);

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpenState(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleOutsideClick);
            window.addEventListener('scroll', handleOutsideClick, true);
            window.addEventListener('resize', handleResize);
            document.addEventListener('keydown', handleKeyDown);
        }

        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            window.removeEventListener('scroll', handleOutsideClick, true);
            window.removeEventListener('resize', handleResize);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen]);

    const handleSelect = (e: React.MouseEvent, status: Status) => {
        e.preventDefault();
        e.stopPropagation();
        if (status !== currentStatus) {
            mutate(id, status);
        }
        setOpenState(false);
    };

    const handleToggle = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setOpenState(!isOpen);
    };

    const getStatusConfig = (s: Status) => {
        switch (s) {
            case 'Done':
                return {
                    label: 'Concluído',
                    icon: CheckCircle2,
                    color: 'bg-blue-100 text-blue-700 border-blue-200 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800/50',
                    iconColor: 'text-blue-600 dark:text-blue-400'
                };
            case 'Canceled':
                return {
                    label: 'Cancelado',
                    icon: X,
                    color: 'bg-rose-100 text-rose-700 border-rose-200 hover:bg-rose-200 dark:bg-rose-900/30 dark:text-rose-400 dark:border-rose-800/50',
                    iconColor: 'text-rose-600 dark:text-rose-400'
                };
            default:
                return {
                    label: 'Pendente',
                    icon: AlertCircle,
                    color: 'bg-amber-100 text-amber-700 border-amber-200 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800/50',
                    iconColor: 'text-amber-600 dark:text-amber-400'
                };
        }
    };

    const currentConfig = getStatusConfig(currentStatus);
    const CurrentIcon = currentConfig.icon;

    return (
        <div className="relative inline-block text-left" ref={dropdownRef}>
            <button
                type="button"
                onClick={handleToggle}
                disabled={isPending}
                title={`Alterar status (${currentConfig.label})`}
                className={compact
                    ? `inline-flex items-center justify-center gap-0.5 h-6 2xl:h-7 px-1 2xl:px-1.5 rounded-md text-xs font-bold border transition-all whitespace-nowrap outline-none ${currentConfig.color} ${isPending ? 'opacity-70 cursor-wait' : 'active:scale-95'}`
                    : `inline-flex items-center gap-1 2xl:gap-1.5 px-2.5 2xl:px-3 py-1.5 2xl:py-2 rounded-full text-xs font-bold border transition-all shadow-sm whitespace-nowrap outline-none focus:ring-2 focus:ring-offset-1 focus:ring-slate-400 ${currentConfig.color} ${isPending ? 'opacity-70 cursor-wait' : 'active:scale-95'}`
                }
            >
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <CurrentIcon size={14} />}
                {!compact && currentConfig.label}
                {!isPending && <ChevronDown size={compact ? 11 : 12} className={compact ? 'opacity-70' : 'opacity-50 ml-0.5'} />}
            </button>

            {isOpen && createPortal(
                <div
                    ref={menuRef}
                    className="fixed w-40 bg-white dark:bg-slate-800 rounded-xl shadow-2xl border border-slate-200 dark:border-slate-700/50 z-[9999] animate-fade-in overflow-hidden"
                    style={{
                        top: coords.top,
                        bottom: coords.bottom,
                        left: coords.left,
                    }}
                    onClick={(e) => e.stopPropagation()}
                    onDoubleClick={(e) => e.stopPropagation()}
                >
                    <div className="p-1.5 flex flex-col gap-0.5">
                        {(['Pending', 'Done', 'Canceled'] as Status[]).map((status) => {
                            const config = getStatusConfig(status);
                            const Icon = config.icon;
                            const isSelected = currentStatus === status;

                            return (
                                <button
                                    key={status}
                                    onClick={(e) => handleSelect(e, status)}
                                    className={`w-full text-left px-3 py-2.5 text-xs font-bold rounded-lg flex items-center gap-2 transition-colors
                                        ${isSelected ? 'bg-slate-100 dark:bg-slate-700/60' : 'hover:bg-slate-50 dark:hover:bg-slate-700/40'}
                                        ${config.iconColor}
                                    `}
                                >
                                    <Icon size={14} />
                                    {config.label}
                                    {isSelected && <span className="ml-auto w-1.5 h-1.5 rounded-full bg-current" />}
                                </button>
                            );
                        })}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};
