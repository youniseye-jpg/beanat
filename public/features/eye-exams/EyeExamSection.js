// ميزة فحص العين مستقلة.
// إذا حذفت هذا الملف، يختفي قسم فحص العين من إضافة الزبون ويبقى باقي الموقع يعمل.
export const ENABLED = true;

const escapeHtml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

function readT(api) {
  return typeof api?.t === 'function' ? api.t : (key) => key;
}

function examBlockHtml(exam, index, t) {
  const e = exam || {};
  return `
    <div class="sub-card eye-exam-block" data-eye-index="${index}" data-eye-id="${escapeHtml(e.id || '')}">
      <div class="section-title small">${escapeHtml(t('eye_exam'))} ${index + 1}</div>
      <div class="date-row">
        <input data-exam-field="date" type="date" value="${escapeHtml(e.date || '')}" />
        <button type="button" class="mini-btn danger" data-remove-exam="${index}">${escapeHtml(t('remove_exam'))}</button>
      </div>
      <div class="mini-label">OD</div>
      <div class="triple-grid">
        <input data-exam-field="odSph" placeholder="OD SPH" value="${escapeHtml(e.odSph || '')}" />
        <input data-exam-field="odCyl" placeholder="OD CYL" value="${escapeHtml(e.odCyl || '')}" />
        <input data-exam-field="odAxis" placeholder="OD AXIS" value="${escapeHtml(e.odAxis || '')}" />
      </div>
      <div class="mini-label">OS</div>
      <div class="triple-grid">
        <input data-exam-field="osSph" placeholder="OS SPH" value="${escapeHtml(e.osSph || '')}" />
        <input data-exam-field="osCyl" placeholder="OS CYL" value="${escapeHtml(e.osCyl || '')}" />
        <input data-exam-field="osAxis" placeholder="OS AXIS" value="${escapeHtml(e.osAxis || '')}" />
      </div>
      <textarea data-exam-field="note" placeholder="${escapeHtml(t('exam_note'))}">${escapeHtml(e.note || '')}</textarea>
    </div>
  `;
}

export function renderEyeExamSection(container, customer, api) {
  const t = readT(api);
  const exams = Array.isArray(customer?.exams) && customer.exams.length ? customer.exams.map((e) => ({ ...e })) : [api.emptyExam()];
  container.innerHTML = `
    <div class="section-title">${escapeHtml(t('eye_exam'))}</div>
    <div id="eyeExamBlocks">${exams.map((exam, index) => examBlockHtml(exam, index, t)).join('')}</div>
    <button type="button" class="primary wide" id="addEyeExamBtn">+ ${escapeHtml(t('add_exam'))}</button>
    <div class="hint">${escapeHtml(t('exam_hint'))}</div>
  `;

  function collect() {
    return [...container.querySelectorAll('.eye-exam-block')].map((block) => {
      const read = (field) => block.querySelector(`[data-exam-field="${field}"]`)?.value?.trim() || '';
      return {
        id: block.dataset.eyeId || api.uid('exam'),
        date: read('date'),
        odSph: read('odSph'),
        odCyl: read('odCyl'),
        odAxis: read('odAxis'),
        osSph: read('osSph'),
        osCyl: read('osCyl'),
        osAxis: read('osAxis'),
        note: read('note'),
      };
    });
  }

  function rerender(nextExams) {
    container.querySelector('#eyeExamBlocks').innerHTML = nextExams.map((exam, index) => examBlockHtml(exam, index, t)).join('');
  }

  container.querySelector('#addEyeExamBtn')?.addEventListener('click', () => {
    rerender([...collect(), api.emptyExam()]);
  });

  container.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-exam]');
    if (!button) return;
    const index = Number(button.dataset.removeExam);
    const next = collect().filter((_, i) => i !== index);
    rerender(next.length ? next : [api.emptyExam()]);
  });

  return { collect };
}
