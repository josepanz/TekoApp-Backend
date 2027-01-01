import { TDocumentDefinitions } from 'pdfmake/interfaces';

export type IReportFormat = 'pdf' | 'xlsx' | 'csv';

export interface IExcelColumn {
  header: string;
  key: string;
  width?: number;
}

export interface IReportDataMetadata {
  excelColumns?: IExcelColumn[]; // Estructura dinámica de columnas para planillas
  title?: string; // Nombre de la pestaña de Excel
  [key: string]: unknown; // Variables libres (ej: idLote, totalRegistros, etc.)
}

export interface IReportPayload<T = unknown> {
  metadata: IReportDataMetadata;
  items: T[]; // Datos crudos mapeados (filas)
}

/** Único motor PDF: pdfmake nativo (sin Chromium ni HTML). */
export type IPdfEngine = 'native';

export interface IReportOptions {
  format: IReportFormat;
  pdfEngine?: IPdfEngine; // Opcional: 'native' es el único y el default
  nativeDefinition?: TDocumentDefinitions; // Requerido si el formato es 'pdf' (estructura pdfmake)
}
