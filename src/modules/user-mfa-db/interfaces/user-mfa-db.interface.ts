export interface IEnableMfa {
  mfaId: number;
  /** Secreto contra el que se validó el código: si otro alta lo reemplazó, no se activa. */
  secretEncrypted: string;
  step: number;
  codeHashes: string[];
}
