"use client";

import { useMemo, useState } from "react";
import Papa from "papaparse";

type AnalyzeResult = {
  summary: string;
  hotTopics: { topic: string; detail: string }[];
  actionItems: { title: string; reason: string; priority: "high" | "medium" | "low" }[];
  sentiment: string;
};

type ParsedMessage = {
  author: string;
  text: string;
  dateMs: number | null;
  dateLabel: string;
  raw: Record<string, string>;
};

function pickColumn(headers: string[], candidates: string[]): string | null {
  const lower = headers.map((h) => h.toLowerCase());
  for (const c of candidates) {
    const i = lower.findIndex((h) => h.includes(c));
    if (i >= 0) return headers[i];
  }
  return null;
}

const SYSTEM_MSG_PATTERNS = [
  /님이 들어왔습니다/,
  /님이 나갔습니다/,
  /님을 내보냈습니다/,
  /방장이 .+님에게/,
  /채팅방 관리자가/,
  /운영정책을 위반한/,
  /타인, 기관 등의 사칭에 유의/,
];

function isSystemMessage(text: string): boolean {
  return SYSTEM_MSG_PATTERNS.some((p) => p.test(text));
}

// "2026.4.30 9:53" or "2026-04-30 09:53" or ISO → ms (UTC-agnostic, treats as local)
function parseKakaoDate(raw: string): number | null {
  if (!raw) return null;
  const s = raw.trim();
  const m = s.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[ T](\d{1,2}):(\d{1,2}))?/);
  if (m) {
    const [, y, mo, d, hh = "0", mm = "0"] = m;
    const dt = new Date(+y, +mo - 1, +d, +hh, +mm);
    return isNaN(dt.getTime()) ? null : dt.getTime();
  }
  const fallback = Date.parse(s);
  return isNaN(fallback) ? null : fallback;
}

function normalizeRows(rows: Record<string, string>[]): ParsedMessage[] {
  if (rows.length === 0) return [];
  const headers = Object.keys(rows[0]).map((h) => h.replace(/^﻿/, ""));
  const headerMap = Object.keys(rows[0]).reduce<Record<string, string>>((acc, orig) => {
    acc[orig.replace(/^﻿/, "")] = orig;
    return acc;
  }, {});

  const authorCol = pickColumn(headers, ["author", "user", "sender", "name", "작성자", "이름", "닉네임"]);
  const textCol = pickColumn(headers, ["message", "content", "text", "메시지", "내용", "본문"]);
  const dateCol = pickColumn(headers, ["date", "time", "datetime", "날짜", "시간"]);

  return rows
    .map<ParsedMessage>((row) => {
      const dateRaw = dateCol ? row[headerMap[dateCol]] || "" : "";
      const base = {
        dateMs: parseKakaoDate(dateRaw),
        dateLabel: dateRaw,
        raw: row,
      };
      if (textCol) {
        return {
          author: authorCol ? row[headerMap[authorCol]] || "익명" : "익명",
          text: row[headerMap[textCol]] || "",
          ...base,
        };
      }
      const all = headers.map((h) => row[headerMap[h]]).filter(Boolean).join(" | ");
      return { author: "익명", text: all, ...base };
    })
    .filter((m) => m.text.trim().length > 0 && !isSystemMessage(m.text));
}

const COUNT_OPTIONS = [100, 300, 500, 1000, 2000];

export default function Home() {
  const [messages, setMessages] = useState<ParsedMessage[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [maxCount, setMaxCount] = useState<number>(500);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<AnalyzeResult | null>(null);
  const [error, setError] = useState<string>("");

  const dateRange = useMemo(() => {
    const withDates = messages.filter((m) => m.dateMs !== null);
    if (withDates.length === 0) return null;
    const times = withDates.map((m) => m.dateMs as number);
    return {
      min: new Date(Math.min(...times)),
      max: new Date(Math.max(...times)),
    };
  }, [messages]);

  const filtered = useMemo(() => {
    let out = messages;
    if (fromDate) {
      const fromMs = new Date(fromDate).getTime();
      out = out.filter((m) => m.dateMs === null || m.dateMs >= fromMs);
    }
    if (out.length > maxCount) out = out.slice(-maxCount);
    return out;
  }, [messages, fromDate, maxCount]);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    setResult(null);
    setError("");
    setFromDate("");
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (r) => setMessages(normalizeRows(r.data)),
      error: (err) => setError(`CSV 파싱 실패: ${err.message}`),
    });
  }

  async function runAnalyze() {
    if (filtered.length === 0) return;
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const payload = filtered.map((m) => ({ author: m.author, text: m.text }));
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "분석 실패");
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "알 수 없는 오류");
    } finally {
      setLoading(false);
    }
  }

  const toISODate = (d: Date) => d.toISOString().slice(0, 10);

  return (
    <main className="max-w-3xl mx-auto px-6 py-12">
      <header className="mb-10">
        <h1 className="text-3xl font-bold mb-2">방장 도우미</h1>
        <p className="text-zinc-400 text-sm">
          채팅방 CSV를 올리면 핫토픽과 액션 아이템을 뽑아줍니다.
        </p>
      </header>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 mb-6">
        <label className="block">
          <span className="text-sm font-medium text-zinc-300">CSV 파일</span>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleFile}
            className="mt-3 block w-full text-sm text-zinc-300
              file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0
              file:bg-indigo-600 file:text-white file:font-medium
              hover:file:bg-indigo-500 cursor-pointer"
          />
        </label>
        {fileName && (
          <p className="mt-3 text-xs text-zinc-500">
            {fileName} · {messages.length}개 메시지 인식
            {dateRange && (
              <>
                {" · "}
                {toISODate(dateRange.min)} ~ {toISODate(dateRange.max)}
              </>
            )}
          </p>
        )}
      </section>

      {messages.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">분석 옵션</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm text-zinc-400">시작 날짜 (이후 메시지만)</span>
              <input
                type="date"
                value={fromDate}
                min={dateRange ? toISODate(dateRange.min) : undefined}
                max={dateRange ? toISODate(dateRange.max) : undefined}
                onChange={(e) => setFromDate(e.target.value)}
                className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200
                  focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {fromDate && (
                <button
                  type="button"
                  onClick={() => setFromDate("")}
                  className="mt-1 text-xs text-zinc-500 hover:text-zinc-300"
                >
                  ↺ 전체 기간으로 초기화
                </button>
              )}
            </label>
            <label className="block">
              <span className="text-sm text-zinc-400">분석할 메시지 수 (최근부터)</span>
              <select
                value={maxCount}
                onChange={(e) => setMaxCount(Number(e.target.value))}
                className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-200
                  focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {COUNT_OPTIONS.map((n) => (
                  <option key={n} value={n}>
                    최근 {n.toLocaleString()}개
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-4 text-xs text-zinc-500">
            실제 분석 대상: <span className="text-zinc-300 font-medium">{filtered.length.toLocaleString()}개</span>
          </p>
        </section>
      )}

      {messages.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">미리보기</h2>
            <button
              onClick={runAnalyze}
              disabled={loading || filtered.length === 0}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500
                disabled:bg-zinc-700 disabled:cursor-not-allowed text-sm font-medium"
            >
              {loading ? "분석 중..." : "분석 시작"}
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto space-y-2 text-sm">
            {filtered.slice(0, 30).map((m, i) => (
              <div key={i} className="flex gap-3 border-b border-zinc-800 pb-2">
                <span className="text-indigo-400 font-medium min-w-20">{m.author}</span>
                <span className="text-zinc-300 flex-1">{m.text}</span>
              </div>
            ))}
            {filtered.length > 30 && (
              <p className="text-xs text-zinc-500 pt-2">...외 {filtered.length - 30}개</p>
            )}
            {filtered.length === 0 && (
              <p className="text-xs text-zinc-500">조건에 맞는 메시지가 없어요. 시작 날짜를 조정해보세요.</p>
            )}
          </div>
        </section>
      )}

      {error && (
        <div className="rounded-2xl border border-red-900 bg-red-950/50 p-4 mb-6 text-sm text-red-300">
          {error}
        </div>
      )}

      {result && <ResultView result={result} />}
    </main>
  );
}

function ResultView({ result }: { result: AnalyzeResult }) {
  const priorityColor = {
    high: "bg-red-500/20 text-red-300 border-red-900",
    medium: "bg-amber-500/20 text-amber-300 border-amber-900",
    low: "bg-zinc-500/20 text-zinc-300 border-zinc-700",
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h2 className="text-lg font-semibold mb-3">한 줄 요약</h2>
        <p className="text-zinc-200 leading-relaxed">{result.summary}</p>
        {result.sentiment && (
          <p className="mt-3 text-xs text-zinc-500">분위기: {result.sentiment}</p>
        )}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h2 className="text-lg font-semibold mb-3">핫토픽</h2>
        <ul className="space-y-3">
          {result.hotTopics.map((t, i) => (
            <li key={i} className="border-l-2 border-indigo-500 pl-3">
              <div className="font-medium text-zinc-100">{t.topic}</div>
              <div className="text-sm text-zinc-400 mt-1">{t.detail}</div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6">
        <h2 className="text-lg font-semibold mb-3">방장 액션 아이템</h2>
        <ul className="space-y-3">
          {result.actionItems.map((a, i) => (
            <li key={i} className="rounded-lg border border-zinc-800 bg-zinc-950/50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="font-medium text-zinc-100">{a.title}</div>
                <span className={`text-xs px-2 py-1 rounded border ${priorityColor[a.priority]}`}>
                  {a.priority}
                </span>
              </div>
              <div className="text-sm text-zinc-400 mt-2">{a.reason}</div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
