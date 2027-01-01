/** Aplicación que hizo la petición. Un cliente público solo está identificado, no autenticado. */
export interface IClientPrincipal {
  id: string;
  kind: 'confidential' | 'public';
  scopes: string[];
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      apiClient?: IClientPrincipal;
    }
  }
}
