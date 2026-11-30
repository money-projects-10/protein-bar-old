import { MUNCHI_CONFIG } from '../src/config/proteinConfig.ts';

export interface EmailDispatchResult {
  status: 'placeholder';
  discountCode: string;
  fromEmail: string;
}

export function getActiveDiscountCode(): string {
  return MUNCHI_CONFIG.discountCode;
}

export function getActiveFromEmail(): string {
  return MUNCHI_CONFIG.fromEmail;
}

/**
 * Placeholder email dispatcher — intentionally does not send outbound emails.
 */
export async function sendProteinPlanEmail(): Promise<EmailDispatchResult> {
  return {
    status: 'placeholder',
    discountCode: getActiveDiscountCode(),
    fromEmail: getActiveFromEmail(),
  };
}
