/**
 * Types mirroring the backend wallet profile msgspec schema
 * (see `backend/schemas.py` and `backend/controllers/wallet_controller.py`).
 */

/** Public display names for a wallet, sourced from Polymarket Gamma. */
export interface WalletProfile {
  /** Public profile name, or null when absent or blank. */
  name: string | null;
  /** Public pseudonym, or null when absent or blank. */
  pseudonym: string | null;
}
