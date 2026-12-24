import {useState} from 'react';
import {Check, Copy, Download, FolderArchive} from 'lucide-react';
import {
  PROJECT_FILES,
  downloadProjectZip,
  downloadSingleFile,
} from '../lib/projectFiles.ts';

export function ProjectFilesView() {
  const [selectedName, setSelectedName] = useState(PROJECT_FILES[0].name);
  const [copied, setCopied] = useState(false);

  const active = PROJECT_FILES.find((f) => f.name === selectedName) ?? PROJECT_FILES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(active.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Python Project Source Files
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Run locally with{' '}
            <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
              pip install -r requirements.txt &amp;&amp; streamlit run app.py
            </code>
          </p>
        </div>
        <button
          type="button"
          onClick={() => void downloadProjectZip()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
        >
          <FolderArchive className="h-3.5 w-3.5" />
          Download project (.zip)
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <aside className="rounded-xl border border-slate-200 bg-white p-3 lg:col-span-4">
          <p className="px-2.5 pb-2 pt-1 text-xs font-medium text-slate-500">
            Folder structure ({PROJECT_FILES.length} files)
          </p>
          <div className="space-y-0.5">
            {PROJECT_FILES.map((file) => (
              <button
                key={file.name}
                type="button"
                onClick={() => setSelectedName(file.name)}
                className={`w-full rounded-lg px-3 py-2.5 text-left transition-colors ${
                  file.name === active.name
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-medium">{file.name}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      file.name === active.name ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {file.lines} lines
                  </span>
                </div>
                <p
                  className={`mt-0.5 line-clamp-1 text-[11px] ${
                    file.name === active.name ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {file.role}
                </p>
              </button>
            ))}
          </div>
        </aside>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div>
              <h3 className="font-mono text-sm font-semibold text-slate-900">{active.name}</h3>
              <p className="text-xs text-slate-500">{active.role}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => downloadSingleFile(active)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download
              </button>
            </div>
          </div>

          <pre className="max-h-[600px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
            <code>{active.content}</code>
          </pre>
        </section>
      </div>
    </div>
  );
}
