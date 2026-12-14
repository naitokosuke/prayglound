// 言語サーバの診断 (LSP の Diagnostic) をエディタの診断 (@codemirror/lint) に直す
// サーバから届くもの (publishDiagnostics) も、問い合わせの答え (textDocument/diagnostic) もここを通す
import { type Diagnostic, setDiagnostics } from "@codemirror/lint";
import { type LSPClient, LSPPlugin } from "@codemirror/lsp-client";
import type { Text } from "@codemirror/state";

/** LSP の型のうち、ここで使うもの */
interface LspPosition {
  readonly line: number;
  readonly character: number;
}

export interface LspDiagnostic {
  readonly range: { readonly start: LspPosition; readonly end: LspPosition };
  readonly severity?: number;
  readonly code?: number | string;
  readonly source?: string;
  readonly message: string;
}

interface PublishDiagnosticsParams {
  readonly uri: string;
  readonly version?: number | null;
  readonly diagnostics: readonly LspDiagnostic[];
}

const SEVERITY: Record<number, Diagnostic["severity"]> = { 1: "error", 2: "warning", 3: "info" };

/**
 * LSP の位置を文書の中の位置にする
 *
 * LSP の仕様では、character が行の長さより大きいときは行の長さとみなす
 * Perl Navigator は行全体を指すつもりで end の character に 500 を送ってくる
 * 行の数を超える line も、最後の行とみなす
 */
const offsetOf = (doc: Text, { line, character }: LspPosition): number => {
  const target = doc.line(Math.min(Math.max(line, 0), doc.lines - 1) + 1);
  return target.from + Math.min(Math.max(character, 0), target.length);
};

/** サーバが診断を作った文書 (syncedDoc) の位置を、そのあと書き換えた分だけずらす */
export const toDiagnostics = (plugin: LSPPlugin, items: readonly LspDiagnostic[]): Diagnostic[] => {
  const map = (position: LspPosition): number =>
    plugin.unsyncedChanges.mapPos(offsetOf(plugin.syncedDoc, position));
  return items.map((item) => {
    const source = [item.source, item.code].filter((part) => part !== undefined).join(" ");
    return {
      from: map(item.range.start),
      to: map(item.range.end),
      severity: SEVERITY[item.severity ?? 1] ?? "hint",
      message: item.message,
      ...(source === "" ? {} : { source }),
    };
  });
};

/**
 * サーバから届く診断 (textDocument/publishDiagnostics) をエディタに出す
 *
 * @codemirror/lsp-client の serverDiagnostics() は位置を行の長さで丸めないので、
 * LSPClient の notificationHandlers に渡して先に受け取る。false を返すと次の受け手に回る
 */
export const publishDiagnostics = (
  client: LSPClient,
  params: PublishDiagnosticsParams,
): boolean => {
  const file = client.workspace.getFile(params.uri);
  const stale =
    params.version !== undefined && params.version !== null && params.version !== file?.version;
  if (file === null || stale) {
    return false;
  }
  const view = file.getView();
  const plugin = view === null ? null : LSPPlugin.get(view);
  if (view === null || plugin === null) {
    return false;
  }
  view.dispatch(setDiagnostics(view.state, toDiagnostics(plugin, params.diagnostics)));
  return true;
};
