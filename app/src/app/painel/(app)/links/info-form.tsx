"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveInfo, type FormState } from "../actions";
import { Icon } from "../icons";
import { useToast } from "../toast";

type Info = { name: string; initials: string; tagline: string; review_url: string; instagram: string; wifi_ssid: string; wifi_password: string };

export function InfoForm({ r }: { r: Info }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveInfo, {});
  const toast = useToast();
  // si hubo error, se vuelve a mostrar lo que se escribió (React limpia el formulario al terminar la acción)
  const v = (k: keyof Info) => state.values?.[k] ?? r[k];
  const last = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!state.at || last.current === state.at) return;
    last.current = state.at;
    toast.show(state.ok ? "Alterações salvas" : state.error ?? "Erro");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form key={state.at ?? 0} action={action} className="pn-form-grid">
      <div className="pn-card pn-form">
        <div className="pn-card-h"><h3>Restaurante</h3></div>
        <div className="pn-form-2">
          <label><span>Nome</span><input name="name" required maxLength={80} defaultValue={v("name")} /></label>
          <label><span>Iniciais do logo</span><input name="initials" maxLength={3} defaultValue={v("initials")} placeholder="BV" /></label>
        </div>
        <label><span>Frase curta</span><input name="tagline" maxLength={140} defaultValue={v("tagline")} placeholder="Ex.: Petiscos, chopp gelado e samba desde 1998" /></label>
      </div>

      <div className="pn-card pn-form">
        <div className="pn-card-h"><h3><Icon name="star" className="pn-h-ic" />Avaliações no Google</h3></div>
        <label><span>Link para avaliar</span><input name="review_url" type="url" maxLength={500} defaultValue={v("review_url")} placeholder="https://g.page/r/…/review" /></label>
        <p className="pn-help">No Google Meu Negócio, toque em <b>Pedir avaliações</b> e copie o link. Se ficar vazio, o botão some da página.</p>
        <label><span>Instagram (opcional)</span><input name="instagram" maxLength={60} defaultValue={v("instagram")} placeholder="@seurestaurante" /></label>
      </div>

      <div className="pn-card pn-form">
        <div className="pn-card-h"><h3><Icon name="wifi" className="pn-h-ic" />Wi-Fi</h3></div>
        <div className="pn-form-2">
          <label><span>Nome da rede</span><input name="wifi_ssid" maxLength={60} defaultValue={v("wifi_ssid")} /></label>
          <label><span>Senha</span><input name="wifi_password" maxLength={60} defaultValue={v("wifi_password")} placeholder="Vazio = rede aberta" /></label>
        </div>
        <p className="pn-help">Se o nome da rede ficar vazio, o Wi-Fi não aparece na página.</p>
      </div>

      <div className="pn-save-bar">
        <button className="pn-btn" disabled={pending}><Icon name="check" /><span>{pending ? "Salvando…" : "Salvar alterações"}</span></button>
      </div>
      {toast.node}
    </form>
  );
}
