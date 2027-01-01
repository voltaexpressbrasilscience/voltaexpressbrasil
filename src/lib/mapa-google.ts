/*
 * mapa-google.ts — carrega o Google Maps e diz quando ele falhou.
 * Falha: o script não veio, demorou demais ou o Google recusou a chave. Neste caso o script carrega
 * e o Google só avisa chamando window.gm_authFailure, uma vez por página.
 */
import { useEffect, useState } from "react";
import { useJsApiLoader } from "@react-google-maps/api";

export const ESPERA_DO_MAPA_MS = 10_000;

let recusada = false;
const ouvintes = new Set<() => void>();
const avisarRecusa = () => {
  recusada = true;
  ouvintes.forEach((avisar) => avisar());
};

export function useMapaGoogle(chave: string): { pronto: boolean; falhou: boolean } {
  const { isLoaded, loadError } = useJsApiLoader({ googleMapsApiKey: chave });
  const [chaveRecusada, setChaveRecusada] = useState(recusada);
  const [demorou, setDemorou] = useState(false);

  useEffect(() => {
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = avisarRecusa;
    const avisar = () => setChaveRecusada(true);
    ouvintes.add(avisar);
    return () => {
      ouvintes.delete(avisar);
    };
  }, []);

  useEffect(() => {
    if (isLoaded) return;
    const espera = setTimeout(() => setDemorou(true), ESPERA_DO_MAPA_MS);
    return () => clearTimeout(espera);
  }, [isLoaded]);

  const falhou = chaveRecusada || !!loadError || (demorou && !isLoaded);
  return { pronto: isLoaded && !falhou, falhou };
}
