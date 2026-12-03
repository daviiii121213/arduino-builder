// Integrações com o sistema (diálogos de arquivo, abrir arquivos, notificações e
// inicialização com o Windows). Fora do Tauri usam alternativas simples para testes.
import { isTauri, isWebDemo } from "./client";

const WEB_MSG = "Na versão web, salvar e abrir arquivos do computador não está disponível. Use o aplicativo para Windows.";

export interface FileFilter {
  name: string;
  extensions: string[];
}

export async function saveFileDialog(defaultName: string, filters: FileFilter[]): Promise<string | null> {
  if (isWebDemo) throw new Error(WEB_MSG);
  if (isTauri) {
    const { save } = await import("@tauri-apps/plugin-dialog");
    return (await save({ defaultPath: defaultName, filters })) ?? null;
  }
  const p = window.prompt("Caminho completo do arquivo a salvar:", `/tmp/${defaultName}`);
  return p && p.trim() ? p.trim() : null;
}

export async function openFileDialog(filters: FileFilter[], title = "Selecionar arquivo"): Promise<string | null> {
  if (isWebDemo) throw new Error(WEB_MSG);
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const r = await open({ multiple: false, directory: false, filters, title });
    return typeof r === "string" ? r : null;
  }
  const p = window.prompt(`${title} — caminho completo:`);
  return p && p.trim() ? p.trim() : null;
}

export async function openFolderDialog(title = "Selecionar pasta"): Promise<string | null> {
  if (isWebDemo) throw new Error(WEB_MSG);
  if (isTauri) {
    const { open } = await import("@tauri-apps/plugin-dialog");
    const r = await open({ multiple: false, directory: true, title });
    return typeof r === "string" ? r : null;
  }
  const p = window.prompt(`${title} — caminho completo:`);
  return p && p.trim() ? p.trim() : null;
}

/** Abre um arquivo local no aplicativo padrão do Windows. */
export async function openPath(path: string): Promise<boolean> {
  if (isTauri) {
    const { openPath } = await import("@tauri-apps/plugin-opener");
    await openPath(path);
    return true;
  }
  return false;
}

/** Mostra a pasta que contém o arquivo no Explorador. */
export async function revealPath(path: string): Promise<boolean> {
  if (isTauri) {
    const { revealItemInDir } = await import("@tauri-apps/plugin-opener");
    await revealItemInDir(path);
    return true;
  }
  return false;
}

export async function showSystemNotification(title: string, body: string): Promise<void> {
  if (window.Android?.showNotification) {
    window.Android.showNotification(title, body);
    return;
  }
  if (isTauri) {
    const n = await import("@tauri-apps/plugin-notification");
    let ok = await n.isPermissionGranted();
    if (!ok) ok = (await n.requestPermission()) === "granted";
    if (ok) n.sendNotification({ title, body });
  }
}

export async function autostartEnabled(): Promise<boolean | null> {
  if (!isTauri) return null;
  const a = await import("@tauri-apps/plugin-autostart");
  return a.isEnabled();
}

export async function setAutostart(on: boolean): Promise<void> {
  if (!isTauri) return;
  const a = await import("@tauri-apps/plugin-autostart");
  if (on) await a.enable();
  else await a.disable();
}

/** Informa ao backend se, ao fechar a janela, o app deve continuar na bandeja do sistema. */
export async function setCloseToTray(on: boolean): Promise<void> {
  if (!isTauri) return;
  const { invoke } = await import("@tauri-apps/api/core");
  await invoke("set_close_to_tray", { enabled: on });
}

// ---------- arquivos na versão web / APK ----------

declare global {
  interface Window {
    /** Ponte do APK Android (MainActivity.java). */
    Android?: {
      saveFile(name: string, base64: string, mime: string): string;
      scheduleReminders?(json: string): void;
      showNotification?(title: string, body: string): void;
      getLocation?(): string;
      hasLocationPermission?(): boolean;
      requestLocationPermission?(): void;
      hasUsageAccess?(): boolean;
      openUsageAccessSettings?(): void;
      getUsageToday?(): string;
    };
  }
}

/** Entrega um arquivo gerado ao usuário: download no navegador, pasta Downloads no APK
 * ou o recurso de downloads quando a página roda como artifact do Claude. */
export async function downloadBytes(name: string, base64: string, mime = "application/octet-stream"): Promise<string> {
  if (window.Android?.saveFile) return window.Android.saveFile(name, base64, mime);
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const claude = (window as any).claude;
  if (claude?.use) {
    const dl = await claude.use("downloads").catch(() => null);
    if (dl) {
      // .pluback não está na lista de extensões aceitas: vai como .zip (a restauração aceita igual).
      const fname = /\.(pdf|csv|xlsx|zip|txt|json|png|jpg|jpeg|webp|gif|svg|md|docx|pptx|html)$/i.test(name) ? name : `${name}.zip`;
      try {
        await dl.save({ filename: fname, data: new Blob([arr]) });
        return fname;
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code === "declined") throw new Error("Download cancelado.");
        throw new Error("Não foi possível salvar o arquivo aqui. Abra o app no navegador ou no celular.");
      }
    }
  }
  const url = URL.createObjectURL(new Blob([arr], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return name;
}

/** Abre o seletor de arquivos do navegador e devolve o conteúdo em data URL. */
export function pickFile(accept: string): Promise<{ name: string; data: string } | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => {
      const f = input.files?.[0];
      if (!f) return resolve(null);
      const r = new FileReader();
      r.onload = () => resolve({ name: f.name, data: String(r.result) });
      r.onerror = () => resolve(null);
      r.readAsDataURL(f);
    };
    input.click();
  });
}
