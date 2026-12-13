export type Role = 'customer' | 'warehouse' | 'admin' | 'super_admin';
export type ResiStatus = 'menunggu' | 'diterima' | 'bermasalah' | 'repacked' | 'dikirim';
export type Stage = 'proses' | 'selesai' | 'dikirim';

export interface Profile {
  id: string; role: Role; full_name: string; phone: string | null; address: string | null; city: string | null;
  notify_received: boolean; notify_ready: boolean; notify_shipped: boolean; active: boolean; created_at: string;
}
export interface Resi {
  id: number; tracking_no: string; marking_code: string; customer_id: string; item_name: string | null;
  marketplace: string | null; courier: string | null; koli: number; koli_in: number; status: ResiStatus; problem_note: string | null;
  received_at: string | null; shipment_id: number | null; created_at: string; updated_at: string;
}
export interface StatusLog { id: number; resi_id: number; from_status: ResiStatus | null; to_status: ResiStatus; note: string | null; at: string }
export interface Shipment {
  id: number; marking_code: string; seq: number; stage: Stage; route: 'laut' | 'udara' | null; note: string | null;
  started_at: string; packed_at: string | null; shipped_at: string | null; started_by: string | null; packed_by: string | null;
}
export interface Box { id: number; shipment_id: number; idx: number; length_cm: number; width_cm: number; height_cm: number; weight_kg: number }
export interface Summary { code: string; customer_id: string; full_name: string; phone: string | null; city: string | null; total: number; received: number; waiting: number; problem: number; last_scan: string | null; packing: boolean }
export interface Unknown {
  id: number; tracking_no: string; courier: string | null; koli: number; label_marking: string | null; rack: string | null; note: string | null;
  recorded_by: string | null; recorded_at: string; resolved_marking: string | null; resolved_how: 'auto' | 'admin' | null; resolved_at: string | null;
}
export interface ScanEvent { id: number; tracking_no: string; result: 'ok' | 'dup' | 'unk'; marking_code: string | null; note: string | null; scanned_at: string; cancelled_at: string | null; scanned_by: string | null }
export interface Announcement { id: number; body: string; show_until: string; created_at: string; ended_at: string | null }
