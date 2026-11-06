import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Editor from '../../src/features/formTemplates/components/VisualTemplateEditor';
import { formTemplateApi } from '../../src/features/formTemplates/api';
import '../../src/index.css';

let fields = JSON.parse(localStorage.getItem('signature-fields') || 'null') || ['don_vi', 'tac_gia'].map((key, i) => ({
  id: key, fieldKey: key, label: key, dataType: 'IMAGE', paragraphIndex: 0,
  runIndex: i, tableIndex: 0, tableRowIndex: 0, startOffset: 0, endOffset: 0,
  tableColumns: JSON.stringify({ width: 194, height: 124, wrapMode: 'inline', cellIndex: i, isLayoutTable: true }),
}));
const response = result => Promise.resolve({ data: { result } });
formTemplateApi.getById = () => response({ id: 'signatures', name: 'Kiểm thử hai chữ ký', status: 'DRAFT' });
formTemplateApi.getRunFields = () => response(fields);
formTemplateApi.getPreviewRuns = () => Promise.resolve({data: `<div class="docx-runs-preview"><p data-p="0">Biểu mẫu chữ ký</p><table data-t="0" style="width:100%;border:none"><tr><td style="width:50%"><p>Xác nhận của đơn vị</p><p>[don_vi]</p><p>(Ký ghi rõ họ tên)</p></td><td style="width:50%"><p>Tác giả</p><p>[tac_gia]</p><p>(Ký ghi rõ họ tên)</p></td></tr></table><p data-p="1">Cuối biểu mẫu</p></div>`});
const update = (_template, id, payload) => {
  fields = fields.map(field => field.id === id ? { ...field, ...payload } : field);
  localStorage.setItem('signature-fields', JSON.stringify(fields));
  return response(fields.find(field => field.id === id));
};
formTemplateApi.updateRunField = update;
formTemplateApi.updateFieldPosition = update;
formTemplateApi.saveWordContent = (_id, html) => { localStorage.setItem('signature-html', html); return response({}); };
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/editor/signatures']}><Routes><Route path="/editor/:id" element={<Editor />} /></Routes></MemoryRouter></QueryClientProvider>);
