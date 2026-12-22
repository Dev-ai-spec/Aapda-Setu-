import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Database,
  Download,
  FileCode2,
  Play,
  Table2,
} from 'lucide-react';
import type { BundleFile, SqlQueryResult, TableSchemaInfo } from '../types.ts';

const PRESET_QUERIES = [
  {
    label: 'Incidents by State (JOIN)',
    sql: `SELECT s.name AS state, s.seismic_zone, COUNT(d.disaster_id) AS incidents, COALESCE(SUM(d.affected_count), 0) AS total_affected
FROM states s
LEFT JOIN disasters d ON s.state_id = d.state_id
GROUP BY s.state_id
ORDER BY total_affected DESC;`,
  },
  {
    label: 'Active NDRF Deployments',
    sql: `SELECT t.battalion_code, t.specialty, d.title AS incident, d.severity, dp.mission_status
FROM deployments dp
JOIN ndrf_teams t ON dp.team_id = t.team_id
JOIN disasters d ON dp.disaster_id = d.disaster_id
ORDER BY dp.deployed_at DESC;`,
  },
  {
    label: 'Low-Stock Depots',
    sql: `SELECT r.item_name, r.depot_city, s.name AS state, r.quantity_available, r.reorder_threshold, r.unit
FROM resources r
JOIN states s ON r.state_id = s.state_id
WHERE r.quantity_available <= r.reorder_threshold
ORDER BY (r.quantity_available - r.reorder_threshold) ASC;`,
  },
  {
    label: 'Camp Occupancy %',
    sql: `SELECT c.name, s.name AS state, c.current_occupancy, c.capacity,
       ROUND(100.0 * c.current_occupancy / NULLIF(c.capacity, 0), 1) AS fill_pct
FROM relief_camps c
JOIN states s ON c.state_id = s.state_id
ORDER BY fill_pct DESC;`,
  },
];

export default function PythonSqlView() {
  const [subTab, setSubTab] = useState<'sql' | 'schema' | 'bundle'>('sql');
  const [sqlText, setSqlText] = useState(PRESET_QUERIES[0].sql);
  const [result, setResult] = useState<SqlQueryResult | null>(null);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const [tables, setTables] = useState<TableSchemaInfo[]>([]);
  const [bundleFiles, setBundleFiles] = useState<BundleFile[]>([]);
  const [selectedFilePath, setSelectedFilePath] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void fetch('/api/db/schema')
      .then((r) => r.json())
      .then((data: { tables?: TableSchemaInfo[] }) => {
        if (Array.isArray(data.tables)) setTables(data.tables);
      })
      .catch(() => {});

    void fetch('/api/python-bundle/files')
      .then((r) => r.json())
      .then((data: { files?: BundleFile[] }) => {
        if (Array.isArray(data.files) && data.files.length > 0) {
          setBundleFiles(data.files);
          setSelectedFilePath(data.files[0].path);
        }
      })
      .catch(() => {});
  }, []);

  const runQuery = async (sqlOverride?: string) => {
    const queryToRun = sqlOverride ?? sqlText;
    setRunning(true);
    setQueryError(null);
    try {
      const res = await fetch('/api/db/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: queryToRun }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Query execution failed.');
      setResult(body as SqlQueryResult);
    } catch (err) {
      setResult(null);
      setQueryError(err instanceof Error ? err.message : 'Query failed.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void runQuery(PRESET_QUERIES[0].sql);
  }, []);

  const selectedFile = bundleFiles.find((f) => f.path === selectedFilePath) || bundleFiles[0];

  const handleCopyFile = async () => {
    if (!selectedFile) return;
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0B111A] text-slate-100">
      {/* Sub-navigation bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#131C2A] px-6 py-3">
        <div className="flex items-center gap-1" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'sql'}
            onClick={() => setSubTab('sql')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'sql'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Database className="h-3.5 w-3.5" />
            SQL Console
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'schema'}
            onClick={() => setSubTab('schema')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'schema'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            ER Schema ({tables.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'bundle'}
            onClick={() => setSubTab('bundle')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === 'bundle'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <FileCode2 className="h-3.5 w-3.5" />
            Python & SQL Bundle
          </button>
        </div>

        <a
          href="/api/python-bundle/download"
          className="flex items-center gap-1.5 bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
        >
          <Download className="h-3.5 w-3.5" />
          Download Python + SQL (.zip)
        </a>
      </div>

      {/* SQL Console */}
      {subTab === 'sql' && (
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-400">Presets:</span>
            {PRESET_QUERIES.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setSqlText(p.sql);
                  void runQuery(p.sql);
                }}
                className="border border-slate-700 bg-[#131C2A] px-2.5 py-1 text-xs text-slate-300 transition-colors hover:border-amber-500/60 hover:text-white"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="border border-slate-800 bg-[#0F172A]">
            <textarea
              value={sqlText}
              onChange={(e) => setSqlText(e.target.value)}
              rows={5}
              spellCheck={false}
              aria-label="Read-only SQL query editor"
              className="w-full resize-y bg-transparent p-4 font-mono text-xs leading-relaxed text-amber-100 focus:outline-none"
            />
            <div className="flex items-center justify-between border-t border-slate-800 px-4 py-2">
              <span className="text-[11px] text-slate-500">
                Read-only SQLite sandbox (SELECT / WITH / EXPLAIN, 200-row cap)
              </span>
              <button
                type="button"
                disabled={running}
                onClick={() => void runQuery()}
                className="flex items-center gap-1.5 bg-amber-500 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {running ? 'Running…' : 'Run Query'}
              </button>
            </div>
          </div>

          {queryError && (
            <div className="border border-red-500/40 bg-red-950/40 px-4 py-2.5 font-mono text-xs text-red-200">
              {queryError}
            </div>
          )}

          {result && (
            <div className="border border-slate-800 bg-[#131C2A]">
              <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 font-mono text-xs text-slate-400 tabular-nums">
                <span>
                  {result.row_count} row{result.row_count === 1 ? '' : 's'}
                  {result.truncated ? ' (truncated to 200)' : ''}
                </span>
                <span>{result.execution_ms.toFixed(2)} ms</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0F172A] font-mono text-slate-300">
                      {result.columns.map((col) => (
                        <th key={col} className="whitespace-nowrap px-4 py-2.5 font-semibold">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums">
                    {result.rows.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b border-slate-800/70 last:border-b-0 hover:bg-slate-800/40"
                      >
                        {result.columns.map((col) => (
                          <td
                            key={col}
                            className="whitespace-nowrap px-4 py-2 text-slate-200"
                          >
                            {row[col] === null || row[col] === undefined ? (
                              <span className="text-slate-600">NULL</span>
                            ) : (
                              String(row[col])
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ER Schema Explorer */}
      {subTab === 'schema' && (
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-6 md:grid-cols-2">
          {tables.map((tbl) => (
            <section key={tbl.name} className="border border-slate-800 bg-[#131C2A]">
              <div className="flex items-center justify-between border-b border-slate-800 bg-[#0F172A] px-4 py-2.5">
                <h3 className="font-mono text-sm font-semibold text-amber-400">{tbl.name}</h3>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {tbl.row_count} rows
                </span>
              </div>
              <div className="divide-y divide-slate-800/70 px-4 py-1 text-xs">
                {tbl.columns.map((col) => {
                  const fk = tbl.foreign_keys.find((f) => f.from === col.name);
                  return (
                    <div
                      key={col.name}
                      className="flex items-center justify-between gap-2 py-1.5 font-mono"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-slate-100">{col.name}</span>
                        {col.pk === 1 && (
                          <span className="text-[10px] font-semibold text-amber-400">PK</span>
                        )}
                        {fk && (
                          <span className="text-[10px] text-sky-400">
                            → {fk.table}.{fk.to}
                          </span>
                        )}
                      </div>
                      <span className="text-slate-500">
                        {col.type || 'ANY'}
                        {col.notnull ? ' NOT NULL' : ''}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Python & SQL Bundle Preview */}
      {subTab === 'bundle' && (
        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[270px_1fr]">
          <aside className="overflow-y-auto border-b border-slate-800 bg-[#0F172A] p-3 lg:border-b-0 lg:border-r">
            <div className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Live Generated Files
            </div>
            <div className="space-y-1">
              {bundleFiles.map((file) => {
                const active = file.path === selectedFile?.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedFilePath(file.path)}
                    className={`w-full border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-amber-500/70 bg-slate-800 text-white'
                        : 'border-transparent text-slate-300 hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="font-mono text-xs font-medium">{file.path}</div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{file.description}</div>
                  </button>
                );
              })}
            </div>
          </aside>

          <main className="flex min-h-0 flex-col bg-[#070B12]">
            {selectedFile && (
              <>
                <div className="flex items-center justify-between border-b border-slate-800 bg-[#131C2A] px-5 py-2.5">
                  <div>
                    <div className="font-mono text-xs font-semibold text-amber-400">
                      {selectedFile.path}
                    </div>
                    <div className="text-[11px] text-slate-400">{selectedFile.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCopyFile()}
                    className="flex items-center gap-1.5 border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <pre className="flex-1 overflow-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
                  <code>{selectedFile.content}</code>
                </pre>
              </>
            )}
          </main>
        </div>
      )}
    </div>
  );
}
