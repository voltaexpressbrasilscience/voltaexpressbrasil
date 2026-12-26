/*
 * catalogos.ts — listas usadas nas telas: tipos de veículo, carroceria, carga e os estados.
 * Antes se chamava mock-data.ts; o conteúdo é real, não dado de teste.
 */

// v3: ordem do menor para o maior; "3/4" e "Carreta estendida" incluídos (pesquisa set/2024 e Hub).
export const tiposVeiculo = ["VUC", "3/4", "Toco", "Truck", "Bitruck", "Carreta", "Carreta estendida"];
export const tiposCarroceria = ["Baú", "Sider", "Graneleiro", "Tanque", "Plataforma", "Cegonha"];
export const categoriasCarga = ["Carga seca", "Refrigerada", "Granel sólido", "Líquidos", "Máquinas e volumes grandes", "Veículos", "Mudança"];
export const estados = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"
];
