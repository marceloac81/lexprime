
import React, { useState, useEffect, useRef } from 'react';
import { useStore } from '../context/Store';
import { Search, Plus, Mail, Phone, FileText, X, Edit, Briefcase, CalendarIcon, List, LayoutGrid, MessageCircle, ChevronRight, Filter, MapPin, Tag, User, Globe, Trash2, Shield, DollarSign, ExternalLink, Building2, ScrollText, Cpu, CheckCircle2, Copy, Check, AlertCircle, RotateCcw } from '../components/Icons';
import { motion, AnimatePresence } from 'framer-motion';
import { Client } from '../types';
import { normalizeText, isSuspiciouslyAllCaps } from '../utils/textUtils';
import { Pagination } from '../components/Pagination';
import { PowerOfAttorneyModal } from '../components/PowerOfAttorneyModal';
import { FeeContractModal } from '../components/FeeContractModal';

// Helper: Convert to Title Case
const toTitleCase = (str: string) => {
    if (!str) return '';
    const prepositions = ['da', 'de', 'do', 'dos', 'das', 'e'];
    return str.toLowerCase().split(' ').map((word, index) => {
        if (index > 0 && prepositions.includes(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1);
    }).join(' ');
};

// Mascaras
const maskCPF = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d{1,2})/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1');
};

const maskCNPJ = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1');
};

const maskPhone = (value: string) => {
    let v = value.replace(/\D/g, "");
    if (v.length > 11) v = v.slice(0, 11);

    if (v.length > 10) {
        return v.replace(/^(\d{2})(\d{5})(\d{4}).*/, "($1) $2-$3");
    } else if (v.length > 6) {
        return v.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, "($1) $2-$3");
    } else if (v.length > 2) {
        return v.replace(/^(\d{2})(\d{0,5}).*/, "($1) $2");
    } else {
        if (v.length === 0) return "";
        return v.replace(/^(\d*)/, "($1");
    }
};

const maskCEP = (value: string) => {
    return value
        .replace(/\D/g, '')
        .replace(/(\d{5})(\d)/, '$1-$2')
        .replace(/(-\d{3})\d+?$/, '$1');
};

const removeMask = (value: string) => value.replace(/\D/g, '');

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

const DecodingText = ({ text }: { text: string }) => {
    const [displayText, setDisplayText] = useState('');
    const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_';

    useEffect(() => {
        let iterations = 0;
        const interval = setInterval(() => {
            setDisplayText(prev => 
                text.split('')
                    .map((char, index) => {
                        if (index < iterations) return text[index];
                        return characters[Math.floor(Math.random() * characters.length)];
                    })
                    .join('')
            );
            if (iterations >= text.length) clearInterval(interval);
            iterations += 1/3;
        }, 30);
        return () => clearInterval(interval);
    }, [text]);

    return <span>{displayText}</span>;
};

export const Clients: React.FC = () => {
    const { theme, clients, addClient, updateClient, deleteClient, clearClients, addNotification, teamMembers, cases, pendingAction, setPendingAction, isLoading, setIsLoading, currentUser } = useStore();

    const [searchTerm, setSearchTerm] = useState('');
    const [viewMode, setViewMode] = useState<'grid' | 'list'>('list');
    const [typeFilter, setTypeFilter] = useState<'all' | 'Pessoa Física' | 'Pessoa Jurídica' | 'Espólio'>('all');
    const [sortConfig, setSortConfig] = useState<{ key: keyof Client; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(50);
    const [copiedId, setCopiedId] = useState<string | null>(null);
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

    const handleCopy = (e: React.MouseEvent, text: string, id: string) => {
        e.stopPropagation();
        navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, typeFilter, pageSize]);

    // States for Modals
    const [showFormModal, setShowFormModal] = useState(false);
    const [showDetailModal, setShowDetailModal] = useState(false);

    // Qualification Modal
    const [showQualificationModal, setShowQualificationModal] = useState(false);
    const [generatedQualification, setGeneratedQualification] = useState('');
    const [showPoAModal, setShowPoAModal] = useState(false);
    const [showFeeModal, setShowFeeModal] = useState(false);

    const [selectedClient, setSelectedClient] = useState<Client | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [loadingCep, setLoadingCep] = useState(false);
    const [loadingCnpj, setLoadingCnpj] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [scanStatus, setScanStatus] = useState<'idle' | 'scanning' | 'success'>('idle');
    const [isSynced, setIsSynced] = useState(false);
    const [isScanningCep, setIsScanningCep] = useState(false);
    const [cepScanStatus, setCepScanStatus] = useState<'idle' | 'scanning' | 'success'>('idle');
    const [isCepSynced, setIsCepSynced] = useState(false);
    const [formErrors, setFormErrors] = useState<string[]>([]);
    const [showPfRepresentative, setShowPfRepresentative] = useState(false);
    const [showExtraPhones, setShowExtraPhones] = useState(false);


    const [formData, setFormData] = useState<Partial<Client>>({
        name: '', email: '', phone: '', document: '', type: 'Pessoa Física', notes: '',
        group: '', phoneHome: '', phoneWork: '', phoneWork2: '',
        street: '', addressNumber: '', complement: '', neighborhood: '', city: '', state: '', zip: '', country: 'Brasil',
        nationality: 'Brasileiro(a)', maritalStatus: 'Casado(a)', profession: '', rg: '', birthDate: '', gender: 'Masculino',
        representative: '', representativeGender: 'Masculino', representativeId: '', representativeQualification: '', representativeAddress: ''
    });

    // Handle Quick Action
    useEffect(() => {
        if (pendingAction === 'newClient') {
            handleOpenNew();
            setPendingAction(null);
        } else if (pendingAction?.startsWith('viewClient:')) {
            const id = pendingAction.split(':')[1];
            const found = clients.find(c => c.id === id);
            if (found) {
                setSelectedClient(found);
                setShowDetailModal(true);
            }
            setPendingAction(null);
        }
    }, [pendingAction, setPendingAction, clients]);

    const filteredClients = clients.filter(c => {
        const normalizedTerm = normalizeText(searchTerm);
        const matchesSearch = normalizeText(c.name).includes(normalizedTerm) ||
            (c.email && normalizeText(c.email).includes(normalizedTerm)) ||
            normalizeText(c.document).includes(normalizedTerm) ||
            (c.group && normalizeText(c.group).includes(normalizedTerm));
        const matchesType = typeFilter === 'all' || c.type === typeFilter;
        return matchesSearch && matchesType;
    });

    // Sliced for pagination below
    const sortedClients = [...filteredClients].sort((a, b) => {
        const aValue = a[sortConfig.key]?.toString().toLowerCase() || '';
        const bValue = b[sortConfig.key]?.toString().toLowerCase() || '';

        if (aValue < bValue) {
            return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (aValue > bValue) {
            return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
    });

    const visibleClients = sortedClients.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    const validateForm = (): boolean => {
        const errors: string[] = [];
        if (!formData.name) errors.push("O nome do cliente é obrigatório.");
        if (!formData.document) errors.push("O documento (CPF/CNPJ) é obrigatório.");

        if (formData.type === 'Pessoa Jurídica' || formData.type === 'Espólio') {
            if (!formData.representative) {
                errors.push(`O campo ${formData.type === 'Espólio' ? 'Inventariante' : 'Representante'} é obrigatório.`);
            }
        }

        setFormErrors(errors);
        return errors.length === 0;
    };

    const handleSort = (key: keyof Client) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig.key === key && sortConfig.direction === 'asc') {
            direction = 'desc';
        }
        setSortConfig({ key, direction });
    };

    const handleOpenNew = () => {
        setIsEditing(false);
        setFormData({
            name: '', email: '', phone: '', document: '', type: 'Pessoa Física', notes: '',
            group: '', phoneHome: '', phoneWork: '', phoneWork2: '',
            street: '', addressNumber: '', complement: '', neighborhood: '', city: '', state: '', zip: '', country: 'Brasil',
            nationality: 'Brasileiro(a)', maritalStatus: 'Casado(a)', profession: '', rg: '', birthDate: '', gender: 'Masculino',
            representative: '', representativeGender: 'Masculino', representativeId: '', representativeQualification: '', representativeAddress: ''
        });
        setIsSynced(false);
        setIsScanning(false);
        setScanStatus('idle');
        setIsCepSynced(false);
        setIsScanningCep(false);
        setCepScanStatus('idle');
        setFormErrors([]);
        setShowPfRepresentative(false);
        setShowExtraPhones(false);
        setShowFormModal(true);
    };

    const handleOpenEdit = (client: Client) => {
        setIsEditing(true);
        setFormData({ ...client });
        setIsSynced(false);
        setIsScanning(false);
        setScanStatus('idle');
        setIsCepSynced(false);
        setIsScanningCep(false);
        setCepScanStatus('idle');
        setFormErrors([]);
        setShowPfRepresentative(Boolean(client.representative || client.representativeQualification));
        setShowExtraPhones(Boolean(client.phoneWork || client.phoneWork2));
        setShowDetailModal(false);
        setShowFormModal(true);
    };

    const handleDelete = (id: string) => {
        if (window.confirm('Tem certeza que deseja excluir este contato?')) {
            deleteClient(id);
            setShowFormModal(false);
            setShowDetailModal(false);
        }
    };

    const handleTypeChange = (newType: Client['type']) => {
        if (newType === formData.type) return;

        setIsSynced(false);
        setIsScanning(false);
        setScanStatus('idle');
        setIsCepSynced(false);
        setIsScanningCep(false);
        setCepScanStatus('idle');
        setFormErrors([]);
        setShowPfRepresentative(false);
        setShowExtraPhones(false);

        setFormData(prev => ({
            ...prev,
            type: newType,
            name: '',
            email: '',
            phone: '',
            document: '',
            notes: '',
            group: '',
            phoneHome: '',
            phoneWork: '',
            phoneWork2: '',
            street: '',
            addressNumber: '',
            complement: '',
            neighborhood: '',
            city: '',
            state: '',
            zip: '',
            representative: '',
            representativeGender: 'Masculino',
            representativeId: '',
            representativeQualification: '',
            representativeAddress: ''
        }));
    };

    const handleOpenDetails = (client: Client) => {
        setSelectedClient(client);
        setShowDetailModal(true);
    };

    const handleNavigateToCase = (caseId: string) => {
        setPendingAction(`editCase:${caseId}`);
        setShowDetailModal(false);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateForm()) return;

        setIsLoading(true);

        setTimeout(() => {
            // Auto Format Name
            const formattedName = toTitleCase(formData.name!);

            // Auto Format Espólio prefix if needed
            let finalName = formattedName;
            if (formData.type === 'Espólio' && !finalName.toLowerCase().startsWith('espólio')) {
                finalName = 'Espólio de ' + finalName;
            }

            // Capitalize representative name if exists
            const formattedRep = formData.representative ? toTitleCase(formData.representative) : '';

            const clientPayload: Client = {
                ...formData as Client,
                name: finalName,
                representative: formattedRep,
                id: isEditing && formData.id ? formData.id : Date.now().toString(),
                createdAt: isEditing && formData.createdAt ? formData.createdAt : new Date().toISOString()
            };

            if (isEditing) {
                updateClient(clientPayload);
            } else {
                addClient(clientPayload);
            }

            setIsLoading(false);
            setShowFormModal(false);
            setFormErrors([]);
        }, 600);
    };

    const handleDocumentChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const raw = e.target.value;
        // Espólio also uses CPF mask
        const masked = formData.type === 'Pessoa Jurídica' ? maskCNPJ(raw) : maskCPF(raw);
        setFormData({ ...formData, document: masked });
        setIsSynced(false);
    };

    const handleWhatsApp = (phone: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const raw = phone.replace(/\D/g, '');
        if (raw) {
            window.open(`https://wa.me/55${raw}`, '_blank');
        }
    };

    const handleEmail = (email: string, e: React.MouseEvent) => {
        e.stopPropagation();
        if (email) {
            window.location.href = `mailto:${email}`;
        }
    };

    const handleGoogleMaps = (client: Client, e: React.MouseEvent) => {
        e.stopPropagation();
        const addressParts = [];
        if (client.street) addressParts.push(`${client.street}, ${client.addressNumber || ''}`);
        if (client.neighborhood) addressParts.push(client.neighborhood);
        if (client.city) addressParts.push(client.city);
        if (client.state) addressParts.push(client.state);
        if (client.country) addressParts.push(client.country);

        const query = addressParts.join(', ');
        if (query) {
            window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`, '_blank');
        } else {
            addNotification('Endereço insuficiente para gerar mapa.', 'warning');
        }
    };

    // --- CEP LOOKUP ---
    const handleCepSearch = async () => {
        // Only search if country is Brasil
        if (formData.country && formData.country.toLowerCase() !== 'brasil') return;

        const cep = removeMask(formData.zip || '');
        if (cep.length !== 8) {
            addNotification('CEP deve ter 8 dígitos.', 'warning');
            return;
        }

        setLoadingCep(true);
        setIsScanningCep(true);
        setCepScanStatus('scanning');
        setIsCepSynced(false);

        const startTime = Date.now();

        try {
            const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`);
            const data = await res.json();

            // Wait for at least 2 seconds for the "high tech" feel
            const elapsed = Date.now() - startTime;
            if (elapsed < 2000) {
                await new Promise(resolve => setTimeout(resolve, 2000 - elapsed));
            }

            if (data.erro) {
                setIsScanningCep(false);
                setCepScanStatus('idle');
                addNotification('CEP não encontrado. Preencha o endereço manualmente.', 'warning');
            } else {
                setCepScanStatus('success');
                setIsCepSynced(true);

                setFormData(prev => ({
                    ...prev,
                    street: data.logradouro,
                    neighborhood: data.bairro,
                    city: data.localidade,
                    state: data.uf,
                    country: 'Brasil' // Ensure country is set
                }));
                addNotification('Endereço preenchido!', 'success');

                // Reset scan state after 1.5s success message
                setTimeout(() => {
                    setIsScanningCep(false);
                    setCepScanStatus('idle');
                }, 1500);
            }
        } catch (error) {
            console.error(error);
            setIsScanningCep(false);
            setCepScanStatus('idle');
            addNotification('Erro na busca. Preencha manualmente.', 'warning');
        } finally {
            setLoadingCep(false);
        }
    };

    const handleCnpjSearch = async () => {
        const cnpj = removeMask(formData.document || '');
        if (cnpj.length !== 14) {
            addNotification('CNPJ deve ter 14 dígitos.', 'warning');
            return;
        }

        setLoadingCnpj(true);
        setIsScanning(true);
        setScanStatus('scanning');
        setIsSynced(false);

        const startTime = Date.now();

        try {
            const res = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
            if (!res.ok) throw new Error('CNPJ não encontrado.');
            const data = await res.json();

            // Wait for at least 2 seconds for the "high tech" feel
            const elapsed = Date.now() - startTime;
            if (elapsed < 2000) {
                await new Promise(resolve => setTimeout(resolve, 2000 - elapsed));
            }

            setScanStatus('success');
            setIsSynced(true);

            // Auto Format Name - Razão Social
            const formattedName = toTitleCase(data.razao_social);

            // Tag/Grupo - Nome Fantasia
            const tag = data.nome_fantasia ? toTitleCase(data.nome_fantasia) : '';

            // Representative from QSA
            let rep = '';
            let repQual = '';
            if (data.qsa && data.qsa.length > 0) {
                // Find first socio administrador
                const admin = data.qsa.find((s: any) =>
                    s.qualificacao_socio && s.qualificacao_socio.toLowerCase().includes('administrador')
                );
                if (admin) {
                    rep = toTitleCase(admin.nome_socio);
                    repQual = admin.qualificacao_socio;
                }
            }

            // Observations
            const partners = data.qsa && data.qsa.length > 0
                ? '\nSócios:\n' + data.qsa.map((s: any) => `- ${toTitleCase(s.nome_socio)} (${s.qualificacao_socio})`).join('\n')
                : '';

            const capitalSocial = data.capital_social
                ? `\nCapital Social: ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(data.capital_social)}`
                : '';

            const obs = `Situação: ${data.descricao_situacao_cadastral}\nCNAE Principal: ${data.cnae_fiscal_descricao}${capitalSocial}${partners}`;

            setFormData(prev => ({
                ...prev,
                name: formattedName,
                group: tag || prev.group,
                representative: rep || prev.representative,
                representativeQualification: repQual || prev.representativeQualification,
                zip: maskCEP(data.cep),
                street: data.logradouro,
                addressNumber: data.numero,
                complement: data.complemento || '',
                neighborhood: data.bairro,
                city: data.municipio,
                state: data.uf,
                email: data.email || prev.email,
                phoneWork: data.ddd_telefone_1 ? maskPhone(data.ddd_telefone_1) : prev.phoneWork,
                notes: obs + (prev.notes ? `\n\n${prev.notes}` : '')
            }));

            if (data.ddd_telefone_1) {
                setShowExtraPhones(true);
            }

            addNotification('Dados do CNPJ preenchidos!', 'success');
            
            // Reset scan state after 1.5s success message
            setTimeout(() => {
                setIsScanning(false);
                setScanStatus('idle');
            }, 1500);

        } catch (error) {
            console.error(error);
            setIsScanning(false);
            setScanStatus('idle');
            addNotification('CNPJ não encontrado ou erro na busca.', 'error');
        } finally {
            setLoadingCnpj(false);
        }
    };

    // --- GENERATE QUALIFICATION ---
    const generateQualification = (c: Client) => {
        let text = '';
        const doc = c.document || '_______';

        // Determine if country should be shown (if not Brasil)
        const isBrazil = !c.country || c.country.toLowerCase() === 'brasil';
        const countryStr = isBrazil ? '' : `, ${c.country}`;
        const zipLabel = isBrazil ? 'CEP' : 'Código Postal';

        // Basic address string (Used for PF and PJ)
        const address = `${c.street || 'Rua...'}, nº ${c.addressNumber || 'S/N'}, ${c.complement ? c.complement + ', ' : ''}${c.neighborhood || 'Bairro...'}, ${c.city || 'Cidade'}, ${c.state || 'UF'}${countryStr}`;
        const zip = c.zip ? ` (${zipLabel} ${c.zip})` : '';
        const email = c.email ? `, endereço eletrônico ${c.email}` : '';

        if (c.type === 'Pessoa Física') {
            // Format Date
            let birth = c.birthDate;
            if (birth) {
                const parts = birth.split('-'); // YYYY-MM-DD
                if (parts.length === 3) birth = `${parts[2]}/${parts[1]}/${parts[0]}`;
            }

            const isFem = c.gender === 'Feminino';

            // Helper to clean o(a) or (a) patterns
            const formatGenderedTerm = (term: string) => {
                const lower = term.toLowerCase();
                if (lower.includes('o(a)')) {
                    return isFem ? lower.replace('o(a)', 'a') : lower.replace('o(a)', 'o');
                }
                if (lower.includes('(a)')) {
                    return isFem ? lower.replace('(a)', 'a') : lower.replace('(a)', 'o');
                }
                return lower;
            };

            const nat = c.nationality ? formatGenderedTerm(c.nationality) : (isFem ? 'brasileira' : 'brasileiro');
            const civ = c.maritalStatus ? formatGenderedTerm(c.maritalStatus) : (isFem ? 'solteira' : 'solteiro');
            const prof = c.profession ? formatGenderedTerm(c.profession) : (isFem ? 'profissão' : 'profissão');

            const bornStr = isFem ? 'nascida' : 'nascido';
            const portadorStr = isFem ? 'portadora' : 'portador';
            const inscritoStr = isFem ? 'inscrita' : 'inscrito';
            const residenteStr = isFem ? 'residente e domiciliada' : 'residente e domiciliado';

            text = `${c.name.toUpperCase()}, ${nat}, ${civ}, ${prof}, ${birth ? `${bornStr} em ${birth}, ` : ''}${c.rg ? `${portadorStr} da carteira de identidade nº ${c.rg}, ` : ''}${inscritoStr} no CPF sob o nº ${doc}, ${residenteStr} na ${address}${zip}${email}.`;

            // Add Representative info if exists
            if (c.representative) {
                // Determine client gender for agreement (representado/a)
                const isFem = c.gender === 'Feminino';
                // For PF, we just use the name and the manual qualification
                text += ` Neste ato ${isFem ? 'representada' : 'representado'} por ${c.representative.toUpperCase()}${c.representativeQualification ? `, ${c.representativeQualification}` : ''}.`;
            }

        } else if (c.type === 'Espólio') {
            // Espólio Qualification Logic
            // Simplified: "representado por [Nome], [Qualificação]"
            text = `ESPÓLIO DE ${c.name.toUpperCase().replace('ESPÓLIO DE ', '')}, entidade sem personalidade jurídica, neste ato representado por ${c.representative ? c.representative.toUpperCase() : '_______'}, ${c.representativeQualification ? c.representativeQualification : 'qualificação...'}${email}.`;

        } else {
            // Pessoa Jurídica
            // Simplified: "representada por [Nome], [Qualificação]"
            text = `${c.name.toUpperCase()}, pessoa jurídica de direito privado, inscrita no CNPJ/MF sob o nº ${doc}, com sede na ${address}, neste ato representada por ${c.representative ? c.representative.toUpperCase() : '_______'}, ${c.representativeQualification ? c.representativeQualification : 'qualificação...'}${email ? `, com endereço eletrônico ${c.email}` : ''}.`;
        }

        setGeneratedQualification(text);
        setShowQualificationModal(true);
    };

    const copyToClipboard = () => {
        navigator.clipboard.writeText(generatedQualification);
        addNotification('Qualificação copiada para a área de transferência!', 'success');
        setShowQualificationModal(false);
    };


    // Reset fields when type changes
    useEffect(() => {
        if (showFormModal && !isEditing) {
            setFormData(prev => ({ ...prev, document: '' }));
        }
    }, [formData.type, showFormModal, isEditing]);

    const isBrazilianAddress = !formData.country || formData.country.toLowerCase() === 'brasil';

    return (
        <div className={`animate-fade-in pb-20 relative min-h-full ${theme === 'hybrid' ? 'bg-[#222e35]' : ''}`}>
            {/* Header - Sticky on Desktop, Scrollable on Mobile */}
            <div ref={headerRef} className={`md:sticky md:top-0 z-40 md:z-50 px-4 md:px-8 pt-4 md:pt-6 pb-4 border-b transition-colors shadow-sm no-print ${theme === 'hybrid'
                ? 'bg-[#202c33] border-emerald-500/20'
                : 'bg-slate-50 dark:bg-dark-950 border-slate-200 dark:border-slate-800'
                }`}>
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex flex-col shrink-0">
                        <div className="flex items-center gap-3">
                            <h1 className={`text-2xl md:text-3xl font-bold tracking-tight ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>Clientes e Partes</h1>
                            <span className={`text-xs font-bold px-2 py-0.5 rounded-full tabular-nums ${theme === 'hybrid' ? 'text-[#aebac1] bg-[#2a3942]' : 'text-slate-500 dark:text-slate-400 bg-slate-200/70 dark:bg-dark-900'}`}>{clients.length}</span>
                        </div>
                        <p className={`text-sm mt-1 shrink-0 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500 dark:text-slate-400'}`}>
                            Gerencie sua base de contatos e visualize os processos vinculados.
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
                                placeholder="Buscar por nome, documento, email ou grupo..."
                                className={`flex-1 min-w-0 bg-transparent outline-none text-sm ${theme === 'hybrid' ? 'text-[#e9edef] placeholder:text-[#aebac1]/50' : 'text-slate-900 dark:text-white placeholder:text-slate-400'}`}
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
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

                        {/* Type Filter Pills */}
                        <div className={`inline-flex items-center p-1 rounded-lg border ${
                            theme === 'hybrid'
                                ? 'bg-[#2a3942] border-[#354751]'
                                : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                        }`}>
                            {['all', 'Pessoa Física', 'Pessoa Jurídica', 'Espólio'].map(t => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setTypeFilter(t as any)}
                                    className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase transition-all whitespace-nowrap ${typeFilter === t
                                        ? (theme === 'hybrid' ? 'bg-[#00a884] text-white shadow-sm' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-sm')
                                        : (theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-700')
                                    }`}
                                >
                                    {t === 'all' ? 'Todos' : t === 'Pessoa Física' ? 'PF' : t === 'Pessoa Jurídica' ? 'PJ' : 'Espólio'}
                                </button>
                            ))}
                        </div>

                        {/* View Mode Toggle */}
                        <div className={`${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'} hidden md:inline-flex p-1 rounded-lg border shrink-0 transition-colors`}>
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                title="Visualização em grade"
                                className={`p-1.5 rounded-md transition-all ${viewMode === 'grid'
                                    ? (theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700 text-primary-600 dark:text-primary-400')
                                    : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <LayoutGrid size={16} />
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                title="Visualização em lista"
                                className={`p-1.5 rounded-md transition-all ${viewMode === 'list'
                                    ? (theme === 'hybrid' ? 'bg-[#202c33] text-[#00a884]' : 'bg-slate-100 dark:bg-dark-700 text-primary-600 dark:text-primary-400')
                                    : 'text-slate-400 hover:text-slate-600'}`}
                            >
                                <List size={16} />
                            </button>
                        </div>

                        {/* New Contact Button */}
                        <button
                            type="button"
                            onClick={handleOpenNew}
                            className={`px-4 py-2 rounded-lg text-sm font-semibold shadow-md flex items-center gap-1.5 transform active:scale-95 transition-all whitespace-nowrap shrink-0 ${theme === 'hybrid'
                                ? 'bg-[#00a884] hover:bg-[#008f6f] text-white shadow-[#00a884]/20'
                                : 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-500/20'
                            }`}
                        >
                            <Plus size={18} /> Novo Contato
                        </button>
                    </div>
                </div>
            </div>

            <div className="px-4 md:px-8 pt-4">

                {viewMode === 'grid' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-20">
                        {visibleClients.map((client, index) => (
                            <div key={client.id}
                                className={`p-6 rounded-xl border shadow-sm hover:shadow-md transition-all group relative ${
                                    theme === 'hybrid' 
                                        ? 'bg-[#2a3942] border-[#354751]' 
                                        : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'
                                }`}
                            >
                                <div className="flex justify-between items-start mb-4">
                                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-xl font-bold ${
                                        theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                    }`}>
                                        {client.name.charAt(0)}
                                    </div>
                                    <div className="flex gap-1">
                                        {client.group && (
                                            <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded ${
                                                theme === 'hybrid' ? 'bg-[#202c33] text-[#aebac1]' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                            }`}>
                                                {client.group}
                                            </span>
                                        )}
                                        <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded 
                                ${client.type === 'Pessoa Física' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' : ''}
                                ${client.type === 'Pessoa Jurídica' ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300' : ''}
                                ${client.type === 'Espólio' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' : ''}
                            `}>
                                            {client.type === 'Pessoa Física' ? 'PF' : client.type === 'Pessoa Jurídica' ? 'PJ' : 'ESP'}
                                        </span>
                                    </div>
                                </div>
                                <h3 className={`text-lg font-bold mb-1 truncate ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{client.name}</h3>

                                <div className="space-y-2 mt-4">
                                    <div className={`flex items-center gap-2 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                        <Mail size={16} />
                                        <span className="truncate flex-1">{client.email || '-'}</span>
                                        {client.email && (
                                            <button onClick={(e) => handleEmail(client.email, e)} className="text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 p-1 rounded transition-colors" title="Enviar Email">
                                                <Mail size={16} />
                                            </button>
                                        )}
                                    </div>
                                    <div className={`flex items-center gap-2 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                        <Phone size={16} />
                                        <span className="flex-1">{client.phone || '-'}</span>
                                        {client.phone && (
                                            <button onClick={(e) => handleWhatsApp(client.phone, e)} className="text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 p-1 rounded transition-colors" title="Abrir WhatsApp">
                                                <MessageCircle size={16} />
                                            </button>
                                        )}
                                    </div>
                                    <div className={`flex items-center gap-2 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                        <FileText size={16} /> {client.document || '-'}
                                    </div>
                                    {client.city && (
                                        <div className={`flex items-center gap-2 text-sm ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>
                                            <MapPin size={16} />
                                            <span className="flex-1 truncate">{client.city} - {client.state}</span>
                                            <button onClick={(e) => handleGoogleMaps(client, e)} className="text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 p-1 rounded transition-colors" title="Abrir no Google Maps">
                                                <Globe size={16} />
                                            </button>
                                        </div>
                                    )}
                                </div>
                                <div className="flex justify-between items-center mt-4">
                                    <button
                                        onClick={() => handleOpenDetails(client)}
                                        className={`flex-1 py-2 border rounded-lg text-sm font-medium transition-colors ${
                                            theme === 'hybrid' 
                                                ? 'bg-[#202c33] border-[#354751] text-[#e9edef] hover:bg-[#354751] hover:text-white' 
                                                : 'bg-transparent border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 dark:hover:text-white'
                                        }`}
                                    >
                                        Ver Detalhes
                                    </button>
                                    {(currentUser?.isAdmin || client.createdBy === currentUser?.id) && (
                                        <button
                                            onClick={() => handleDelete(client.id)}
                                            className="ml-2 p-1.5 text-slate-300 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-all"
                                            title="Excluir"
                                        >
                                            <Trash2 size={20} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className={`${theme === 'hybrid' ? 'bg-[#2a3942] border-[#354751]' : 'bg-white dark:bg-dark-800 border-slate-200 dark:border-slate-700'} rounded-xl shadow-sm border flex-1 flex flex-col transition-colors`}>
                        <div>
                            <table className="w-full text-left border-collapse">
                                <thead className="md:sticky z-30 shadow-sm" style={{ top: Math.max(0, headerHeight - 1) }}>
                                    <tr className={`border-b ${theme === 'hybrid' ? 'border-[#354751] bg-[#202c33]' : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-dark-900'}`}>
                                        <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors select-none ${
                                                theme === 'hybrid' ? 'text-[#aebac1] hover:bg-[#202c33]' : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-700'
                                            }`}
                                            onClick={() => handleSort('name')}
                                        >
                                            <div className="flex items-center gap-1">
                                                Nome / Documento
                                                {sortConfig.key === 'name' && (
                                                    <span className={theme === 'hybrid' ? 'text-[#00a884]' : 'text-primary-500'}>
                                                        {sortConfig.direction === 'asc' ? '↑' : '↓'}
                                                    </span>
                                                )}
                                            </div>
                                        </th>
                                        <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Contatos</th>
                                        <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Grupo</th>
                                        <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Tipo</th>
                                        <th className={`py-2.5 px-4 text-xs font-semibold uppercase tracking-wider ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>Ações</th>
                                    </tr>
                                </thead>
                                <tbody className={`divide-y ${theme === 'hybrid' ? 'divide-[#354751]' : 'divide-slate-100 dark:divide-slate-700'}`}>
                                    {visibleClients.map((client, index) => (
                                        <tr key={client.id}
                                            className={`transition-colors cursor-pointer group ${
                                                theme === 'hybrid' ? 'hover:bg-[#354751]' : 'hover:bg-slate-50 dark:hover:bg-slate-700'
                                            }`}
                                            onDoubleClick={() => handleOpenDetails(client)}
                                            title="Clique duplo para ver detalhes"
                                        >
                                            <td className="py-2 px-4">
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                                                        theme === 'hybrid' ? 'bg-[#202c33] text-[#e9edef]' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                                    }`}>
                                                        {client.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <div className={`font-bold text-sm ${theme === 'hybrid' ? 'text-[#e9edef]' : 'text-slate-900 dark:text-white'}`}>{client.name}</div>
                                                        <div className="flex items-center gap-1.5 mt-0.5">
                                                            <span className={`text-xs font-mono ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-500'}`}>{client.document}</span>
                                                            {client.document && (
                                                                <button
                                                                    onClick={(e) => handleCopy(e, client.document, client.id + '-table-doc')}
                                                                    className={`group relative shrink-0 flex items-center justify-center rounded transition-all w-6 h-6 ${
                                                                        copiedId === client.id + '-table-doc' ? 'text-green-500 opacity-100 bg-green-500/10' : theme === 'hybrid' ? 'text-[#aebac1] opacity-80 hover:opacity-100 hover:text-[#e9edef]' : 'text-slate-400 opacity-80 hover:opacity-100 hover:text-slate-700'
                                                                    }`}
                                                                    title="Copiar documento"
                                                                >
                                                                    {copiedId === client.id + '-table-doc' ? <Check size={14} strokeWidth={3} /> : <Copy size={14} />}
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2 px-4">
                                                <div className={`text-sm flex flex-col gap-0.5 ${theme === 'hybrid' ? 'text-[#aebac1]' : 'text-slate-600 dark:text-slate-300'}`}>
                                                    <div className="flex items-center gap-2">
                                                        <Mail size={14} className={theme === 'hybrid' ? 'text-[#aebac1]/50' : 'text-slate-400'} />
                                                        {client.email || '-'}
                                                        {client.email && (
                                                            <button onClick={(e) => handleEmail(client.email, e)} className="text-blue-500 hover:text-blue-600" title="Enviar Email">
                                                                <Mail size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <Phone size={14} className={theme === 'hybrid' ? 'text-[#aebac1]/50' : 'text-slate-400'} />
                                                        {client.phone || '-'}
                                                        {client.phone && (
                                                            <button onClick={(e) => handleWhatsApp(client.phone, e)} className="text-green-500 hover:text-green-600" title="WhatsApp">
                                                                <MessageCircle size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="py-2 px-4">
                                                {client.group ? (
                                                    <span className={`text-xs font-medium px-2 py-1 rounded ${
                                                        theme === 'hybrid' ? 'bg-[#202c33] text-[#aebac1]' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                                    }`}>
                                                        {client.group}
                                                    </span>
                                                ) : '-'}
                                            </td>
                                            <td className="py-2 px-4">
                                                <span className={`text-[10px] uppercase font-bold px-2 py-1 rounded 
                                        ${client.type === 'Pessoa Física' ? (theme === 'hybrid' ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300') : ''}
                                        ${client.type === 'Pessoa Jurídica' ? (theme === 'hybrid' ? 'bg-purple-900/30 text-purple-400' : 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300') : ''}
                                        ${client.type === 'Espólio' ? (theme === 'hybrid' ? 'bg-amber-900/30 text-amber-400' : 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300') : ''}
                                    `}>
                                                    {client.type === 'Pessoa Física' ? 'PF' : client.type === 'Pessoa Jurídica' ? 'PJ' : 'ESP'}
                                                </span>
                                            </td>
                                            <td className="py-2 px-4">
                                                <ChevronRight size={20} className={`${theme === 'hybrid' ? 'text-[#354751] group-hover:text-[#00a884]' : 'text-slate-300 group-hover:text-primary-500'} transition-colors`} />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                <Pagination
                    currentPage={currentPage}
                    totalItems={sortedClients.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    itemLabel="contatos"
                    theme={theme}
                />

                {/* Form Modal (New/Edit) - Standardized & Compact Layout */}
                {showFormModal && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-3 md:p-4 animate-fade-in text-slate-900 dark:text-slate-100">
                        <div className="bg-white dark:bg-dark-800 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[96vh] ring-1 ring-slate-200 dark:ring-slate-700">
                            {/* Compact Header with Inline Type Switcher */}
                            <div className="px-4 md:px-5 py-3 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2.5 bg-slate-50/80 dark:bg-dark-900/50 shrink-0">
                                <h2 className="text-lg md:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2 shrink-0">
                                    {isEditing ? <Edit className="text-primary-500" size={20} /> : <User className="text-primary-500" size={20} />}
                                    {isEditing ? 'Editar Contato' : 'Novo Contato'}
                                </h2>

                                <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
                                    <div className="flex bg-slate-200/70 dark:bg-dark-900 rounded-lg p-0.5 flex-1 sm:flex-initial">
                                        <button
                                            type="button"
                                            onClick={() => handleTypeChange('Pessoa Física')}
                                            className={`flex-1 sm:flex-initial px-2.5 md:px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${formData.type === 'Pessoa Física' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            <User size={14} /> Pessoa Física
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleTypeChange('Pessoa Jurídica')}
                                            className={`flex-1 sm:flex-initial px-2.5 md:px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${formData.type === 'Pessoa Jurídica' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            <Building2 size={14} /> Pessoa Jurídica
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleTypeChange('Espólio')}
                                            className={`flex-1 sm:flex-initial px-2.5 md:px-3 py-1.5 rounded-md text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${formData.type === 'Espólio' ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}
                                        >
                                            <ScrollText size={14} /> Espólio
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setShowFormModal(false)}
                                        className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-dark-700 transition-colors shrink-0"
                                        title="Fechar"
                                    >
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            <div className="p-4 md:p-5 overflow-y-auto custom-scrollbar flex-1">
                                <form id="clientForm" onSubmit={handleSubmit} className="space-y-3.5">
                                    {formErrors.length > 0 && (
                                        <div className="p-2.5 bg-rose-50 dark:bg-rose-900/20 border border-rose-200 dark:border-rose-800 rounded-lg space-y-1">
                                            {formErrors.map((err, i) => (
                                                <p key={i} className="text-xs text-rose-600 dark:text-rose-400 font-medium flex items-center gap-1.5">
                                                    <AlertCircle size={13} className="shrink-0" /> {err}
                                                </p>
                                            ))}
                                        </div>
                                    )}

                                    {/* 1. Dados Principais */}
                                    <section className="space-y-2.5">
                                        <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-700">
                                            <Briefcase size={13} /> Dados Principais
                                        </h3>

                                        {formData.type === 'Pessoa Jurídica' ? (
                                            <div className="space-y-2.5">
                                                {/* Row 1: CNPJ + Razão Social + Grupo */}
                                                <div className="grid grid-cols-12 gap-2.5">
                                                    <div className="col-span-12 md:col-span-4 relative">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                            CNPJ <span className="text-rose-500">*</span>
                                                        </label>
                                                        <div className="flex gap-1.5">
                                                            <input
                                                                placeholder="00.000.000/0000-00"
                                                                className={`flex-1 min-w-0 py-2 px-3 text-sm font-mono rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                                value={formData.document}
                                                                onChange={handleDocumentChange}
                                                                maxLength={18}
                                                            />
                                                            <button
                                                                type="button"
                                                                onClick={handleCnpjSearch}
                                                                disabled={loadingCnpj || isScanning}
                                                                className="px-2.5 py-2 bg-blue-100 dark:bg-blue-900/20 text-blue-600 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/40 disabled:opacity-50 transition-colors shrink-0 flex items-center justify-center"
                                                                title="Buscar CNPJ"
                                                            >
                                                                {loadingCnpj ? (
                                                                    <div className="w-4 h-4 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                                                                ) : (
                                                                    <Search size={16} />
                                                                )}
                                                            </button>
                                                        </div>

                                                        <AnimatePresence>
                                                            {isScanning && (
                                                                <motion.div
                                                                    initial={{ opacity: 0, height: 0, y: -8 }}
                                                                    animate={{ opacity: 1, height: 'auto', y: 0 }}
                                                                    exit={{ opacity: 0, height: 0, y: -8 }}
                                                                    className="mt-1.5 p-2.5 rounded-lg bg-blue-50/80 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 overflow-hidden relative shadow-sm"
                                                                >
                                                                    <div className="flex items-center gap-2.5">
                                                                        {scanStatus === 'scanning' ? (
                                                                            <>
                                                                                <div className="relative w-8 h-8 flex items-center justify-center shrink-0">
                                                                                    <Cpu className="text-blue-500 animate-pulse" size={20} />
                                                                                    <div className="absolute inset-0 bg-blue-500/20 blur-md rounded-full animate-pulse" />
                                                                                </div>
                                                                                <div className="flex-1 min-w-0">
                                                                                    <div className="text-[9px] font-mono text-blue-600/70 uppercase tracking-widest">Recuperando metadados...</div>
                                                                                    <div className="text-[11px] font-mono text-blue-700 font-bold truncate">
                                                                                        <DecodingText text="EXTRACTING_ENTITY_DATA" />
                                                                                    </div>
                                                                                </div>
                                                                                <motion.div
                                                                                    className="absolute left-0 right-0 h-[2px] bg-blue-400/50 shadow-[0_0_15px_rgba(96,165,250,0.8)] z-10"
                                                                                    animate={{ top: ['0%', '100%', '0%'] }}
                                                                                    transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                                                                />
                                                                            </>
                                                                        ) : (
                                                                            <>
                                                                                <div className="w-8 h-8 flex items-center justify-center bg-emerald-500/20 rounded-full shrink-0">
                                                                                    <CheckCircle2 className="text-emerald-500" size={20} />
                                                                                </div>
                                                                                <div>
                                                                                    <div className="text-[9px] font-mono text-emerald-600 uppercase tracking-widest">Sincronização Concluída</div>
                                                                                    <div className="text-[11px] font-mono text-emerald-600 font-bold uppercase">Dados Sincronizados</div>
                                                                                </div>
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </motion.div>
                                                            )}
                                                        </AnimatePresence>
                                                    </div>

                                                    <div className="col-span-12 md:col-span-5">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                            Razão Social <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            required
                                                            placeholder="Nome da empresa"
                                                            className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                            value={formData.name}
                                                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                        />
                                                    </div>

                                                    <div className="col-span-12 md:col-span-3">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Grupo / Tag</label>
                                                        <input
                                                            placeholder="Ex: Cliente, Parceiro..."
                                                            className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                            value={formData.group}
                                                            onChange={e => setFormData({ ...formData, group: e.target.value })}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Row 2: Representante Legal */}
                                                <motion.div layout className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-dark-900/40 border border-slate-200/80 dark:border-slate-700/80">
                                                    <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                                                        <User size={13} /> Representante Legal
                                                    </div>
                                                    <div className="grid grid-cols-12 gap-2.5">
                                                        <div className="col-span-12 md:col-span-4">
                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                                Nome do Representante <span className="text-rose-500">*</span>
                                                            </label>
                                                            <input
                                                                required
                                                                placeholder="Sócio Administrador"
                                                                className="w-full py-2 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                value={formData.representative}
                                                                onChange={e => setFormData({ ...formData, representative: e.target.value })}
                                                            />
                                                        </div>
                                                        <div className="col-span-12 md:col-span-8">
                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Qualificação do Representante</label>
                                                            <textarea
                                                                rows={2}
                                                                placeholder="Ex: brasileiro, casado, empresário, portador da carteira de identidade..."
                                                                className="w-full py-1.5 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500 min-h-[38px] resize-y"
                                                                value={formData.representativeQualification}
                                                                onChange={e => setFormData({ ...formData, representativeQualification: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            </div>
                                        ) : (
                                            <div className="space-y-2.5">
                                                {/* Row 1: Nome + CPF + Grupo */}
                                                <div className="grid grid-cols-12 gap-2.5">
                                                    <div className="col-span-12 md:col-span-6 relative">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                            {formData.type === 'Espólio' ? 'Nome do Falecido' : 'Nome Completo'} <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            required
                                                            placeholder="Nome do contato"
                                                            className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                            value={formData.name}
                                                            onChange={e => setFormData({ ...formData, name: e.target.value })}
                                                        />
                                                        {isSuspiciouslyAllCaps(formData.name || '') && (
                                                            <div className="mt-1 text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-2 bg-amber-50 dark:bg-amber-900/20 py-1 px-2 rounded border border-amber-200 dark:border-amber-800/50 shadow-sm w-fit">
                                                                <AlertCircle size={12} className="shrink-0" />
                                                                <span>Dica: Evite usar apenas CAIXA ALTA.</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => { e.preventDefault(); setFormData({ ...formData, name: toTitleCase(formData.name || '') }); }}
                                                                    className="ml-1 flex items-center gap-1 bg-amber-100 hover:bg-amber-200 dark:bg-amber-900/40 dark:hover:bg-amber-900/60 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded font-bold transition-colors border border-amber-200 dark:border-amber-700/50"
                                                                >
                                                                    <RotateCcw size={10} /> Corrigir
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="col-span-6 md:col-span-3">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                            CPF <span className="text-rose-500">*</span>
                                                        </label>
                                                        <input
                                                            placeholder="000.000.000-00"
                                                            className="w-full py-2 px-3 text-sm font-mono rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                            value={formData.document}
                                                            onChange={handleDocumentChange}
                                                            maxLength={14}
                                                        />
                                                    </div>
                                                    <div className="col-span-6 md:col-span-3">
                                                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Grupo / Tag</label>
                                                        <input
                                                            placeholder="Ex: Cliente, Réu..."
                                                            className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                            value={formData.group}
                                                            onChange={e => setFormData({ ...formData, group: e.target.value })}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Additional Fields for PF */}
                                                {formData.type === 'Pessoa Física' && (
                                                    <>
                                                        <div className="grid grid-cols-12 gap-2.5 animate-fade-in">
                                                            <div className="col-span-6 md:col-span-3">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">RG</label>
                                                                <input
                                                                    placeholder="00.000.000-0"
                                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.rg}
                                                                    onChange={e => setFormData({ ...formData, rg: e.target.value })}
                                                                />
                                                            </div>
                                                            <div className="col-span-6 md:col-span-3">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Nascimento</label>
                                                                <input
                                                                    type="date"
                                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.birthDate}
                                                                    onChange={e => setFormData({ ...formData, birthDate: e.target.value })}
                                                                />
                                                            </div>
                                                            <div className="col-span-6 md:col-span-2">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Gênero</label>
                                                                <select
                                                                    className="w-full py-2 px-2.5 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.gender || 'Masculino'}
                                                                    onChange={e => setFormData({ ...formData, gender: e.target.value as any })}
                                                                >
                                                                    <option value="Masculino">Masculino</option>
                                                                    <option value="Feminino">Feminino</option>
                                                                    <option value="Outro">Outro</option>
                                                                </select>
                                                            </div>
                                                            <div className="col-span-6 md:col-span-4">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Estado Civil</label>
                                                                <select
                                                                    className="w-full py-2 px-2.5 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.maritalStatus}
                                                                    onChange={e => setFormData({ ...formData, maritalStatus: e.target.value })}
                                                                >
                                                                    <option value="">Selecione...</option>
                                                                    <option value="Solteiro(a)">Solteiro(a)</option>
                                                                    <option value="Casado(a)">Casado(a)</option>
                                                                    <option value="Divorciado(a)">Divorciado(a)</option>
                                                                    <option value="Separado(a) Judicialmente">Separado(a) Judicialmente</option>
                                                                    <option value="Viúvo(a)">Viúvo(a)</option>
                                                                    <option value="União Estável">União Estável</option>
                                                                </select>
                                                            </div>
                                                            <div className="col-span-6 md:col-span-4">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Nacionalidade</label>
                                                                <input
                                                                    placeholder="Ex: Brasileiro"
                                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.nationality}
                                                                    onChange={e => setFormData({ ...formData, nationality: e.target.value })}
                                                                />
                                                            </div>
                                                            <div className="col-span-6 md:col-span-8">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Profissão</label>
                                                                <input
                                                                    placeholder="Ex: Engenheiro"
                                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.profession}
                                                                    onChange={e => setFormData({ ...formData, profession: e.target.value })}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Optional Representative for PF (Collapsible, matching Novo Prazo pattern) */}
                                                        <div className="pt-0.5">
                                                            {!showPfRepresentative && !formData.representative && !formData.representativeQualification ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setShowPfRepresentative(true)}
                                                                    className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-dark-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 transition-colors"
                                                                >
                                                                    <Plus size={14} className="text-primary-500" />
                                                                    Adicionar representante (menor, incapaz ou representado)
                                                                </button>
                                                            ) : (
                                                                <div className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-dark-900/40 border border-slate-200/80 dark:border-slate-700/80 animate-fade-in">
                                                                    <div className="flex items-center justify-between mb-1.5">
                                                                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                                                                            <User size={13} /> Representante (Opcional)
                                                                        </span>
                                                                        {!formData.representative && !formData.representativeQualification && (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => setShowPfRepresentative(false)}
                                                                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                                                                title="Recolher"
                                                                            >
                                                                                <X size={14} />
                                                                            </button>
                                                                        )}
                                                                    </div>
                                                                    <div className="grid grid-cols-12 gap-2.5">
                                                                        <div className="col-span-12 md:col-span-4">
                                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Nome do Representante</label>
                                                                            <input
                                                                                placeholder="Ex: Pai, Mãe ou Curador"
                                                                                className="w-full py-2 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                                value={formData.representative}
                                                                                onChange={e => setFormData({ ...formData, representative: e.target.value })}
                                                                            />
                                                                        </div>
                                                                        <div className="col-span-12 md:col-span-8">
                                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Qualificação do Representante</label>
                                                                            <textarea
                                                                                rows={2}
                                                                                placeholder="Ex: brasileiro, casado, empresário, residente em..."
                                                                                className="w-full py-1.5 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500 min-h-[38px] resize-y"
                                                                                value={formData.representativeQualification}
                                                                                onChange={e => setFormData({ ...formData, representativeQualification: e.target.value })}
                                                                            />
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            )}
                                                        </div>
                                                    </>
                                                )}

                                                {/* Inventariante for Espólio */}
                                                {formData.type === 'Espólio' && (
                                                    <motion.div layout className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-dark-900/40 border border-slate-200/80 dark:border-slate-700/80">
                                                        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 mb-2">
                                                            <User size={13} /> Dados do Inventariante
                                                        </div>
                                                        <div className="grid grid-cols-12 gap-2.5">
                                                            <div className="col-span-12 md:col-span-4">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                                    Nome do Inventariante <span className="text-rose-500">*</span>
                                                                </label>
                                                                <input
                                                                    required
                                                                    placeholder="Inventariante"
                                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                    value={formData.representative}
                                                                    onChange={e => setFormData({ ...formData, representative: e.target.value })}
                                                                />
                                                            </div>
                                                            <div className="col-span-12 md:col-span-8">
                                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Qualificação do Inventariante</label>
                                                                <textarea
                                                                    rows={2}
                                                                    placeholder="Ex: brasileiro, casado, empresário, portador da carteira de identidade..."
                                                                    className="w-full py-1.5 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500 min-h-[38px] resize-y"
                                                                    value={formData.representativeQualification}
                                                                    onChange={e => setFormData({ ...formData, representativeQualification: e.target.value })}
                                                                />
                                                            </div>
                                                        </div>
                                                    </motion.div>
                                                )}
                                            </div>
                                        )}
                                    </section>

                                    {/* 2. Contatos */}
                                    <section className="space-y-2">
                                        <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-700">
                                            <Phone size={13} /> Contatos
                                        </h3>
                                        <div className="grid grid-cols-12 gap-2.5">
                                            <div className="col-span-12 md:col-span-5">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Email</label>
                                                <input
                                                    type="email"
                                                    placeholder="email@exemplo.com"
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.email}
                                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-6 md:col-span-4">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Celular (Principal)</label>
                                                <input
                                                    placeholder="(00) 90000-0000"
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.phone}
                                                    onChange={(e) => setFormData({ ...formData, phone: maskPhone(e.target.value) })}
                                                />
                                            </div>
                                            <div className="col-span-6 md:col-span-3">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Fixo (Casa)</label>
                                                <input
                                                    placeholder="(00) 0000-0000"
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.phoneHome}
                                                    onChange={(e) => setFormData({ ...formData, phoneHome: maskPhone(e.target.value) })}
                                                />
                                            </div>
                                        </div>

                                        {/* Collapsible Commercial Phones */}
                                        <div className="pt-0.5">
                                            {!showExtraPhones && !formData.phoneWork && !formData.phoneWork2 ? (
                                                <button
                                                    type="button"
                                                    onClick={() => setShowExtraPhones(true)}
                                                    className="inline-flex items-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-dark-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-dashed border-slate-300 dark:border-slate-700 transition-colors"
                                                >
                                                    <Plus size={14} className="text-primary-500" />
                                                    Adicionar telefones comerciais (Trabalho 1 / 2)
                                                </button>
                                            ) : (
                                                <div className="p-2.5 rounded-lg bg-slate-50/70 dark:bg-dark-900/40 border border-slate-200/80 dark:border-slate-700/80 animate-fade-in">
                                                    <div className="flex items-center justify-between mb-1.5">
                                                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Telefones Comerciais</span>
                                                        {!formData.phoneWork && !formData.phoneWork2 && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setShowExtraPhones(false)}
                                                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
                                                                title="Recolher"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2.5">
                                                        <div>
                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Trabalho 1</label>
                                                            <input
                                                                placeholder="(00) 0000-0000"
                                                                className="w-full py-2 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                value={formData.phoneWork}
                                                                onChange={(e) => setFormData({ ...formData, phoneWork: maskPhone(e.target.value) })}
                                                            />
                                                        </div>
                                                        <div>
                                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Trabalho 2</label>
                                                            <input
                                                                placeholder="(00) 0000-0000"
                                                                className="w-full py-2 px-3 text-sm rounded-lg bg-white dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                                value={formData.phoneWork2}
                                                                onChange={(e) => setFormData({ ...formData, phoneWork2: maskPhone(e.target.value) })}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </section>

                                    {/* 3. Endereço */}
                                    <section className="space-y-2">
                                        <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-700">
                                            <MapPin size={13} /> Endereço
                                        </h3>
                                        <div className="grid grid-cols-12 gap-2.5">
                                            {/* Row 1: CEP + Logradouro + Número + Complemento */}
                                            <div className="col-span-5 md:col-span-3 relative">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                    {isBrazilianAddress ? 'CEP' : 'Código Postal'}
                                                </label>
                                                <div className="flex gap-1.5">
                                                    <input
                                                        placeholder={isBrazilianAddress ? "00000-000" : "Zip Code"}
                                                        className={`w-full min-w-0 py-2 px-3 text-sm font-mono rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isCepSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                        value={formData.zip}
                                                        onChange={e => {
                                                            setFormData({ ...formData, zip: isBrazilianAddress ? maskCEP(e.target.value) : e.target.value });
                                                            setIsCepSynced(false);
                                                        }}
                                                    />
                                                    {isBrazilianAddress && (
                                                        <button
                                                            type="button"
                                                            onClick={handleCepSearch}
                                                            disabled={loadingCep || isScanningCep}
                                                            className="px-2.5 py-2 bg-blue-100 dark:bg-blue-900/20 text-blue-600 rounded-lg hover:bg-blue-200 dark:hover:bg-blue-900/40 disabled:opacity-50 transition-colors shrink-0 flex items-center justify-center"
                                                            title="Buscar CEP"
                                                        >
                                                            {loadingCep ? (
                                                                <div className="w-4 h-4 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin" />
                                                            ) : (
                                                                <Search size={16} />
                                                            )}
                                                        </button>
                                                    )}
                                                </div>

                                                <AnimatePresence>
                                                    {isScanningCep && (
                                                        <motion.div
                                                            initial={{ opacity: 0, height: 0, y: -8 }}
                                                            animate={{ opacity: 1, height: 'auto', y: 0 }}
                                                            exit={{ opacity: 0, height: 0, y: -8 }}
                                                            className="absolute left-0 min-w-[230px] top-full mt-1.5 p-2.5 rounded-lg bg-blue-50/90 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 overflow-hidden z-20 shadow-lg backdrop-blur-sm"
                                                        >
                                                            <div className="flex items-center gap-2.5">
                                                                {cepScanStatus === 'scanning' ? (
                                                                    <>
                                                                        <div className="relative w-7 h-7 flex items-center justify-center shrink-0">
                                                                            <Cpu className="text-blue-500 animate-pulse" size={18} />
                                                                        </div>
                                                                        <div className="flex-1 min-w-0">
                                                                            <div className="text-[8px] font-mono text-blue-600/70 uppercase tracking-widest">RESOLVING_LAT_LONG</div>
                                                                            <div className="text-[10px] font-mono text-blue-700 font-bold truncate">
                                                                                <DecodingText text="Consultando API Correios..." />
                                                                            </div>
                                                                        </div>
                                                                        <motion.div
                                                                            className="absolute left-0 right-0 h-[1.5px] bg-blue-400/50 shadow-[0_0_10px_rgba(96,165,250,0.8)] z-10"
                                                                            animate={{ top: ['0%', '100%', '0%'] }}
                                                                            transition={{ duration: 1.5, repeat: Infinity, ease: "linear" }}
                                                                        />
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <div className="w-7 h-7 flex items-center justify-center bg-emerald-500/20 rounded-full shrink-0">
                                                                            <CheckCircle2 className="text-emerald-500" size={18} />
                                                                        </div>
                                                                        <div>
                                                                            <div className="text-[8px] font-mono text-emerald-600 uppercase tracking-widest">OK</div>
                                                                            <div className="text-[10px] font-mono text-emerald-600 font-bold uppercase">Endereço Sincronizado</div>
                                                                        </div>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                            <div className="col-span-7 md:col-span-5">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Logradouro</label>
                                                <input
                                                    placeholder="Rua, Av..."
                                                    className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isCepSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                    value={formData.street}
                                                    onChange={e => setFormData({ ...formData, street: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-4 md:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Número</label>
                                                <input
                                                    placeholder="Nº"
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.addressNumber}
                                                    onChange={e => setFormData({ ...formData, addressNumber: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-8 md:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Complemento</label>
                                                <input
                                                    placeholder="Apto, Sala..."
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.complement}
                                                    onChange={e => setFormData({ ...formData, complement: e.target.value })}
                                                />
                                            </div>

                                            {/* Row 2: Bairro + Cidade + UF + País */}
                                            <div className="col-span-6 md:col-span-4">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Bairro</label>
                                                <input
                                                    placeholder="Bairro"
                                                    className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isCepSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                    value={formData.neighborhood}
                                                    onChange={e => setFormData({ ...formData, neighborhood: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-6 md:col-span-4">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">Cidade</label>
                                                <input
                                                    placeholder="Cidade"
                                                    className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isCepSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                    value={formData.city}
                                                    onChange={e => setFormData({ ...formData, city: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-4 md:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">
                                                    {isBrazilianAddress ? 'UF' : 'Estado/Prov'}
                                                </label>
                                                <input
                                                    placeholder={isBrazilianAddress ? 'SP' : 'Estado'}
                                                    className={`w-full py-2 px-3 text-sm rounded-lg border outline-none transition-all focus:ring-2 focus:ring-primary-500 ${isCepSynced ? 'bg-emerald-50/50 dark:bg-emerald-900/10 border-emerald-200 dark:border-emerald-800 dark:text-white' : 'bg-slate-50 dark:bg-dark-900 border-slate-200 dark:border-slate-700 dark:text-white'}`}
                                                    value={formData.state}
                                                    onChange={e => setFormData({ ...formData, state: e.target.value })}
                                                />
                                            </div>
                                            <div className="col-span-8 md:col-span-2">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-0.5">País</label>
                                                <input
                                                    placeholder="Brasil"
                                                    className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500"
                                                    value={formData.country}
                                                    onChange={e => setFormData({ ...formData, country: e.target.value })}
                                                />
                                            </div>
                                        </div>
                                    </section>

                                    {/* 4. Observações */}
                                    <section className="space-y-1.5">
                                        <h3 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-slate-100 dark:border-slate-700">
                                            <FileText size={13} /> Observações
                                        </h3>
                                        <textarea
                                            rows={2}
                                            placeholder="Anotações gerais..."
                                            className="w-full py-2 px-3 text-sm rounded-lg bg-slate-50 dark:bg-dark-900 border border-slate-200 dark:border-slate-700 outline-none dark:text-white focus:ring-2 focus:ring-primary-500 min-h-[56px] resize-y"
                                            value={formData.notes}
                                            onChange={e => setFormData({ ...formData, notes: e.target.value })}
                                        />
                                    </section>
                                </form>
                            </div>

                            <div className="px-4 md:px-5 py-3 border-t border-slate-200 dark:border-slate-700 flex gap-2.5 bg-slate-50/80 dark:bg-dark-900/50 shrink-0">
                                {isEditing && (
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(formData.id!)}
                                        className="px-3.5 py-2 text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-900/20 rounded-lg hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors"
                                        title="Excluir Contato"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowFormModal(false)}
                                    className="flex-1 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 dark:hover:text-white font-medium transition-colors"
                                >
                                    Cancelar
                                </button>
                                <button
                                    type="submit"
                                    form="clientForm"
                                    disabled={isLoading}
                                    className="flex-1 py-2 text-sm bg-primary-600 text-white rounded-lg font-bold hover:bg-primary-700 shadow-lg shadow-primary-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                                >
                                    {isLoading ? (
                                        <>
                                            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                            Processando...
                                        </>
                                    ) : (
                                        isEditing ? 'Salvar Alterações' : 'Cadastrar'
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Details Modal */}
                {
                    showDetailModal && selectedClient && (
                        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
                            <div className="bg-white dark:bg-dark-800 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden relative max-h-[90vh] overflow-y-auto custom-scrollbar">
                                <button onClick={() => setShowDetailModal(false)} className="absolute top-3 right-3 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-dark-700 text-slate-500 z-20"><X size={20} /></button>

                                <div className="p-6 pr-20 border-b border-slate-100 dark:border-slate-700 bg-slate-50 dark:bg-dark-900/50">
                                    <div className="flex items-start gap-4">
                                        <div className="w-16 h-16 bg-white dark:bg-dark-800 rounded-full flex items-center justify-center text-2xl font-bold text-slate-700 dark:text-slate-200 shadow-sm border border-slate-100 dark:border-slate-700 shrink-0">
                                            {selectedClient.name.charAt(0)}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h2 className="text-xl font-bold text-slate-900 dark:text-white leading-tight">{selectedClient.name}</h2>
                                            <div className="flex flex-wrap gap-2 mt-2">
                                                <span className="text-xs bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded text-slate-600 dark:text-slate-200 font-medium">{selectedClient.type}</span>
                                                {selectedClient.group && <span className="text-xs bg-blue-100 dark:bg-blue-900/30 px-2 py-0.5 rounded text-blue-600 dark:text-blue-300 font-medium">{selectedClient.group}</span>}
                                            </div>
                                            <div className="flex gap-2 mt-3">
                                                <button onClick={() => handleOpenEdit(selectedClient)} className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-dark-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-primary-600 hover:border-primary-200 transition-colors shadow-sm">
                                                    <Edit size={14} /> Editar
                                                </button>
                                                {selectedClient.phone && (
                                                    <button onClick={(e) => handleWhatsApp(selectedClient.phone, e)} className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-xs font-medium text-green-600 dark:text-green-400 hover:bg-green-100 transition-colors shadow-sm">
                                                        <MessageCircle size={14} /> WhatsApp
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <button onClick={() => generateQualification(selectedClient)} className="flex flex-col items-center justify-center gap-2 p-3 bg-white border border-slate-200 dark:border-slate-700 dark:bg-dark-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 dark:hover:bg-dark-700 transform active:scale-95 transition-all text-center h-full">
                                            <FileText size={18} />
                                            <span>Qualificação</span>
                                        </button>
                                        <button onClick={() => setShowPoAModal(true)} className="flex flex-col items-center justify-center gap-2 p-3 bg-white border border-slate-200 dark:border-slate-700 dark:bg-dark-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 dark:hover:bg-dark-700 transform active:scale-95 transition-all text-center h-full">
                                            <Shield size={18} />
                                            <span>Procuração</span>
                                        </button>
                                        <button onClick={() => setShowFeeModal(true)} className="flex flex-col items-center justify-center gap-2 p-3 bg-white border border-slate-200 dark:border-slate-700 dark:bg-dark-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-bold shadow-sm hover:bg-slate-50 dark:hover:bg-dark-700 transform active:scale-95 transition-all text-center h-full">
                                            <DollarSign size={18} />
                                            <span>Contrato de Honorários</span>
                                        </button>
                                    </div>
                                </div>

                                <div className="p-8 space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-lg"><Mail size={20} /></div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold">Email</p>
                                                <div className="flex items-center gap-2">
                                                    <p className="text-slate-900 dark:text-white break-all">{selectedClient.email || 'Não informado'}</p>
                                                    {selectedClient.email && (
                                                        <button onClick={(e) => handleEmail(selectedClient.email, e)} className="text-blue-600 hover:underline text-xs font-bold ml-1">Enviar</button>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-green-50 dark:bg-green-900/20 text-green-600 rounded-lg"><Phone size={20} /></div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold">Celular</p>
                                                <p className="text-slate-900 dark:text-white">{selectedClient.phone || 'Não informado'}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="p-2 bg-purple-50 dark:bg-purple-900/20 text-purple-600 rounded-lg"><FileText size={20} /></div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold">Documento</p>
                                                <p className="text-slate-900 dark:text-white font-mono">{selectedClient.document || 'Não informado'}</p>
                                            </div>
                                        </div>
                                        {(selectedClient.city || selectedClient.state || selectedClient.country) && (
                                            <div className="flex items-center gap-4">
                                                <div className="p-2 bg-orange-50 dark:bg-orange-900/20 text-orange-600 rounded-lg"><MapPin size={20} /></div>
                                                <div>
                                                    <p className="text-xs text-slate-500 uppercase font-bold">Local</p>
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-slate-900 dark:text-white">
                                                            {selectedClient.city && selectedClient.state ? `${selectedClient.city}/${selectedClient.state}` : selectedClient.city || selectedClient.state}
                                                            {selectedClient.country && selectedClient.country !== 'Brasil' ? ` - ${selectedClient.country}` : ''}
                                                        </p>
                                                        <button onClick={(e) => handleGoogleMaps(selectedClient, e)} className="text-orange-600 hover:underline text-xs font-bold ml-1 flex items-center gap-1">
                                                            <Globe size={12} /> Mapa
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {(selectedClient.phoneHome || selectedClient.phoneWork) && (
                                        <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                                            <p className="text-xs text-slate-500 uppercase font-bold mb-2">Outros Telefones</p>
                                            <div className="grid grid-cols-2 gap-4 text-sm">
                                                {selectedClient.phoneHome && <p><span className="text-slate-400">Casa:</span> {selectedClient.phoneHome}</p>}
                                                {selectedClient.phoneWork && <p><span className="text-slate-400">Trab 1:</span> {selectedClient.phoneWork}</p>}
                                                {selectedClient.phoneWork2 && <p><span className="text-slate-400">Trab 2:</span> {selectedClient.phoneWork2}</p>}
                                            </div>
                                        </div>
                                    )}

                                    {(selectedClient.street || selectedClient.zip) && (
                                        <div className="pt-4 border-t border-slate-100 dark:border-slate-700">
                                            <p className="text-xs text-slate-500 uppercase font-bold mb-1">Endereço Completo</p>
                                            <p className="text-slate-900 dark:text-white text-sm">
                                                {selectedClient.street}, nº {selectedClient.addressNumber || 'S/N'} {selectedClient.complement ? `(${selectedClient.complement})` : ''}<br />
                                                {selectedClient.neighborhood}<br />
                                                {selectedClient.city} - {selectedClient.state}, {selectedClient.country}<br />
                                                {selectedClient.country && selectedClient.country.toLowerCase() !== 'brasil' ? 'Código Postal' : 'CEP'}: {selectedClient.zip}
                                            </p>
                                        </div>
                                    )}

                                    <div className="flex items-start gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                                        <div className="p-2 bg-amber-50 dark:bg-amber-900/20 text-amber-600 rounded-lg"><Briefcase size={20} /></div>
                                        <div>
                                            <p className="text-xs text-slate-500 uppercase font-bold">Observações</p>
                                            <p className="text-slate-900 dark:text-white text-sm whitespace-pre-line mt-1">
                                                {selectedClient.notes || 'Nenhuma observação registrada.'}
                                            </p>
                                        </div>
                                    </div>
                                    {selectedClient.type === 'PF' && selectedClient.representativeQualification && (
                                        <div className="flex items-start gap-4 pt-4 border-t border-slate-100 dark:border-slate-700">
                                            <div className="p-2 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 rounded-lg"><User size={20} /></div>
                                            <div>
                                                <p className="text-xs text-slate-500 uppercase font-bold">Qualificação do Representante</p>
                                                <p className="text-slate-900 dark:text-white text-sm whitespace-pre-line mt-1">
                                                    {selectedClient.representativeQualification}
                                                </p>
                                            </div>
                                        </div>
                                    )}

                                    {(() => {
                                        const linkedCases = cases.filter(c => c.clientId === selectedClient.id || c.clientName === selectedClient.name);
                                        if (linkedCases.length === 0) return null;

                                        return (
                                            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-slate-700">
                                                <div className="flex items-center gap-2 mb-4">
                                                    <Briefcase size={16} className="text-slate-400" />
                                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Processos Vinculados ({linkedCases.length})</h3>
                                                </div>
                                                <div className="space-y-3">
                                                    {linkedCases.map(c => (
                                                        <div key={c.id} className="bg-slate-50 dark:bg-dark-900/50 p-3 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 group">
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-2 mb-1">
                                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono bg-white dark:bg-dark-800 px-2 py-0.5 rounded shadow-sm">
                                                                        {c.number || 'Sem número'}
                                                                    </span>
                                                                    {c.status && (
                                                                        <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded 
                                                                            ${c.status === 'Ativo' ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' : ''}
                                                                            ${c.status === 'Encerrado' ? 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300' : ''}
                                                                            ${c.status === 'Suspenso' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' : ''}
                                                                        `}>
                                                                            {c.status}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <p className="text-xs text-slate-800 dark:text-slate-200 font-medium truncate">
                                                                    {c.clientName} X {c.opposingParty}
                                                                </p>
                                                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                                                    {c.court} - {c.city}, {c.uf}
                                                                </p>
                                                            </div>
                                                            <button
                                                                onClick={() => handleNavigateToCase(c.id!)}
                                                                className="flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-dark-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-primary-600 hover:border-primary-200 hover:bg-primary-50 dark:hover:bg-primary-900/20 transition-all shadow-sm shrink-0 whitespace-nowrap"
                                                            >
                                                                <ExternalLink size={14} /> Acessar
                                                            </button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>

                                {selectedClient.createdAt && (
                                    <div className="px-8 pb-8 text-xs text-slate-400 flex items-center gap-2">
                                        <CalendarIcon size={12} /> Cadastrado em {new Date(selectedClient.createdAt).toLocaleDateString('pt-BR')}
                                    </div>
                                )}
                            </div>
                        </div>
                    )
                }

                {/* Qualification Modal */}
                {
                    showQualificationModal && (
                        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in">
                            <div className="bg-white dark:bg-dark-800 w-full max-w-xl rounded-2xl shadow-2xl p-6 border border-slate-200 dark:border-slate-700">
                                <div className="flex justify-between items-center mb-4">
                                    <h3 className="font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2"><FileText size={20} className="text-primary-500" /> Qualificação Gerada</h3>
                                    <button onClick={() => setShowQualificationModal(false)}><X className="text-slate-400 hover:text-slate-600" /></button>
                                </div>
                                <div className="bg-slate-100 dark:bg-dark-900 p-4 rounded-lg border border-slate-200 dark:border-slate-700 mb-6">
                                    <p className="text-sm font-serif leading-relaxed text-slate-800 dark:text-slate-200 text-justify">
                                        {generatedQualification}
                                    </p>
                                </div>
                                <button onClick={copyToClipboard} className="w-full py-3 bg-slate-900 text-white dark:bg-white dark:text-slate-900 rounded-lg font-bold shadow-lg transform active:scale-95 transition-all">
                                    Copiar Texto
                                </button>
                            </div>
                        </div>
                    )
                }


                <PowerOfAttorneyModal
                    isOpen={showPoAModal}
                    onClose={() => setShowPoAModal(false)}
                    client={selectedClient}
                    teamMembers={teamMembers}
                    cases={cases}
                />

                <FeeContractModal
                    isOpen={showFeeModal}
                    onClose={() => setShowFeeModal(false)}
                    client={selectedClient}
                    teamMembers={teamMembers}
                    cases={cases}
                />

            </div>
        </div>
    );
};
