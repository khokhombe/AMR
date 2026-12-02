export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'ADMIN' | 'FINANCE' | 'VIEWER';
}

export interface AuthResponse {
  user: User;
  token: string;
}

export interface Batch {
  id: string;
  name: string;
  description?: string;
  status: 'DRAFT' | 'UPLOADED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  totalCount: number;
  successCount: number;
  failureCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  batchId: string;
  phoneNumber: string;
  amount: number;
  transactionId?: string;
  status: 'PENDING' | 'SENT' | 'CONFIRMED' | 'FAILED' | 'RECONCILED';
  sentAt?: string;
  confirmedAt?: string;
}

export interface Report {
  id: string;
  batchId: string;
  totalItems: number;
  successCount: number;
  failureCount: number;
  successRate: number;
  totalAmount: number;
  excelPath?: string;
  pdfPath?: string;
}
