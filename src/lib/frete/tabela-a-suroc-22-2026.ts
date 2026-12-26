/*
 * Tabela A do piso mínimo do frete (Res. ANTT 5.867/2020, Anexo II),
 * atualizada pela Portaria SUROC nº 22/2026, em vigor desde 30/09/2026.
 * Coeficientes: CCD em R$/km e CC em R$, por número de eixos.
 * Fonte: ANTTlegis. Ver statusFonte para os tipos já conferidos.
 */
export interface TabelaAJson {
  versao: string;
  vigenteDesde: string;
  tabela: string;
  fonte: string;
  statusFonte: string;
  eixos: number[];
  // null = célula vazia na portaria: eixo não usado para aquele tipo de carga.
  tipos: Record<string, { ccd: (number | null)[]; cc: (number | null)[] }>;
}

export const TABELA_A_SUROC_22_2026: TabelaAJson = {
  versao: "SUROC-22/2026",
  vigenteDesde: "2026-09-30",
  tabela: "A",
  fonte: "Portaria SUROC nº 22/2026, DOU de 29/09/2026, Edição Extra 1-A (ANTTlegis)",
  statusFonte: "conferida no ANTTlegis: os 12 tipos; nos conteinerizados, o eixo 2 vazio a confirmar no DOU",
  eixos: [2, 3, 4, 5, 6, 7, 9],
  tipos: {
    granel_solido: { ccd: [4.1056, 5.2555, 5.9476, 6.8548, 7.5641, 8.2316, 9.4318], cc: [460.59, 552.24, 597, 664.83, 680.01, 820.34, 908.91] },
    granel_liquido: { ccd: [4.1796, 5.3511, 6.1019, 7.0226, 7.7372, 8.37, 9.5909], cc: [471.98, 569.57, 621.52, 693.08, 709.72, 840.5, 934.76] },
    frigorificada: { ccd: [4.8234, 6.1659, 7.0345, 8.0623, 8.8911, 9.8134, 11.1479], cc: [520.07, 623.27, 686.63, 757.98, 772.35, 982.76, 1067.06] },
    carga_geral: { ccd: [4.0738, 5.2177, 5.918, 6.8284, 7.5347, 8.2727, 9.4114], cc: [451.84, 541.86, 588.86, 657.56, 671.93, 831.66, 903.32] },
    neogranel: { ccd: [3.6743, 5.2162, 5.9453, 6.8284, 7.5347, 8.2727, 9.4114], cc: [451.84, 541.44, 596.35, 657.56, 671.93, 831.66, 903.32] },
    perigosa_granel_solido: { ccd: [4.8756, 6.0354, 6.7644, 7.6715, 8.3808, 9.0666, 10.2747], cc: [608.79, 703.16, 753.03, 820.86, 836.04, 981.39, 1072.15] },
    perigosa_granel_liquido: { ccd: [4.9621, 6.1436, 6.8986, 7.8193, 8.5339, 9.1849, 10.4138], cc: [632.58, 732.9, 789.96, 861.51, 878.16, 1013.95, 1110.41] },
    perigosa_frigorificada: { ccd: [5.4315, 6.7869, 7.6718, 8.6996, 9.5284, 10.4745, 11.8192], cc: [630.88, 737.63, 807.63, 878.98, 893.35, 1110.28, 1197.43] },
    perigosa_carga_geral: { ccd: [4.4482, 5.6021, 6.3392, 7.2495, 7.9558, 8.7121, 9.8588], cc: [549.81, 642.55, 694.66, 763.36, 777.73, 942.48, 1016.33] },
    conteinerizada: { ccd: [null, 5.2282, 5.8755, 6.791, 7.4986, 8.2292, 9.3486], cc: [null, 544.75, 577.15, 647.29, 662.01, 819.69, 886.05] },
    perigosa_conteinerizada: { ccd: [null, 5.6126, 6.2966, 7.2121, 7.9198, 8.6686, 9.796], cc: [null, 645.45, 682.95, 753.1, 767.81, 930.51, 999.06] },
    granel_pressurizada: { ccd: [null, null, null, 7.1929, 7.9452, null, 9.9531], cc: [null, null, null, 757.81, 784.82, null, 1052.26] },
  },
};
