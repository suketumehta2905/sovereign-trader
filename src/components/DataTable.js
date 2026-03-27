import React from 'react';

/**
 * Reusable data table
 * columns: [{ key, label, render?, align? }]
 * rows: array of data objects
 */
export default function DataTable({ columns, rows, emptyMsg = 'No data yet.' }) {
  if (!rows || rows.length === 0) {
    return (
      <div className="empty-state">
        <div className="icon">📋</div>
        <p>{emptyMsg}</p>
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ textAlign: col.align || 'left' }}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id || i}>
              {columns.map((col) => (
                <td
                  key={col.key}
                  className="mono"
                  style={{ textAlign: col.align || 'left' }}
                >
                  {col.render ? col.render(row[col.key], row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
