

export enum CaseStatus {
  Active = 'Ativo',
  Archived = 'Arquivado',
}

export interface Client {
  id: string;
  name: string; // NOME
  email: string; // E_MAIL
  phone: string; // FONE_CEL (Principal)

  // Extended fields for "Contatos"
  phoneHome?: string; // FONE_CASA
  phoneWork?: string; // FONE_TRAB1
  phoneWork2?: string; // FONE_TRAB_2
  group?: string; // GRUPO

  // Qualification Fields (New)
  nationality?: string;
  maritalStatus?: string;
  profession?: string;
  rg?: string;
  birthDate?: string;
  gender?: 'Masculino' | 'Feminino' | 'Outro';
  representative?: string; // For PJ (Sócio Administrador) or Espólio (Inventariante)
  representativeGender?: 'Masculino' | 'Feminino' | 'Outro';
  representativeId?: string; // CPF/RG of the representative
  representativeQualification?: string; // Full qualification string
  representativeAddress?: string; // If different from main address

  // Address Fields
  street?: string; // ENDERECO
  addressNumber?: string; // New: Number
  complement?: string; // New: Complement
  neighborhood?: string; // BAIRRO
  city?: string; // CIDADE
  state?: string; // ESTADO
  zip?: string; // CEP
  country?: string; // PAIS

  document: string; // CPF/CNPJ
  type: 'Pessoa Física' | 'Pessoa Jurídica' | 'Espólio';
  address?: string; // Deprecated but kept for compatibility, prefer structured fields
  notes?: string; // OBSERVACAO
  createdAt?: string; // ISO
  updatedAt?: string; // ISO
  createdBy?: string;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string; // Advogado, Secretária, Financeiro, etc.
  email: string;
  phone: string;
  photo?: string; // Base64 string
  active: boolean;
  joinDate: string;

  // Professional / Qualification
  oab?: string;
  cpf?: string;
  nationality?: string;
  gender?: 'Masculino' | 'Feminino' | 'Outro';
  maritalStatus?: string;

  // Professional Address
  addressStreet?: string;
  addressNumber?: string;
  addressComplement?: string; // New: Complement
  addressNeighborhood?: string;
  addressCity?: string;
  addressState?: string;
  addressZip?: string;
  avatarColor?: string;
  initials?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CaseDocument {
  id: string;
  name: string;
  type: 'PDF' | 'DOCX' | 'IMG';
  size: string;
  uploadDate: string;
  url?: string;
}

export interface CaseHistory {
  id: string;
  date: string;
  description: string;
  user: string;
}

export interface CaseOccurrence {
  id: string;
  date: string;
  description: string;
}

export interface Case {
  id: string;
  number: string;          // CNJ or Admin (Required)
  title: string;           // Auto-generated or manual (Client vs Opponent)
  tribunal?: string;       // Tribunal (TJRJ, TRF1, etc.)

  // Parties
  clientId?: string;
  clientName: string;      // Required
  clientPosition: 'Ativo' | 'Passivo' | 'Terceiro Interessado'; // Required
  opposingParty: string;   // Required

  // Location
  court: string;           // Required (Vara/Local)
  uf: string;              // Required
  city: string;            // Required
  area: string;            // Required

  // Internal
  folderNumber?: string;   // Optional (Nº Pasta Física)
  parentId?: string;       // Linked Parent Case ID
  relatedType?: string;    // Agravo, Carta Precatória, Recurso, etc.

  // Financial
  value?: number;          // Optional
  valueDate?: string;      // Optional

  subject?: string;        // Assunto (DataJud)
  probability?: string;     // Probabilidade de Êxito/Perda
  status: CaseStatus;
  lastUpdate: string;
  tags: string[];
  description?: string;
  documents?: CaseDocument[];
  history?: CaseHistory[];
  occurrences?: CaseOccurrence[];
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface Deadline {
  id: string;
  caseId?: string;
  caseTitle?: string; // Denormalized for display
  customerName?: string; // Manual entry when no case linked

  // Manual location for standalone deadlines
  court?: string;
  city?: string;
  uf?: string;

  title: string;
  dueDate: string;
  startDate?: string; // For calculation history
  startTime?: string; // New: 09:00 default
  days?: number;      // For calculation history
  countType?: 'business' | 'calendar';
  isDone: boolean; // Deprecated in UI in favor of status, kept for compat
  status?: 'Pending' | 'Done' | 'Canceled'; // New status field
  priority: 'High' | 'Medium' | 'Low';
  type: 'Prazo Processual' | 'Administrativo' | 'Audiência';
  createdAt?: string;
  updatedAt?: string;
  createdBy?: string;
  assignedTo?: string; // Deprecated: use assignedIds
  assignedIds?: string[]; // New: Array of UUIDs referencing team_members
}

export interface Appointment {
  id: string;
  title: string;
  date: string; // ISO String
  type: 'Audiência' | 'Reunião' | 'Diligência';
  caseId?: string;
  description?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string | 'Admin' | 'Advogado' | 'Estagiário';
  isAdmin: boolean;
  avatar?: string; // Standard avatar (initials or generic)
  avatarColor?: string; // Custom color
  photo?: string; // Profile photo URL/base64
  initials?: string; // Custom initials override
}

export interface Holiday {
  id?: string;
  date: string; // YYYY-MM-DD
  name: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SimulationStep {
  date: string;
  label: string;
  isCounted: boolean;
  count?: number;
  reason: 'start' | 'business' | 'weekend' | 'holiday' | 'calendar';
}

// DJEN API Types
export interface DJENAdvogado {
  id: number;
  comunicacao_id: number;
  advogado_id: number;
  created_at: string;
  updated_at: string;
  advogado: {
    id: number;
    nome: string;
    numero_oab: string;
    uf_oab: string;
  };
}

export interface DJENDestinatario {
  nome: string;
  polo: string;
  comunicacao_id: number;
}

export interface DJENItem {
  id: number;
  data_disponibilizacao: string;
  siglaTribunal: string;
  tipoComunicacao: string;
  nomeOrgao: string;
  texto: string;
  numero_processo: string;
  meio: string;
  link: string;
  tipoDocumento: string;
  nomeClasse: string;
  codigoClasse: string;
  numeroComunicacao: number;
  ativo: boolean;
  hash: string;
  datadisponibilizacao: string;
  meiocompleto: string;
  numeroprocessocommascara: string;
  destinatarios: DJENDestinatario[];
  destinatarioadvogados: DJENAdvogado[];
}

export interface DJENResponse {
  status: string;
  message: string;
  count: number;
  items: DJENItem[];
}

export interface ActivityLog {
  id: string;
  createdAt: string;
  userId: string | null;
  userName: string;
  action: 'INSERT' | 'UPDATE' | 'DELETE';
  tableName: string;
  recordId: string;
  details: any;
}

export interface Receipt {
  id: string;
  receiptNumber: string;
  receiptDate: string;
  city: string;
  emitterName: string;
  emitterOab?: string;
  emitterDocument?: string;
  payerName: string;
  payerDocument?: string;
  payerAddress?: string;
  amount: number;
  amountInWords: string;
  isAccountability: boolean;
  grossAmount?: number;
  retainedFees?: number;
  reimbursedCosts?: number;
  netAmount?: number;
  nature: string;
  condition?: string;
  caseNumber?: string;
  court?: string;
  description: string;
  paymentMethod: string;
  paymentDetails?: string;
  notes?: string;
  layoutMode: 'two-copy' | 'one-copy';
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}
