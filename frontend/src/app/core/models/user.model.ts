export type UserRole =
  | 'Customer'
  | 'Admin'
  | 'CaptainOrder'
  | 'Cashier'
  | 'Manager'
  | 'DeliveryCaptain'
  | 'Accountant';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phoneNumber?: string | null;
  role: UserRole;
}
