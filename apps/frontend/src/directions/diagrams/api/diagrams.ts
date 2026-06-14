import { createPaymentTemplate } from '../data/paymentTemplate';
import type { Diagram } from '../types/payment';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? '';
const STORAGE_PREFIX = 'system-atlas:diagram:';
const PUBLIC_PREFIX = 'system-atlas:public:';

const now = () => new Date().toISOString();

const makeId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-4)}`;

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  if (!API_BASE_URL) {
    throw new Error('API base URL is not configured');
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...init?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

const saveLocal = (diagram: Diagram): Diagram => {
  const id = diagram.id ?? makeId('diagram');
  const publicId = diagram.publicId ?? makeId('public');
  const saved: Diagram = {
    ...diagram,
    id,
    publicId,
    createdAt: diagram.createdAt ?? now(),
    updatedAt: now(),
  };

  localStorage.setItem(`${STORAGE_PREFIX}${id}`, JSON.stringify(saved));
  localStorage.setItem(`${PUBLIC_PREFIX}${publicId}`, id);
  return saved;
};

export async function createDiagramFromTemplate(): Promise<Diagram> {
  const template = createPaymentTemplate();

  try {
    return await request<Diagram>('/diagrams', {
      method: 'POST',
      body: JSON.stringify(template),
    });
  } catch {
    return saveLocal(template);
  }
}

export async function getDiagram(id: string): Promise<Diagram> {
  try {
    return await request<Diagram>(`/diagrams/${id}`);
  } catch {
    const raw = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
    if (!raw) {
      throw new Error('Diagram not found');
    }
    return JSON.parse(raw) as Diagram;
  }
}

export async function saveDiagram(diagram: Diagram): Promise<Diagram> {
  try {
    if (!diagram.id) {
      return await request<Diagram>('/diagrams', {
        method: 'POST',
        body: JSON.stringify(diagram),
      });
    }

    return await request<Diagram>(`/diagrams/${diagram.id}`, {
      method: 'PUT',
      body: JSON.stringify(diagram),
    });
  } catch {
    return saveLocal(diagram);
  }
}

export async function getPublicDiagram(publicId: string): Promise<Diagram> {
  try {
    return await request<Diagram>(`/public/diagrams/${publicId}`);
  } catch {
    const diagramId = localStorage.getItem(`${PUBLIC_PREFIX}${publicId}`);
    if (!diagramId) {
      throw new Error('Public diagram not found');
    }
    return getDiagram(diagramId);
  }
}
