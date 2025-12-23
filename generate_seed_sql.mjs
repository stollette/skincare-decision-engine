import fs from 'node:fs';
import path from 'node:path';

function parseCSV(text) {
  // Minimal RFC4180-ish CSV parser supporting quoted fields and commas/newlines inside quotes.
  const rows = [];
  let i = 0;
  let field = '';
  let row = [];
  let inQuotes = false;

  while (i < text.length) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        const next = text[i + 1];
        if (next === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i++;
        continue;
      }
      field += c;
      i++;
      continue;
    }

    if (c === '"') {
      inQuotes = true;
      i++;
      continue;
    }

    if (c === ',') {
      row.push(field);
      field = '';
      i++;
      continue;
    }

    if (c === '\n') {
      row.push(field);
      field = '';
      rows.push(row);
      row = [];
      i++;
      continue;
    }

    if (c === '\r') {
      // Ignore CR (handles CRLF)
      i++;
      continue;
    }

    field += c;
    i++;
  }

  // flush
  row.push(field);
  rows.push(row);
  return rows;
}

function sqlEscape(value) {
  if (value === null || value === undefined) return 'NULL';
  return `'${String(value).replaceAll("'", "''")}'`;
}

function upsertDatasetSQL({ name, description, source_path, row_count }) {
  return `INSERT INTO datasets(name, description, source_path, row_count, updated_at)
VALUES (${sqlEscape(name)}, ${sqlEscape(description)}, ${sqlEscape(source_path)}, ${row_count}, datetime('now'))
ON CONFLICT(name) DO UPDATE SET
  description=excluded.description,
  source_path=excluded.source_path,
  row_count=excluded.row_count,
  updated_at=datetime('now');\n`;
}

function clearDatasetSQL(name) {
  return `DELETE FROM records WHERE dataset=${sqlEscape(name)};\n`;
}

function insertRecordSQL(dataset, idx, obj) {
  const json = JSON.stringify(obj);
  return `INSERT INTO records(dataset, idx, data_json) VALUES (${sqlEscape(dataset)}, ${idx}, ${sqlEscape(json)});
`;
}

function csvFileToDataset(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const rows = parseCSV(text);
  if (rows.length < 2) {
    return { header: [], objects: [] };
  }
  const header = rows[0].map(h => (h ?? '').trim());
  const objects = [];

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    // Skip empty trailing line
    if (cols.length === 1 && (cols[0] ?? '').trim() === '') continue;
    const obj = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c] || `col_${c}`] = (cols[c] ?? '').trim();
    }
    objects.push(obj);
  }

  return { header, objects };
}

function collectCSVFiles(seedRoot) {
  const csvs = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.csv')) csvs.push(full);
    }
  }
  walk(seedRoot);
  return csvs.sort();
}

const repoRoot = process.cwd();
const seedRoot = path.join(repoRoot, 'seed');
const csvFiles = collectCSVFiles(seedRoot);

let sql = '';
sql += 'BEGIN;\n';

for (const file of csvFiles) {
  const rel = path.relative(repoRoot, file).replaceAll('\\', '/');
  const base = path.basename(file, '.csv');
  const datasetName = base;
  const description = `Seeded from ${rel}`;

  const { objects } = csvFileToDataset(file);

  sql += upsertDatasetSQL({ name: datasetName, description, source_path: rel, row_count: objects.length });
  sql += clearDatasetSQL(datasetName);

  for (let i = 0; i < objects.length; i++) {
    sql += insertRecordSQL(datasetName, i, objects[i]);
  }
  sql += '\n';
}

sql += 'COMMIT;\n';

fs.writeFileSync(path.join(repoRoot, 'seed.generated.sql'), sql, 'utf8');
console.log(`Generated seed.generated.sql for ${csvFiles.length} CSV files.`);
