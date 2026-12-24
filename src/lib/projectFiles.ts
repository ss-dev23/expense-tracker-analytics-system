import JSZip from 'jszip';
import configPy from '../../config.py?raw';
import appPy from '../../app.py?raw';
import databasePy from '../../database.py?raw';
import queriesSql from '../../queries.sql?raw';
import analyticsPy from '../../analytics.py?raw';
import reportsPy from '../../reports.py?raw';
import requirementsTxt from '../../requirements.txt?raw';
import testCrudPy from '../../test_crud.py?raw';
import readmeMd from '../../README.md?raw';

export interface ProjectFileEntry {
  name: string;
  role: string;
  language: 'python' | 'sql' | 'text';
  content: string;
  lines: number;
}

export const PROJECT_FILES: ProjectFileEntry[] = [
  {
    name: 'config.py',
    role: 'INR currency constants (₹ / INR) and Indian digit grouping formatters',
    language: 'python',
    content: configPy,
    lines: configPy.trimEnd().split('\n').length,
  },
  {
    name: 'database.py',
    role: 'SQLite schema, init_db(), CRUD & parameterized query execution',
    language: 'python',
    content: databasePy,
    lines: databasePy.trimEnd().split('\n').length,
  },
  {
    name: 'queries.sql',
    role: '9 named parameterized analytics queries for SQLite',
    language: 'sql',
    content: queriesSql,
    lines: queriesSql.trimEnd().split('\n').length,
  },
  {
    name: 'analytics.py',
    role: 'Pandas aggregations and Matplotlib visualizations',
    language: 'python',
    content: analyticsPy,
    lines: analyticsPy.trimEnd().split('\n').length,
  },
  {
    name: 'reports.py',
    role: 'CSV export and ReportLab Platypus PDF report builder',
    language: 'python',
    content: reportsPy,
    lines: reportsPy.trimEnd().split('\n').length,
  },
  {
    name: 'app.py',
    role: 'Multi-page Streamlit application entry point',
    language: 'python',
    content: appPy,
    lines: appPy.trimEnd().split('\n').length,
  },
  {
    name: 'test_crud.py',
    role: 'CRUD smoke test covering insert, read, update, validation, and delete',
    language: 'python',
    content: testCrudPy,
    lines: testCrudPy.trimEnd().split('\n').length,
  },
  {
    name: 'requirements.txt',
    role: 'Pinned Python dependencies (Streamlit, Pandas, Matplotlib, ReportLab)',
    language: 'text',
    content: requirementsTxt,
    lines: requirementsTxt.trimEnd().split('\n').length,
  },
  {
    name: 'README.md',
    role: 'Project overview, setup steps, schema, folder structure, and roadmap',
    language: 'text',
    content: readmeMd,
    lines: readmeMd.trimEnd().split('\n').length,
  },
];

export const RAW_QUERIES_SQL = queriesSql;

export function downloadSingleFile(file: ProjectFileEntry) {
  const blob = new Blob([file.content], {type: 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function downloadProjectZip() {
  const zip = new JSZip();
  for (const file of PROJECT_FILES) {
    zip.file(file.name, file.content);
  }

  const blob = await zip.generateAsync({type: 'blob'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'expense-tracker-python.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
