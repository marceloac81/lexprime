import React from 'react';
import { Menu, Search } from './Icons';
import { useStore } from '../context/Store';

interface NavbarProps {
    onMenuClick: () => void;
    onSearchClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onMenuClick, onSearchClick }) => {
    const { theme } = useStore();
    return (
        <div className={`md:hidden fixed top-0 left-0 right-0 h-12 border-b px-3.5 flex items-center justify-between z-[100] no-print transition-colors backdrop-blur-md ${theme === 'hybrid'
            ? 'bg-[#111b21]/95 border-[#202c33]'
            : 'bg-white/95 dark:bg-dark-900/95 border-slate-200/80 dark:border-slate-800'
            }`}>
            <div className="flex items-center gap-2.5">
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-white ${theme === 'hybrid' ? 'bg-[#00a884]' : 'bg-primary-600'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                    </svg>
                </div>
                <span className={`font-bold text-base tracking-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Advocacia</span>
            </div>
            <div className="flex items-center gap-1">
                {onSearchClick && (
                    <button
                        type="button"
                        onClick={onSearchClick}
                        title="Busca global"
                        className={`p-1.5 rounded-lg transition-colors ${theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33] hover:text-[#e9edef]' : 'text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-800'}`}
                    >
                        <Search size={19} />
                    </button>
                )}
                <button
                    type="button"
                    onClick={onMenuClick}
                    title="Abrir menu"
                    className={`p-1.5 rounded-lg transition-colors ${theme === 'hybrid' ? 'text-[#e9edef] hover:bg-[#202c33]' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-dark-800'}`}
                >
                    <Menu size={21} />
                </button>
            </div>
        </div>
    );
};
