
import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { Case, Client, Deadline, CaseStatus, User, Appointment, Holiday, TeamMember, ActivityLog, Receipt } from '../types';
import { DEFAULT_HOLIDAYS } from '../utils/dateUtils';
import { supabase } from '../utils/supabaseClient';
import { compressAvatarDataUrl } from '../utils/imageUtils';

interface StoreContextType {
  cases: Case[];
  setCases: React.Dispatch<React.SetStateAction<Case[]>>;
  addCase: (c: Case) => void;
  updateCase: (c: Case) => void;
  deleteCase: (id: string) => void;
  importCases: (newCases: Case[]) => Promise<{ added: number; skipped: number }>;
  clearCases: () => void;

  clients: Client[];
  setClients: React.Dispatch<React.SetStateAction<Client[]>>;
  addClient: (c: Client) => void;
  updateClient: (c: Client) => void;
  deleteClient: (id: string) => void;
  importClients: (newClients: Client[]) => Promise<{ added: number; skipped: number }>;
  clearClients: () => void;

  teamMembers: TeamMember[];
  setTeamMembers: React.Dispatch<React.SetStateAction<TeamMember[]>>;
  addTeamMember: (t: TeamMember) => void;
  updateTeamMember: (t: TeamMember) => void;
  deleteTeamMember: (id: string) => void;
  importTeamMembers: (newMembers: TeamMember[]) => Promise<{ added: number; skipped: number }>;
  clearTeamMembers: () => void;

  deadlines: Deadline[];
  setDeadlines: React.Dispatch<React.SetStateAction<Deadline[]>>;
  addDeadline: (d: Deadline) => void;
  updateDeadline: (d: Deadline) => void;
  toggleDeadline: (id: string) => void;
  updateDeadlineStatus: (id: string, status: 'Pending' | 'Done' | 'Canceled') => void;
  deleteDeadline: (id: string) => void;
  importDeadlines: (newDeadlines: Deadline[]) => Promise<{ added: number; skipped: number }>;
  clearDeadlines: () => void;

  appointments: Appointment[];
  addAppointment: (a: Appointment) => void;
  importAppointments: (newAppointments: Appointment[]) => Promise<{ added: number; skipped: number }>;

  holidays: Holiday[];
  setHolidays: React.Dispatch<React.SetStateAction<Holiday[]>>;
  addHoliday: (holiday: { date: string; name: string }) => Promise<boolean>;
  updateHoliday: (idOrOldDate: string, updated: { date: string; name: string }) => Promise<boolean>;
  deleteHoliday: (idOrDate: string) => Promise<void>;
  importHolidays: (newHolidays: Holiday[]) => Promise<{ added: number; skipped: number }>;
  resetHolidays: () => Promise<void>;

  receipts: Receipt[];
  addReceipt: (r: Receipt) => Promise<void>;
  updateReceipt: (r: Receipt) => Promise<void>;
  deleteReceipt: (id: string) => Promise<void>;

  currentUser: User | null;
  login: (email: string, password?: string) => Promise<void>;
  signUp: (email: string, password: string, fullName: string) => Promise<void>;
  logout: () => void;

  theme: 'light' | 'hybrid';
  setTheme: (theme: 'light' | 'hybrid') => void;
  toggleTheme: () => void;
  isDarkMode: boolean;

  notifications: { id: string, msg: string, type: 'info' | 'warning' | 'success' }[];
  addNotification: (msg: string, type?: 'info' | 'warning' | 'success') => void;
  clearNotification: (id: string) => void;

  isLoading: boolean;
  setIsLoading: (val: boolean) => void;

  exportData: () => void;
  syncData: () => Promise<void>;

  activityLogs: ActivityLog[];
  fetchActivityLogs: () => Promise<void>;
  clearActivityLogs: () => Promise<void>;

  pendingAction: string | null;
  setPendingAction: (action: string | null) => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

// Initial Data
const INITIAL_CASES: Case[] = [
  {
    id: '1',
    number: '0001234-88.2024.8.19.0045',
    title: 'Silva vs Construtora Viver',
    clientName: 'João da Silva',
    clientId: '1',
    clientPosition: 'Ativo',
    opposingParty: 'Construtora Viver Bem S.A.',
    court: '2ª Vara Cível',
    uf: 'RJ',
    city: 'Resende',
    area: 'Cível',
    folderNumber: 'CIV-2024-001',
    status: CaseStatus.Active,
    value: 150000,
    valueDate: '2024-01-10',
    lastUpdate: '2024-12-01',
    tags: ['Imobiliário', 'Danos Morais'],
    history: []
  },
  {
    id: '2',
    number: '0055111-22.2023.8.26.0100',
    title: 'Tech Solutions vs Fazenda Pública',
    clientName: 'Tech Solutions Ltda',
    clientId: '3',
    clientPosition: 'Ativo',
    opposingParty: 'Fazenda Pública do Estado de SP',
    court: '10ª Vara de Fazenda Pública',
    uf: 'SP',
    city: 'São Paulo',
    area: 'Tributário',
    status: CaseStatus.Archived,
    value: 450000,
    lastUpdate: '2024-11-15',
    tags: ['Tributário', 'ICMS'],
    history: []
  },
  {
    id: '3',
    number: '0009988-77.2024.8.19.0001',
    title: 'Inventário de Roberto Gomes',
    clientName: 'Espólio de Roberto Gomes',
    clientId: '4',
    clientPosition: 'Ativo',
    opposingParty: '-',
    court: '1ª Vara de Órfãos e Sucessões',
    uf: 'RJ',
    city: 'Rio de Janeiro',
    area: 'Família',
    folderNumber: 'INV-003',
    status: CaseStatus.Active,
    value: 1200000,
    lastUpdate: '2024-10-20',
    tags: ['Inventário', 'Bens'],
    history: []
  },
  {
    id: '4',
    number: '5001122-33.2025.4.02.5101',
    title: 'Maria Luiza vs INSS',
    clientName: 'Maria Luiza Santos',
    clientId: '2',
    clientPosition: 'Ativo',
    opposingParty: 'Instituto Nacional do Seguro Social',
    court: '5ª Vara Federal',
    uf: 'RJ',
    city: 'Resende',
    area: 'Previdenciário',
    status: CaseStatus.Active,
    lastUpdate: '2024-12-15',
    tags: ['Aposentadoria'],
    history: []
  },
];

// Helper to get today string
const getToday = () => new Date().toISOString().split('T')[0];
const getFutureDate = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
};

const INITIAL_DEADLINES: Deadline[] = [
  // HOJE (3 Prazos)
  { id: '1', title: 'Embargos de Declaração', caseTitle: 'Silva vs Banco X', dueDate: getToday(), startTime: '14:00', isDone: false, status: 'Pending', priority: 'High', type: 'Prazo Processual', caseId: '1' },
  { id: '2', title: 'Audiência de Instrução', caseTitle: 'Santos vs Tech Corp', dueDate: getToday(), startTime: '15:30', isDone: false, status: 'Pending', priority: 'High', type: 'Audiência', caseId: '2' },
  { id: '3', title: 'Pagamento de Custas', caseTitle: 'Construtora Sol vs União', dueDate: getToday(), startTime: '17:00', isDone: false, status: 'Pending', priority: 'Medium', type: 'Administrativo', caseId: '3' },

  // FUTUROS
  { id: '4', title: 'Contestação', caseTitle: 'Indústria Beta vs Estado', dueDate: getFutureDate(1), startTime: '09:00', isDone: false, status: 'Pending', priority: 'High', type: 'Prazo Processual', caseId: '4' },
  { id: '5', title: 'Réplica', caseTitle: 'Silva vs Banco X', dueDate: getFutureDate(3), startTime: '18:00', isDone: false, status: 'Pending', priority: 'Medium', type: 'Prazo Processual', caseId: '1' },
  { id: '6', title: 'Reunião com Cliente', caseTitle: 'Santos vs Tech Corp', dueDate: getFutureDate(5), startTime: '10:00', isDone: false, status: 'Pending', priority: 'Low', type: 'Administrativo', caseId: '2' },

  // PASSADOS / CONCLUÍDOS
  { id: '7', title: 'Protocolar Recurso', caseTitle: 'Santos vs Tech Corp', dueDate: '2024-05-25', isDone: true, status: 'Done', priority: 'High', type: 'Prazo Processual', caseId: '2' },
  { id: '8', title: 'Cálculo de Liquidação', caseTitle: 'Construtora Sol vs União', dueDate: '2024-05-20', isDone: false, status: 'Canceled', priority: 'Medium', type: 'Prazo Processual', caseId: '3' },
];

const INITIAL_CLIENTS: Client[] = [
  {
    id: '1',
    name: 'João da Silva',
    email: 'joao.silva@email.com',
    phone: '(24) 99999-1234',
    document: '123.456.789-00',
    type: 'Pessoa Física',
    createdAt: '2024-01-15',
    notes: 'Cliente antigo. Contato preferencial por WhatsApp.',
    nationality: 'Brasileiro',
    maritalStatus: 'Casado',
    profession: 'Engenheiro Civil',
    rg: '12.345.678-9',
    birthDate: '1980-05-15',
    gender: 'Masculino',
    street: 'Rua das Magnólias',
    addressNumber: '123',
    neighborhood: 'Cidade Alegria',
    city: 'Resende',
    state: 'RJ',
    zip: '27525-000',
    country: 'Brasil'
  },
  {
    id: '2',
    name: 'Maria Luiza Santos',
    email: 'maria.luiza@email.com',
    phone: '(24) 98888-5678',
    document: '321.654.987-11',
    type: 'Pessoa Física',
    createdAt: '2024-02-20',
    nationality: 'Brasileira',
    maritalStatus: 'Casada',
    profession: 'Médica',
    gender: 'Feminino',
    rg: '20.555.444-X',
    birthDate: '1982-10-10',
    street: 'Av. Nova Resende',
    addressNumber: '400',
    complement: 'Apto 22 - Bloco B',
    neighborhood: 'Centro',
    city: 'Resende',
    state: 'RJ',
    zip: '27511-200',
    country: 'Brasil'
  },
  {
    id: '3',
    name: 'Tech Solutions Ltda',
    email: 'financeiro@techsolutions.com',
    phone: '(11) 3333-3333',
    document: '12.345.678/0001-90',
    type: 'Pessoa Jurídica',
    createdAt: '2023-11-10',
    representative: 'Carlos Eduardo Souza',
    representativeQualification: 'Brasileiro, casado, empresário, portador do RG 111.222.333-4 e CPF 000.111.222-33, residente e domiciliado na Rua X, SP',
    representativeGender: 'Masculino',
    street: 'Av. Paulista',
    addressNumber: '1000',
    complement: 'Conj 501',
    neighborhood: 'Bela Vista',
    city: 'São Paulo',
    state: 'SP',
    zip: '01310-100',
    country: 'Brasil'
  },
  {
    id: '4',
    name: 'Espólio de Roberto Gomes',
    email: 'ana.gomes@email.com',
    phone: '(21) 97777-1212',
    document: '987.654.321-00',
    type: 'Espólio',
    createdAt: '2024-03-05',
    representative: 'Ana Gomes (Inventariante)',
    representativeQualification: 'Brasileira, viúva, aposentada, portadora do RG 55.666.777-8 e CPF 999.888.777-66, residente à Rua Copacabana, 55, Rio de Janeiro',
    representativeGender: 'Feminino',
    street: 'Rua das Palmeiras',
    addressNumber: '50',
    neighborhood: 'Leblon',
    city: 'Rio de Janeiro',
    state: 'RJ',
    zip: '22440-000',
    country: 'Brasil'
  },
  {
    id: '5',
    name: 'Pedro Henrique (Menor)',
    email: 'mae.responsavel@email.com',
    phone: '(24) 99988-7766',
    document: '555.444.333-22',
    type: 'Pessoa Física',
    createdAt: '2024-06-01',
    gender: 'Masculino',
    birthDate: '2015-05-20',
    notes: 'Menor impúbere. Representado pela mãe.',
    representative: 'Juliana Oliveira',
    representativeQualification: 'Brasileira, solteira, professora, portadora do RG 33.333.333-3 e CPF 333.333.333-33',
    street: 'Rua da Escola',
    addressNumber: '10',
    neighborhood: 'Jardim Brasília',
    city: 'Resende',
    state: 'RJ',
    zip: '27500-000'
  }
];

const INITIAL_TEAM: TeamMember[] = [
  {
    id: '1',
    name: 'Dr. Admin',
    role: 'Sócio Fundador',
    email: 'admin@lexprime.com',
    phone: '(11) 99999-0000',
    active: true,
    joinDate: '2020-01-01',
    oab: '123.456/SP',
    photo: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80',
    addressCity: 'São Paulo', addressState: 'SP'
  },
  {
    id: '2',
    name: 'Ana Pereira',
    role: 'Advogada Júnior',
    email: 'ana@lexprime.com',
    phone: '(11) 98888-1111',
    active: true,
    joinDate: '2023-05-10',
    oab: '222.333/SP',
    photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80',
    addressCity: 'Campinas', addressState: 'SP'
  },
  {
    id: '3',
    name: 'Carlos Souza',
    role: 'Financeiro',
    email: 'financeiro@lexprime.com',
    phone: '(11) 97777-2222',
    active: true,
    joinDate: '2022-03-15',
    photo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80',
    addressCity: 'São Paulo', addressState: 'SP'
  },
  {
    id: '4',
    name: 'Beatriz Lima',
    role: 'Secretária',
    email: 'contato@lexprime.com',
    phone: '(11) 3333-4444',
    active: true,
    joinDate: '2021-08-01',
    photo: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?ixlib=rb-4.0.3&auto=format&fit=crop&w=256&q=80',
    addressCity: 'Guarulhos', addressState: 'SP'
  },
];

function safeGetStorage<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch (err) {
    console.warn(`Erro ao ler localStorage (${key}):`, err);
    return fallback;
  }
}

function safeSetStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`Erro ao salvar localStorage (${key}):`, err);
    if (key === 'lexprime_team' && Array.isArray(value)) {
      try {
        const lightTeam = value.map((m: any) =>
          typeof m?.photo === 'string' && m.photo.length > 50000 ? { ...m, photo: undefined } : m
        );
        localStorage.setItem(key, JSON.stringify(lightTeam));
      } catch {
        // Ignora se o storage estiver cheio; os dados permanecem no Supabase
      }
    }
  }
}

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // State with lazy initialization for persistence
  const [cases, setCases] = useState<Case[]>(() => safeGetStorage('lexprime_cases', INITIAL_CASES));

  const [clients, setClients] = useState<Client[]>(() => safeGetStorage('lexprime_clients', INITIAL_CLIENTS));

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>(() => safeGetStorage('lexprime_team', INITIAL_TEAM));

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);

  const [deadlines, setDeadlines] = useState<Deadline[]>(() => safeGetStorage('lexprime_deadlines', INITIAL_DEADLINES));

  const [appointments, setAppointments] = useState<Appointment[]>(() => safeGetStorage('lexprime_appointments', []));

  const [holidays, setHolidays] = useState<Holiday[]>(() => safeGetStorage('lexprime_holidays', DEFAULT_HOLIDAYS));

  const [receipts, setReceipts] = useState<Receipt[]>(() => safeGetStorage('lexprime_receipts', []));

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [theme, setTheme] = useState<'light' | 'hybrid'>(() => {
    try {
      const saved = localStorage.getItem('lexprime_theme');
      if (saved === 'hybrid') return saved as any;
    } catch {}
    return 'light';
  });
  const isDarkMode = false;
  const [notifications, setNotifications] = useState<{ id: string, msg: string, type: 'info' | 'warning' | 'success' }[]>([]);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Persistence Effects
  useEffect(() => {
    safeSetStorage('lexprime_cases', cases);
  }, [cases]);

  useEffect(() => {
    safeSetStorage('lexprime_clients', clients);
  }, [clients]);

  useEffect(() => {
    safeSetStorage('lexprime_team', teamMembers);
  }, [teamMembers]);

  useEffect(() => {
    safeSetStorage('lexprime_deadlines', deadlines);
  }, [deadlines]);

  useEffect(() => {
    safeSetStorage('lexprime_appointments', appointments);
  }, [appointments]);

  useEffect(() => {
    safeSetStorage('lexprime_holidays', holidays);
  }, [holidays]);

  useEffect(() => {
    safeSetStorage('lexprime_receipts', receipts);
  }, [receipts]);

  useEffect(() => {
    const fetchData = async () => {
      if (!currentUser) return;

      setIsLoading(true);
      try {
        const [
          { data: cData },
          { data: clData },
          { data: tData },
          { data: dData },
          { data: aData },
          { data: hData },
          { data: lData },
          { data: rData }
        ] = await Promise.all([
          supabase.from('cases').select('*'),
          supabase.from('clients').select('*'),
          supabase.from('team_members').select('*'),
          supabase.from('deadlines').select('*'),
          supabase.from('appointments').select('*'),
          supabase.from('holidays').select('*'),
          supabase.from('activity_logs').select('*').order('created_at', { ascending: false }),
          supabase.from('receipts').select('*').order('created_at', { ascending: false })
        ]);

        if (rData) {
          setReceipts(rData.map((r: any) => ({
            id: r.id,
            receiptNumber: r.receipt_number,
            receiptDate: r.receipt_date,
            city: r.city,
            emitterName: r.emitter_name,
            emitterOab: r.emitter_oab || '',
            emitterDocument: r.emitter_document || '',
            payerName: r.payer_name,
            payerDocument: r.payer_document || '',
            payerAddress: r.payer_address || '',
            amount: Number(r.amount || 0),
            amountInWords: r.amount_in_words,
            isAccountability: Boolean(r.is_accountability),
            grossAmount: r.gross_amount !== null && r.gross_amount !== undefined ? Number(r.gross_amount) : undefined,
            retainedFees: r.retained_fees !== null && r.retained_fees !== undefined ? Number(r.retained_fees) : undefined,
            reimbursedCosts: r.reimbursed_costs !== null && r.reimbursed_costs !== undefined ? Number(r.reimbursed_costs) : undefined,
            netAmount: r.net_amount !== null && r.net_amount !== undefined ? Number(r.net_amount) : undefined,
            nature: r.nature,
            condition: r.condition || '',
            caseNumber: r.case_number || '',
            court: r.court || '',
            description: r.description,
            paymentMethod: r.payment_method,
            paymentDetails: r.payment_details || '',
            notes: r.notes || '',
            layoutMode: (r.layout_mode === 'one-copy' ? 'one-copy' : 'two-copy'),
            createdBy: r.created_by,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          })));
        }

        if (lData) {
          setActivityLogs(lData.map((log: any) => ({
            id: log.id,
            createdAt: log.created_at,
            userId: log.user_id,
            userName: log.user_name,
            action: log.action as any,
            tableName: log.table_name,
            recordId: log.record_id,
            details: log.details
          })));
        }

        // Merge Strategy: Only overwrite local if cloud has data, or if local is empty
        if (cData && (cData.length > 0 || cases.length === 0)) {
          setCases(cData.map((c: any) => ({
            ...c,
            clientId: c.client_id,
            clientName: c.client_name,
            clientPosition: c.client_position,
            opposingParty: c.opposing_party,
            folderNumber: c.folder_number,
            parentId: c.parent_id,
            relatedType: c.related_type,
            valueDate: c.value_date,
            lastUpdate: c.last_update,
            tribunal: c.tribunal,
            subject: c.subject,
            probability: c.probability,
            createdBy: c.created_by,
          })));
        }

        if (clData && (clData.length > 0 || clients.length === 0)) {
          setClients(clData.map((c: any) => ({
            ...c,
            group: c.group_name,
            representativeGender: c.representative_gender,
            representativeId: c.representative_id,
            representativeQualification: c.representative_qualification,
            representativeAddress: c.representative_address,
            addressNumber: c.address_number,
            birthDate: c.birth_date,
            createdBy: c.created_by,
          })));
        }

        if (tData && (tData.length > 0 || teamMembers.length === 0)) {
          setTeamMembers(tData.map((t: any) => ({
            ...t,
            photo: t.photo_url,
            joinDate: t.join_date,
            addressStreet: t.address_street,
            addressNumber: t.address_number,
            addressComplement: t.address_complement,
            addressNeighborhood: t.address_neighborhood,
            addressCity: t.address_city,
            addressState: t.address_state,
            addressZip: t.address_zip,
            avatarColor: t.avatar_color,
          })));

          // Auto-compress oversized Base64 avatars already stored in Supabase
          tData.forEach((t: any) => {
            if (typeof t.photo_url === 'string' && t.photo_url.startsWith('data:image/') && t.photo_url.length > 100000) {
              compressAvatarDataUrl(t.photo_url)
                .then(async (compressed) => {
                  if (compressed && compressed.length < t.photo_url.length) {
                    setTeamMembers(prev => prev.map(m => m.id === t.id ? { ...m, photo: compressed } : m));
                    await supabase.from('team_members').update({ photo_url: compressed }).eq('id', t.id);
                  }
                })
                .catch(err => console.warn('Failed to auto-compress oversized avatar:', err));
            }
          });
        }

        if (dData && (dData.length > 0 || deadlines.length === 0)) {
          setDeadlines(dData.map((d: any) => ({
            ...d,
            caseId: d.case_id,
            caseTitle: d.case_title,
            customerName: d.customer_name,
            dueDate: d.due_date,
            startDate: d.start_date,
            startTime: d.start_time,
            countType: d.count_type,
            isDone: d.is_done,
            court: d.court,
            city: d.city,
            uf: d.uf,
            createdBy: d.created_by,
            assignedIds: d.assigned_ids || [],
          })));
        }

        if (aData && (aData.length > 0 || appointments.length === 0)) {
          setAppointments(aData.map((a: any) => ({
            ...a,
            date: a.appointment_date,
            caseId: a.case_id,
          })));
        }

        if (hData && (hData.length > 0 || holidays.length === 0)) {
          setHolidays(hData.map((h: any) => ({
            id: h.id,
            date: h.holiday_date,
            name: h.name
          })));
        }

      } catch (error) {
        console.error('Error fetching data from Supabase:', error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [currentUser]);

  // Sync to local storage as backup
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    safeSetStorage('lexprime_theme', theme);
  }, [theme]);

  // Auth Listener
  useEffect(() => {
    const fetchUserRole = async (user: any) => {
      const { data } = await supabase.from('team_members').select('role, name, is_admin, avatar_color, photo_url, initials').eq('email', user.email).single() as { data: any };
      setCurrentUser({
        id: user.id,
        name: user.user_metadata.full_name || data?.name || 'Usuário',
        email: user.email || '',
        role: data?.role || 'user',
        isAdmin: data?.is_admin || false,
        avatarColor: data?.avatar_color || 'blue',
        photo: data?.photo_url,
        initials: data?.initials
      });
    };

    // Check current session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchUserRole(session.user);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchUserRole(session.user);
      } else {
        setCurrentUser(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Actions
  const login = async (email: string, password?: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: password || '',
      });

      if (error) throw error;

      if (data.user) {
        addNotification(`Bem-vindo de volta!`, 'success');
      }
    } catch (err: any) {
      addNotification(`Erro no login: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      });

      if (error) throw error;

      if (data.user) {
        addNotification('Conta criada! Verifique seu e-mail para confirmar.', 'success');
      }
    } catch (err: any) {
      addNotification(`Erro ao criar conta: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      setCurrentUser(null);
      addNotification('Sessão encerrada.', 'info');
    } catch (err: any) {
      addNotification(`Erro ao sair: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const isUUID = (id: string) => {
    if (!id) return false;
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    return uuidRegex.test(id);
  };

  const ensureUUID = (id?: string) => {
    if (id && isUUID(id)) return id;
    return crypto.randomUUID();
  };

  const toUUID = (id?: string) => {
    if (id && isUUID(id)) return id;
    return null;
  };

  const addCase = async (newCase: Case) => {
    setIsLoading(true);

    // Try to resolve client ID if missing
    let resolvedClientId = newCase.clientId;
    if (!resolvedClientId || !isUUID(resolvedClientId)) {
      const client = clients.find(c => c.name === newCase.clientName);
      if (client) resolvedClientId = client.id;
    }

    const updatedCase = {
      ...newCase,
      id: ensureUUID(newCase.id),
      clientId: resolvedClientId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('cases').insert({
        id: updatedCase.id,
        number: updatedCase.number,
        title: updatedCase.title,
        client_id: toUUID(updatedCase.clientId),
        client_name: updatedCase.clientName,
        client_position: updatedCase.clientPosition,
        opposing_party: updatedCase.opposingParty,
        court: updatedCase.court,
        uf: updatedCase.uf,
        city: updatedCase.city,
        area: updatedCase.area,
        folder_number: updatedCase.folderNumber || null,
        parent_id: toUUID(updatedCase.parentId),
        related_type: updatedCase.relatedType || null,
        value: updatedCase.value,
        value_date: updatedCase.valueDate || null,
        status: updatedCase.status,
        last_update: updatedCase.lastUpdate,
        tags: updatedCase.tags,
        tribunal: updatedCase.tribunal || null,
        subject: updatedCase.subject || null,
        probability: updatedCase.probability || null,
        description: updatedCase.description,
        occurrences: updatedCase.occurrences,
        history: updatedCase.history,
        created_at: updatedCase.createdAt,
        updated_at: updatedCase.updatedAt
      });
      if (error) throw error;
      setCases(prev => [updatedCase, ...prev]);
      addNotification('Processo criado com sucesso!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao criar processo: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const updateCase = async (updatedCase: Case) => {
    setIsLoading(true);

    // Try to resolve client ID if missing
    let resolvedClientId = updatedCase.clientId;
    if (!resolvedClientId || !isUUID(resolvedClientId)) {
      const client = clients.find(c => c.name === updatedCase.clientName);
      if (client) resolvedClientId = client.id;
    }

    const updated = {
      ...updatedCase,
      clientId: resolvedClientId,
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('cases').update({
        number: updated.number,
        title: updated.title,
        client_id: toUUID(updated.clientId),
        client_name: updated.clientName,
        client_position: updated.clientPosition,
        opposing_party: updated.opposingParty,
        court: updated.court,
        uf: updated.uf,
        city: updated.city,
        area: updated.area,
        folder_number: updated.folderNumber || null,
        parent_id: toUUID(updated.parentId),
        related_type: updated.relatedType || null,
        value: updated.value,
        value_date: updated.valueDate || null,
        status: updated.status,
        last_update: updated.lastUpdate,
        tags: updated.tags,
        tribunal: updated.tribunal || null,
        subject: updated.subject || null,
        probability: updated.probability || null,
        description: updated.description,
        occurrences: updated.occurrences,
        history: updated.history,
        updated_at: updated.updatedAt
      }).eq('id', updated.id);

      if (error) throw error;
      setCases(prev => prev.map(c => c.id === updated.id ? updated : c));
      addNotification('Processo atualizado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao atualizar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const deleteCase = async (id: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('cases').delete().eq('id', id);
      if (error) throw error;
      setCases(prev => prev.filter(c => c.id !== id));
      addNotification('Processo removido.', 'warning');
    } catch (err: any) {
      addNotification(`Erro ao remover: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importCases = async (newCases: Case[]): Promise<{ added: number; skipped: number }> => {
    const existingNumbers = new Set(cases.map(c => (c.number || '').replace(/\D/g, '') || (c.number || '').trim().toLowerCase()));
    const existingIds = new Set(cases.map(c => c.id));
    const validClientIds = new Set(clients.map(c => c.id));
    const nowIso = new Date().toISOString();

    const toAdd: Case[] = [];
    for (const raw of newCases) {
      const numKey = (raw.number || '').replace(/\D/g, '') || (raw.number || '').trim().toLowerCase();
      if (!numKey || existingNumbers.has(numKey)) continue;
      existingNumbers.add(numKey);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      let resolvedClientId = raw.clientId && isUUID(raw.clientId) ? raw.clientId : '';
      if (!resolvedClientId || !validClientIds.has(resolvedClientId)) {
        const matchedClient = clients.find(c => c.name.trim().toLowerCase() === (raw.clientName || '').trim().toLowerCase());
        resolvedClientId = matchedClient && isUUID(matchedClient.id) ? matchedClient.id : '';
      }

      toAdd.push({
        ...raw,
        id,
        clientId: resolvedClientId || undefined,
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newCases.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Nenhum processo novo encontrado na importação.', 'info');
      return { added: 0, skipped };
    }

    const allValidCaseIds = new Set([...cases.map(c => c.id), ...toAdd.map(c => c.id)]);

    setIsLoading(true);
    try {
      const payload = toAdd.map(c => ({
        id: c.id,
        number: c.number,
        title: c.title,
        client_id: c.clientId && validClientIds.has(c.clientId) ? toUUID(c.clientId) : null,
        client_name: c.clientName,
        client_position: c.clientPosition || 'Ativo',
        opposing_party: c.opposingParty || '',
        court: c.court || '',
        uf: c.uf || '',
        city: c.city || '',
        area: c.area || '',
        folder_number: c.folderNumber || null,
        parent_id: c.parentId && allValidCaseIds.has(c.parentId) ? toUUID(c.parentId) : null,
        related_type: c.relatedType || null,
        value: c.value || 0,
        value_date: c.valueDate || null,
        status: c.status || CaseStatus.Active,
        last_update: c.lastUpdate || nowIso,
        tags: c.tags || [],
        tribunal: c.tribunal || null,
        subject: c.subject || null,
        probability: c.probability || null,
        description: c.description || '',
        occurrences: c.occurrences || [],
        history: c.history || [],
        created_at: c.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('cases').upsert(payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;

      setCases(prev => [...toAdd, ...prev]);
      addNotification(`${toAdd.length} novos processos importados e salvos!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao importar processos: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const clearCases = () => {
    if (window.confirm('Tem certeza que deseja excluir TODOS os processos? Esta ação não pode ser desfeita.')) {
      setCases([]); // Local clear, sync is manual
      addNotification('Lista local limpa.', 'warning');
    }
  };

  const addClient = async (newClient: Client) => {
    setIsLoading(true);
    const updatedClient = {
      ...newClient,
      id: ensureUUID(newClient.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('clients').insert({
        id: updatedClient.id,
        name: updatedClient.name,
        document: updatedClient.document,
        type: updatedClient.type,
        email: updatedClient.email,
        phone: updatedClient.phone,
        group_name: updatedClient.group,
        nationality: updatedClient.nationality,
        marital_status: updatedClient.maritalStatus,
        profession: updatedClient.profession,
        rg: updatedClient.rg,
        birth_date: updatedClient.birthDate || null,
        gender: updatedClient.gender,
        representative: updatedClient.representative,
        representative_gender: updatedClient.representativeGender,
        representative_id: updatedClient.representativeId,
        representative_qualification: updatedClient.representativeQualification,
        representative_address: updatedClient.representativeAddress,
        street: updatedClient.street,
        address_number: updatedClient.addressNumber,
        complement: updatedClient.complement,
        neighborhood: updatedClient.neighborhood,
        city: updatedClient.city,
        state: updatedClient.state,
        zip: updatedClient.zip,
        notes: updatedClient.notes,
        created_at: updatedClient.createdAt,
        updated_at: updatedClient.updatedAt
      });
      if (error) throw error;
      setClients(prev => [updatedClient, ...prev]);
      addNotification('Contato criado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao criar contato: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const updateClient = async (updatedClient: Client) => {
    setIsLoading(true);
    const updated = {
      ...updatedClient,
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('clients').update({
        name: updated.name,
        document: updated.document,
        type: updated.type,
        email: updated.email,
        phone: updated.phone,
        group_name: updated.group,
        nationality: updated.nationality,
        marital_status: updated.maritalStatus,
        profession: updated.profession,
        rg: updated.rg,
        birth_date: updated.birthDate || null,
        gender: updated.gender,
        representative: updated.representative,
        representative_gender: updated.representativeGender,
        representative_id: updated.representativeId,
        representative_qualification: updated.representativeQualification,
        representative_address: updated.representativeAddress,
        street: updated.street,
        address_number: updated.addressNumber,
        complement: updated.complement,
        neighborhood: updated.neighborhood,
        city: updated.city,
        state: updated.state,
        zip: updated.zip,
        notes: updated.notes,
        updated_at: updated.updatedAt
      }).eq('id', updated.id);

      if (error) throw error;

      // Update linked cases in Supabase and local state
      try {
        await supabase.from('cases').update({ client_name: updated.name }).eq('client_id', updated.id);
        setCases(prev => prev.map(c => c.clientId === updated.id ? { ...c, clientName: updated.name } : c));
      } catch (caseErr) {
        console.error('Error updating client name on cases:', caseErr);
      }

      setClients(prev => prev.map(c => c.id === updated.id ? updated : c));
      addNotification('Contato atualizado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao atualizar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const deleteClient = async (id: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('clients').delete().eq('id', id);
      if (error) throw error;
      setClients(prev => prev.filter(c => c.id !== id));
      addNotification('Contato removido.', 'info');
    } catch (err: any) {
      addNotification(`Erro ao remover: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importClients = async (newClients: Client[]): Promise<{ added: number; skipped: number }> => {
    const existingKeys = new Set(clients.map(c => {
      const doc = c.document?.replace(/\D/g, '');
      return doc || `name:${c.name.toLowerCase().trim()}`;
    }));
    const existingIds = new Set(clients.map(c => c.id));
    const nowIso = new Date().toISOString();

    const toAdd: Client[] = [];
    for (const raw of newClients) {
      const doc = raw.document?.replace(/\D/g, '');
      const key = doc || `name:${(raw.name || '').toLowerCase().trim()}`;
      if (!raw.name || existingKeys.has(key)) continue;
      existingKeys.add(key);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      toAdd.push({
        ...raw,
        id,
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newClients.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Nenhum contato novo encontrado.', 'info');
      return { added: 0, skipped };
    }

    setIsLoading(true);
    try {
      const payload = toAdd.map(c => ({
        id: c.id,
        name: c.name,
        document: c.document || '',
        type: c.type || 'Pessoa Física',
        email: c.email || '',
        phone: c.phone || '',
        group_name: c.group || null,
        nationality: c.nationality || null,
        marital_status: c.maritalStatus || null,
        profession: c.profession || null,
        rg: c.rg || null,
        birth_date: c.birthDate || null,
        gender: c.gender || null,
        representative: c.representative || null,
        representative_gender: c.representativeGender || null,
        representative_id: c.representativeId || null,
        representative_qualification: c.representativeQualification || null,
        representative_address: c.representativeAddress || null,
        street: c.street || null,
        address_number: c.addressNumber || null,
        complement: c.complement || null,
        neighborhood: c.neighborhood || null,
        city: c.city || null,
        state: c.state || null,
        zip: c.zip || null,
        notes: c.notes || null,
        created_at: c.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('clients').upsert(payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;

      setClients(prev => [...toAdd, ...prev]);
      addNotification(`${toAdd.length} novos contatos importados e salvos!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao importar contatos: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const clearClients = () => setClients([]);

  const addTeamMember = async (newMember: TeamMember) => {
    setIsLoading(true);
    const updated = {
      ...newMember,
      id: ensureUUID(newMember.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('team_members').insert({
        id: updated.id,
        name: updated.name,
        role: updated.role,
        email: updated.email,
        phone: updated.phone,
        photo_url: updated.photo || null,
        active: updated.active,
        join_date: updated.joinDate || null,
        oab: updated.oab,
        cpf: updated.cpf,
        nationality: updated.nationality,
        gender: updated.gender,
        marital_status: updated.maritalStatus,
        address_street: updated.addressStreet,
        address_number: updated.addressNumber,
        address_complement: updated.addressComplement,
        address_neighborhood: updated.addressNeighborhood,
        address_city: updated.addressCity,
        address_state: updated.addressState,
        address_zip: updated.addressZip,
        avatar_color: updated.avatarColor || null,
        initials: updated.initials || null,
        created_at: updated.createdAt,
        updated_at: updated.updatedAt
      });
      if (error) throw error;
      setTeamMembers(prev => [updated, ...prev]);
      addNotification('Membro da equipe adicionado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao adicionar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const updateTeamMember = async (updatedMember: TeamMember) => {
    setIsLoading(true);
    const updated = {
      ...updatedMember,
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('team_members').update({
        name: updated.name,
        role: updated.role,
        email: updated.email,
        phone: updated.phone,
        photo_url: updated.photo || null,
        active: updated.active,
        join_date: updated.joinDate || null,
        oab: updated.oab,
        cpf: updated.cpf,
        nationality: updated.nationality,
        gender: updated.gender,
        marital_status: updated.maritalStatus,
        address_street: updated.addressStreet,
        address_number: updated.addressNumber,
        address_complement: updated.addressComplement,
        address_neighborhood: updated.addressNeighborhood,
        address_city: updated.addressCity,
        address_state: updated.addressState,
        address_zip: updated.addressZip,
        avatar_color: updated.avatarColor || null,
        initials: updated.initials || null,
        updated_at: updated.updatedAt
      }).eq('id', updated.id);

      if (error) throw error;
      setTeamMembers(prev => prev.map(t => t.id === updated.id ? updated : t));

      // Sync currentUser if updating self
      if (currentUser && currentUser.email === updated.email) {
        setCurrentUser(prev => prev ? ({
          ...prev,
          name: updated.name,
          role: updated.role,
          avatarColor: updated.avatarColor,
          photo: updated.photo,
          initials: updated.initials
        }) : null);
      }

      addNotification('Dados atualizados!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao atualizar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const deleteTeamMember = async (id: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('team_members').delete().eq('id', id);
      if (error) throw error;
      setTeamMembers(prev => prev.filter(t => t.id !== id));
      addNotification('Membro removido.', 'info');
    } catch (err: any) {
      addNotification(`Erro ao remover: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importTeamMembers = async (newMembers: TeamMember[]): Promise<{ added: number; skipped: number }> => {
    const existingEmails = new Set(teamMembers.map(t => (t.email || '').toLowerCase().trim()));
    const existingIds = new Set(teamMembers.map(t => t.id));
    const nowIso = new Date().toISOString();

    const toAdd: TeamMember[] = [];
    for (const raw of newMembers) {
      const emailKey = (raw.email || '').toLowerCase().trim();
      if (!emailKey || existingEmails.has(emailKey)) continue;
      existingEmails.add(emailKey);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      toAdd.push({
        ...raw,
        id,
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newMembers.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Todos os membros já existem.', 'info');
      return { added: 0, skipped };
    }

    setIsLoading(true);
    try {
      const payload = toAdd.map(t => ({
        id: t.id,
        name: t.name,
        role: t.role || 'Membro',
        email: t.email,
        phone: t.phone || '',
        photo_url: t.photo || null,
        active: t.active ?? true,
        join_date: t.joinDate || null,
        oab: t.oab || null,
        cpf: t.cpf || null,
        nationality: t.nationality || null,
        gender: t.gender || null,
        marital_status: t.maritalStatus || null,
        address_street: t.addressStreet || null,
        address_number: t.addressNumber || null,
        address_complement: t.addressComplement || null,
        address_neighborhood: t.addressNeighborhood || null,
        address_city: t.addressCity || null,
        address_state: t.addressState || null,
        address_zip: t.addressZip || null,
        avatar_color: t.avatarColor || null,
        initials: t.initials || null,
        created_at: t.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('team_members').upsert(payload, { onConflict: 'email', ignoreDuplicates: true });
      if (error) throw error;

      setTeamMembers(prev => [...toAdd, ...prev]);
      addNotification(`${toAdd.length} novos membros importados e salvos!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao importar equipe: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const clearTeamMembers = () => setTeamMembers([]);

  const addDeadline = async (newDeadline: Deadline) => {
    setIsLoading(true);
    const updated = {
      ...newDeadline,
      id: ensureUUID(newDeadline.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('deadlines').insert({
        id: updated.id,
        case_id: toUUID(updated.caseId),
        case_title: updated.caseTitle,
        customer_name: updated.customerName,
        title: updated.title,
        due_date: updated.dueDate,
        start_date: updated.startDate || null,
        start_time: updated.startTime,
        days: updated.days,
        count_type: updated.countType,
        status: updated.status,
        is_done: updated.isDone,
        priority: updated.priority,
        type: updated.type,
        court: updated.court,
        city: updated.city,
        uf: updated.uf,
        assigned_ids: (updated.assignedIds || []).map(id => toUUID(id)).filter(id => id !== null),
        created_at: updated.createdAt,
        updated_at: updated.updatedAt
      });
      if (error) throw error;
      setDeadlines(prev => [updated, ...prev]);
      addNotification('Prazo agendado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao agendar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const updateDeadline = async (updatedDeadline: Deadline) => {
    setIsLoading(true);
    const updated = {
      ...updatedDeadline,
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('deadlines').update({
        case_id: toUUID(updated.caseId),
        case_title: updated.caseTitle,
        customer_name: updated.customerName,
        title: updated.title,
        due_date: updated.dueDate,
        start_date: updated.startDate || null,
        start_time: updated.startTime,
        days: updated.days,
        count_type: updated.countType,
        status: updated.status,
        is_done: updated.isDone,
        priority: updated.priority,
        type: updated.type,
        court: updated.court,
        city: updated.city,
        uf: updated.uf,
        assigned_ids: (updated.assignedIds || []).map(id => toUUID(id)).filter(id => id !== null),
        updated_at: updated.updatedAt
      }).eq('id', updated.id);

      if (error) throw error;
      setDeadlines(prev => prev.map(d => d.id === updated.id ? updated : d));
      addNotification('Prazo atualizado!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao atualizar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const toggleDeadline = async (id: string) => {
    const d = deadlines.find(item => item.id === id);
    if (!d) return;

    const newState = !d.isDone;
    const newStatus = newState ? 'Done' : 'Pending';

    await updateDeadline({ ...d, isDone: newState, status: newStatus as any });
  };

  const updateDeadlineStatus = async (id: string, status: 'Pending' | 'Done' | 'Canceled') => {
    const d = deadlines.find(item => item.id === id);
    if (!d) return;

    await updateDeadline({ ...d, status, isDone: status === 'Done' });
  };

  const deleteDeadline = async (id: string) => {
    setIsLoading(true);
    try {
      const { error } = await supabase.from('deadlines').delete().eq('id', id);
      if (error) throw error;
      setDeadlines(prev => prev.filter(d => d.id !== id));
      addNotification('Prazo removido.', 'info');
    } catch (err: any) {
      addNotification(`Erro ao remover: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importDeadlines = async (newDeadlines: Deadline[]): Promise<{ added: number; skipped: number }> => {
    const existingKeys = new Set(
      deadlines.map(d => `${(d.title || '').trim().toLowerCase()}|${d.dueDate}|${d.caseId || d.caseTitle || ''}`)
    );
    const existingIds = new Set(deadlines.map(d => d.id));
    const validCaseIds = new Set(cases.map(c => c.id));
    const validTeamIds = new Set(teamMembers.map(t => t.id));
    const nowIso = new Date().toISOString();

    const toAdd: Deadline[] = [];
    for (const raw of newDeadlines) {
      const key = `${(raw.title || '').trim().toLowerCase()}|${raw.dueDate}|${raw.caseId || raw.caseTitle || ''}`;
      if (!raw.title || !raw.dueDate || existingKeys.has(key)) continue;
      existingKeys.add(key);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      let resolvedCaseId = raw.caseId && validCaseIds.has(raw.caseId) ? raw.caseId : '';
      if (!resolvedCaseId && raw.caseTitle) {
        const matched = cases.find(
          c => c.number === raw.caseTitle || c.title.trim().toLowerCase() === raw.caseTitle?.trim().toLowerCase()
        );
        if (matched && isUUID(matched.id)) resolvedCaseId = matched.id;
      }

      toAdd.push({
        ...raw,
        id,
        caseId: resolvedCaseId || undefined,
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newDeadlines.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Nenhum prazo novo para importar.', 'info');
      return { added: 0, skipped };
    }

    setIsLoading(true);
    try {
      const payload = toAdd.map(d => ({
        id: d.id,
        case_id: d.caseId && validCaseIds.has(d.caseId) ? toUUID(d.caseId) : null,
        case_title: d.caseTitle || null,
        customer_name: d.customerName || null,
        title: d.title,
        due_date: d.dueDate,
        start_date: d.startDate || null,
        start_time: d.startTime || '09:00',
        days: d.days ?? null,
        count_type: d.countType || null,
        status: d.status || 'Pending',
        is_done: Boolean(d.isDone),
        priority: d.priority || 'Medium',
        type: d.type || 'Prazo Processual',
        court: d.court || null,
        city: d.city || null,
        uf: d.uf || null,
        assigned_ids: (d.assignedIds || []).filter(aid => validTeamIds.has(aid) && isUUID(aid)),
        created_at: d.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('deadlines').upsert(payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;

      setDeadlines(prev => [...toAdd, ...prev]);
      addNotification(`${toAdd.length} novos prazos importados e salvos!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao importar prazos: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const clearDeadlines = () => setDeadlines([]);

  const addAppointment = async (a: Appointment) => {
    setIsLoading(true);
    const fresh = {
      ...a,
      id: ensureUUID(a.id),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    try {
      const { error } = await supabase.from('appointments').insert({
        id: fresh.id,
        title: fresh.title,
        appointment_date: fresh.date,
        type: fresh.type,
        case_id: toUUID(fresh.caseId),
        description: fresh.description,
        created_at: fresh.createdAt,
        updated_at: fresh.updatedAt
      });
      if (error) throw error;
      setAppointments(prev => [fresh, ...prev]);
      addNotification(`Compromisso agendado.`, 'success');
    } catch (err: any) {
      addNotification(`Erro ao agendar: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importAppointments = async (newAppointments: Appointment[]): Promise<{ added: number; skipped: number }> => {
    const existingKeys = new Set(appointments.map(a => `${(a.title || '').trim().toLowerCase()}|${a.date}`));
    const existingIds = new Set(appointments.map(a => a.id));
    const validCaseIds = new Set(cases.map(c => c.id));
    const nowIso = new Date().toISOString();

    const toAdd: Appointment[] = [];
    for (const raw of newAppointments) {
      const key = `${(raw.title || '').trim().toLowerCase()}|${raw.date}`;
      if (!raw.title || !raw.date || existingKeys.has(key)) continue;
      existingKeys.add(key);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      toAdd.push({
        ...raw,
        id,
        caseId: raw.caseId && validCaseIds.has(raw.caseId) ? raw.caseId : undefined,
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newAppointments.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Nenhum compromisso novo encontrado.', 'info');
      return { added: 0, skipped };
    }

    setIsLoading(true);
    try {
      const payload = toAdd.map(a => ({
        id: a.id,
        title: a.title,
        appointment_date: a.date,
        type: a.type || 'Reunião',
        case_id: a.caseId && validCaseIds.has(a.caseId) ? toUUID(a.caseId) : null,
        description: a.description || null,
        created_at: a.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('appointments').upsert(payload, { onConflict: 'id', ignoreDuplicates: true });
      if (error) throw error;

      setAppointments(prev => [...toAdd, ...prev]);
      addNotification(`${toAdd.length} novos compromissos importados e salvos!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao importar compromissos: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const addHoliday = async (holiday: { date: string; name: string }): Promise<boolean> => {
    const cleanDate = holiday.date.trim();
    const cleanName = holiday.name.trim();
    if (!cleanDate || !cleanName) {
      addNotification('Informe a data e a descrição do feriado.', 'warning');
      return false;
    }
    if (holidays.some(h => h.date === cleanDate)) {
      addNotification('Já existe um feriado cadastrado nesta data.', 'warning');
      return false;
    }

    const nowIso = new Date().toISOString();
    const fresh: Holiday = {
      id: crypto.randomUUID(),
      date: cleanDate,
      name: cleanName,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setIsLoading(true);
    try {
      const { error } = await supabase.from('holidays').insert({
        id: fresh.id,
        holiday_date: fresh.date,
        name: fresh.name,
        created_at: nowIso,
        updated_at: nowIso,
      });
      if (error) throw error;

      setHolidays(prev => [...prev, fresh].sort((a, b) => a.date.localeCompare(b.date)));
      addNotification('Feriado adicionado com sucesso!', 'success');
      return true;
    } catch (err: any) {
      addNotification(`Erro ao adicionar feriado: ${err.message}`, 'warning');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const updateHoliday = async (idOrOldDate: string, updated: { date: string; name: string }): Promise<boolean> => {
    const cleanDate = updated.date.trim();
    const cleanName = updated.name.trim();
    if (!cleanDate || !cleanName) {
      addNotification('Informe a data e a descrição do feriado.', 'warning');
      return false;
    }

    const target = holidays.find(h => (h.id && h.id === idOrOldDate) || h.date === idOrOldDate);
    if (!target) return false;

    const duplicateOther = holidays.some(h => h !== target && h.date === cleanDate);
    if (duplicateOther) {
      addNotification('Já existe outro feriado cadastrado nesta data.', 'warning');
      return false;
    }

    const nowIso = new Date().toISOString();
    setIsLoading(true);
    try {
      let query = supabase.from('holidays').update({
        holiday_date: cleanDate,
        name: cleanName,
        updated_at: nowIso,
      });
      query = target.id && isUUID(target.id)
        ? query.eq('id', target.id)
        : query.eq('holiday_date', target.date);

      const { error } = await query;
      if (error) throw error;

      setHolidays(prev =>
        prev
          .map(h => (h === target || (target.id && h.id === target.id) || h.date === target.date
            ? { ...h, date: cleanDate, name: cleanName, updatedAt: nowIso }
            : h))
          .sort((a, b) => a.date.localeCompare(b.date))
      );
      addNotification('Feriado atualizado com sucesso!', 'success');
      return true;
    } catch (err: any) {
      addNotification(`Erro ao atualizar feriado: ${err.message}`, 'warning');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const deleteHoliday = async (idOrDate: string): Promise<void> => {
    const target = holidays.find(h => (h.id && h.id === idOrDate) || h.date === idOrDate);
    if (!target) return;

    setIsLoading(true);
    try {
      let query = supabase.from('holidays').delete();
      query = target.id && isUUID(target.id)
        ? query.eq('id', target.id)
        : query.eq('holiday_date', target.date);

      const { error } = await query;
      if (error) throw error;

      setHolidays(prev => prev.filter(h => !(h === target || (target.id && h.id === target.id) || h.date === target.date)));
      addNotification('Feriado removido.', 'info');
    } catch (err: any) {
      addNotification(`Erro ao remover feriado: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const importHolidays = async (newHolidays: Holiday[]): Promise<{ added: number; skipped: number }> => {
    const existingDates = new Set(holidays.map(h => h.date));
    const existingIds = new Set(holidays.map(h => h.id).filter(Boolean));
    const nowIso = new Date().toISOString();

    const toAdd: Holiday[] = [];
    for (const raw of newHolidays) {
      if (!raw.date || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date) || existingDates.has(raw.date)) continue;
      existingDates.add(raw.date);

      const id = raw.id && isUUID(raw.id) && !existingIds.has(raw.id) ? raw.id : crypto.randomUUID();
      existingIds.add(id);

      toAdd.push({
        id,
        date: raw.date,
        name: (raw.name || 'Feriado').trim(),
        createdAt: raw.createdAt || nowIso,
        updatedAt: nowIso,
      });
    }

    const skipped = newHolidays.length - toAdd.length;
    if (toAdd.length === 0) {
      addNotification('Nenhum feriado novo para adicionar (datas já cadastradas foram preservadas).', 'info');
      return { added: 0, skipped };
    }

    setIsLoading(true);
    try {
      const payload = toAdd.map(h => ({
        id: h.id,
        holiday_date: h.date,
        name: h.name,
        created_at: h.createdAt || nowIso,
        updated_at: nowIso,
      }));

      const { error } = await supabase.from('holidays').upsert(payload, { onConflict: 'holiday_date', ignoreDuplicates: true });
      if (error) throw error;

      setHolidays(prev => [...prev, ...toAdd].sort((a, b) => a.date.localeCompare(b.date)));
      addNotification(`${toAdd.length} feriados adicionados com segurança!`, 'success');
      return { added: toAdd.length, skipped };
    } catch (err: any) {
      addNotification(`Erro ao salvar feriados: ${err.message}`, 'warning');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Safe additive merge for backwards compatibility (never deletes existing holidays)
  const resetHolidays = async () => {
    await importHolidays(DEFAULT_HOLIDAYS);
  };

  const toggleTheme = () => {
    setTheme(prev => {
      if (prev === 'light') return 'hybrid';
      return 'light';
    });
  };

  const addNotification = (msg: string, type: 'info' | 'warning' | 'success' = 'info') => {
    const id = Date.now().toString();
    setNotifications(prev => [{ id, msg, type }, ...prev]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  const clearNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  };


  const exportData = () => {
    const allData = { cases, clients, teamMembers, deadlines, appointments, holidays, receipts, exportDate: new Date().toISOString() };
    const blob = new Blob([JSON.stringify(allData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lexprime_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    addNotification('Backup gerado!', 'success');
  };

  const fetchActivityLogs = async () => {
    try {
      const { data, error } = await supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (data) {
        setActivityLogs(data.map(log => ({
          id: log.id,
          createdAt: log.created_at,
          userId: log.user_id,
          userName: log.user_name,
          action: log.action as any,
          tableName: log.table_name,
          recordId: log.record_id,
          details: log.details
        })));
      }
    } catch (err: any) {
      console.error('Erro ao buscar logs:', err);
    }
  };

  const clearActivityLogs = async () => {
    setIsLoading(true);
    try {
      const { error } = await supabase
        .from('activity_logs')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

      if (error) throw error;

      setActivityLogs([]);
      addNotification('Histórico limpo com sucesso!', 'success');
    } catch (err: any) {
      addNotification(`Erro ao limpar histórico: ${err.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const syncData = async () => {
    setIsLoading(true);
    addNotification('Sincronizando com a nuvem...', 'info');

    const idMap = new Map<string, string>();

    // Helper: Sanitize IDs
    const sanitizeList = (list: any[]) => {
      let changed = false;
      const newList = list.map(item => {
        if (!isUUID(item.id)) {
          const newId = crypto.randomUUID();
          idMap.set(item.id, newId);
          changed = true;
          return { ...item, id: newId };
        }
        return item;
      });
      return { newList, changed };
    };

    const sClients = sanitizeList(clients);
    const sCases = sanitizeList(cases);
    const sTeam = sanitizeList(teamMembers);
    const sDeadlines = sanitizeList(deadlines);
    const sAppointments = sanitizeList(appointments);
    const sHolidays = sanitizeList(holidays);

    // Helper: Update Refs
    const updateRefs = (list: any[], refKey: string) => {
      return list.map(item => {
        if (item[refKey] && idMap.has(item[refKey])) {
          return { ...item, [refKey]: idMap.get(item[refKey]) };
        }
        return item;
      });
    };

    const finalClients = sClients.newList;
    const finalCases = updateRefs(updateRefs(sCases.newList, 'clientId'), 'parentId');
    const finalTeam = sTeam.newList;
    const finalDeadlines = updateRefs(sDeadlines.newList, 'caseId');
    const finalAppointments = updateRefs(sAppointments.newList, 'caseId');
    const finalHolidays = sHolidays.newList;

    const validClientIds = new Set(finalClients.map(c => c.id));
    const validCaseIds = new Set(finalCases.map(c => c.id));
    const validTeamIds = new Set(finalTeam.map(t => t.id));

    // Update state if changed
    if (idMap.size > 0 || sClients.changed || sCases.changed || sTeam.changed || sDeadlines.changed || sAppointments.changed || sHolidays.changed) {
      setClients(finalClients);
      setCases(finalCases);
      setTeamMembers(finalTeam);
      setDeadlines(finalDeadlines);
      setAppointments(finalAppointments);
      setHolidays(finalHolidays);
      addNotification(`${idMap.size} IDs sanitizados.`, 'info');
    }

    try {
      // Clients
      if (finalClients.length > 0) {
        const payload = finalClients.map(c => ({
          id: c.id,
          name: c.name,
          document: c.document,
          type: c.type,
          email: c.email,
          phone: c.phone,
          group_name: c.group,
          nationality: c.nationality,
          marital_status: c.maritalStatus,
          profession: c.profession,
          rg: c.rg,
          birth_date: c.birthDate || null,
          gender: c.gender,
          representative: c.representative,
          representative_gender: c.representativeGender,
          representative_id: c.representativeId,
          representative_qualification: c.representativeQualification,
          representative_address: c.representativeAddress,
          street: c.street,
          address_number: c.addressNumber,
          complement: c.complement,
          neighborhood: c.neighborhood,
          city: c.city,
          state: c.state,
          zip: c.zip,
          notes: c.notes,
          created_at: c.createdAt,
          updated_at: c.updatedAt
        }));
        const { error } = await supabase.from('clients').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      // Cases
      if (finalCases.length > 0) {
        const payload = finalCases.map(c => ({
          id: c.id,
          number: c.number,
          title: c.title,
          client_id: c.clientId && validClientIds.has(c.clientId) ? toUUID(c.clientId) : null,
          client_name: c.clientName,
          client_position: c.clientPosition,
          opposing_party: c.opposingParty,
          court: c.court,
          uf: c.uf,
          city: c.city,
          area: c.area,
          folder_number: c.folderNumber || null,
          parent_id: c.parentId && validCaseIds.has(c.parentId) ? toUUID(c.parentId) : null,
          related_type: c.relatedType || null,
          value: c.value,
          value_date: c.valueDate || null,
          status: c.status,
          last_update: c.lastUpdate,
          tags: c.tags,
          ...(c.tribunal !== undefined ? { tribunal: c.tribunal || null } : {}),
          ...(c.subject !== undefined ? { subject: c.subject || null } : {}),
          ...(c.probability !== undefined ? { probability: c.probability || null } : {}),
          description: c.description,
          occurrences: c.occurrences,
          history: c.history,
          created_at: c.createdAt,
          updated_at: c.updatedAt
        }));
        const { error } = await supabase.from('cases').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      // Deadlines
      if (finalDeadlines.length > 0) {
        const payload = finalDeadlines.map(d => ({
          id: d.id,
          case_id: d.caseId && validCaseIds.has(d.caseId) ? toUUID(d.caseId) : null,
          case_title: d.caseTitle,
          customer_name: d.customerName,
          title: d.title,
          due_date: d.dueDate,
          start_date: d.startDate || null,
          start_time: d.startTime,
          days: d.days,
          count_type: d.countType,
          status: d.status,
          is_done: d.isDone,
          priority: d.priority,
          type: d.type,
          court: d.court,
          city: d.city,
          uf: d.uf,
          created_at: d.createdAt,
          updated_at: d.updatedAt,
          assigned_ids: (d.assignedIds || [])
            .map(aid => (idMap.has(aid) ? idMap.get(aid)! : aid))
            .filter(aid => validTeamIds.has(aid) && isUUID(aid))
        }));
        const { error } = await supabase.from('deadlines').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      // Team
      if (finalTeam.length > 0) {
        const payload = finalTeam.map(t => ({
          id: t.id,
          name: t.name,
          role: t.role,
          email: t.email,
          phone: t.phone,
          photo_url: t.photo || null,
          active: t.active,
          join_date: t.joinDate || null,
          oab: t.oab,
          cpf: t.cpf,
          nationality: t.nationality,
          gender: t.gender,
          marital_status: t.maritalStatus,
          address_street: t.addressStreet,
          address_number: t.addressNumber,
          address_complement: t.addressComplement,
          address_neighborhood: t.addressNeighborhood,
          address_city: t.addressCity,
          address_state: t.addressState,
          address_zip: t.addressZip,
          avatar_color: t.avatarColor || null,
          initials: t.initials || null,
          created_at: t.createdAt,
          updated_at: t.updatedAt
        }));
        const { error } = await supabase.from('team_members').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      // Appointments
      if (finalAppointments.length > 0) {
        const payload = finalAppointments.map(a => ({
          id: a.id,
          title: a.title,
          appointment_date: a.date,
          type: a.type,
          case_id: a.caseId && validCaseIds.has(a.caseId) ? toUUID(a.caseId) : null,
          description: a.description,
          created_at: a.createdAt,
          updated_at: a.updatedAt
        }));
        const { error } = await supabase.from('appointments').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      // Holidays (deduplicated by date, upserted safely on holiday_date)
      if (finalHolidays.length > 0) {
        const uniqueHolidayMap = new Map<string, Holiday>();
        for (const h of finalHolidays) {
          if (h.date && !uniqueHolidayMap.has(h.date)) {
            uniqueHolidayMap.set(h.date, h);
          }
        }
        const payload = Array.from(uniqueHolidayMap.values()).map(h => ({
          id: h.id,
          holiday_date: h.date,
          name: h.name,
          created_at: h.createdAt,
          updated_at: h.updatedAt
        }));
        const { error } = await supabase.from('holidays').upsert(payload, { onConflict: 'holiday_date' });
        if (error) throw error;
      }

      // Receipts
      if (receipts.length > 0) {
        const payload = receipts.map(r => mapReceiptToDb(r));
        const { error } = await supabase.from('receipts').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
      }

      addNotification('Sincronização concluída!', 'success');
    } catch (error: any) {
      addNotification(`Erro: ${error.message}`, 'warning');
    } finally {
      setIsLoading(false);
    }
  };

  const mapReceiptToDb = (r: Receipt) => ({
    id: r.id,
    receipt_number: r.receiptNumber,
    receipt_date: r.receiptDate,
    city: r.city,
    emitter_name: r.emitterName,
    emitter_oab: r.emitterOab || null,
    emitter_document: r.emitterDocument || null,
    payer_name: r.payerName,
    payer_document: r.payerDocument || null,
    payer_address: r.payerAddress || null,
    amount: r.amount,
    amount_in_words: r.amountInWords,
    is_accountability: r.isAccountability,
    gross_amount: r.grossAmount ?? null,
    retained_fees: r.retainedFees ?? null,
    reimbursed_costs: r.reimbursedCosts ?? null,
    net_amount: r.netAmount ?? null,
    nature: r.nature,
    condition: r.condition || null,
    case_number: r.caseNumber || null,
    court: r.court || null,
    description: r.description,
    payment_method: r.paymentMethod,
    payment_details: r.paymentDetails || null,
    notes: r.notes || null,
    layout_mode: r.layoutMode,
    created_by: currentUser?.id || r.createdBy || null,
    updated_at: new Date().toISOString(),
  });

  const addReceipt = async (r: Receipt) => {
    setReceipts(prev => [r, ...prev]);
    const { error } = await supabase.from('receipts').insert(mapReceiptToDb(r));
    if (error) {
      console.error('Erro ao salvar recibo:', error);
      addNotification('Recibo salvo localmente (falha ao sincronizar com nuvem).', 'warning');
    } else {
      addNotification(`Recibo ${r.receiptNumber} salvo com sucesso!`, 'success');
    }
  };

  const updateReceipt = async (r: Receipt) => {
    setReceipts(prev => prev.map(item => (item.id === r.id ? r : item)));
    const { error } = await supabase.from('receipts').update(mapReceiptToDb(r)).eq('id', r.id);
    if (error) {
      console.error('Erro ao atualizar recibo:', error);
      addNotification('Recibo atualizado localmente (falha ao sincronizar com nuvem).', 'warning');
    } else {
      addNotification(`Recibo ${r.receiptNumber} atualizado!`, 'success');
    }
  };

  const deleteReceipt = async (id: string) => {
    setReceipts(prev => prev.filter(item => item.id !== id));
    const { error } = await supabase.from('receipts').delete().eq('id', id);
    if (error) {
      console.error('Erro ao excluir recibo:', error);
      addNotification('Erro ao excluir recibo da nuvem.', 'warning');
    } else {
      addNotification('Recibo excluído.', 'info');
    }
  };

  return (
    <StoreContext.Provider value={{
      cases, setCases, addCase, updateCase, deleteCase, importCases, clearCases,
      clients, setClients, addClient, updateClient, deleteClient, importClients, clearClients,
      teamMembers, setTeamMembers, addTeamMember, updateTeamMember, deleteTeamMember, importTeamMembers, clearTeamMembers,
      deadlines, setDeadlines, addDeadline, updateDeadline, toggleDeadline, updateDeadlineStatus, deleteDeadline, importDeadlines, clearDeadlines,
      appointments, addAppointment, importAppointments,
      holidays, setHolidays, addHoliday, updateHoliday, deleteHoliday, importHolidays, resetHolidays,
      receipts, addReceipt, updateReceipt, deleteReceipt,
      currentUser, login, signUp, logout,
      theme,
      setTheme,
      toggleTheme,
      isDarkMode,
      notifications, addNotification, clearNotification,
      isLoading, setIsLoading,
      exportData, syncData,
      activityLogs, fetchActivityLogs, clearActivityLogs,
      pendingAction, setPendingAction
    }}>
      {children}

      {/* Notifications */}
      <div className="fixed bottom-4 right-4 z-50 space-y-2 pointer-events-none">
        {notifications.map(n => (
          <div key={n.id} className={`pointer-events-auto animate-slide-in p-4 rounded-lg shadow-lg border flex items-center gap-3 max-w-sm
            ${n.type === 'success' ? 'bg-white border-green-500 text-green-700 dark:bg-dark-800 dark:text-green-400' : ''}
            ${n.type === 'info' ? 'bg-white border-blue-500 text-blue-700 dark:bg-dark-800 dark:text-blue-400' : ''}
            ${n.type === 'warning' ? 'bg-white border-orange-500 text-orange-700 dark:bg-dark-800 dark:text-orange-400' : ''}
          `}>
            <div className={`w-2 h-2 rounded-full ${n.type === 'success' ? 'bg-green-500' : n.type === 'info' ? 'bg-blue-500' : 'bg-orange-500'
              }`} />
            <p className="text-sm font-medium">{n.msg}</p>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) throw new Error("useStore must be used within StoreProvider");
  return context;
};
