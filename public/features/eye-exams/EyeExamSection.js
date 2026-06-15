// ميزة فحص العين مستقلة.
// إذا حذفت هذا الملف، يختفي قسم فحص العين من إضافة الزبون ويبقى باقي الموقع يعمل.
export const ENABLED = true;

function examBlockHtml(exam, index) {
  const e = exam || {};
  return `
    <div class="sub-card eye-exam-block" data-eye-index="${index}">
      <div class="section-title small">فحص العين ${index + 1}</div>
      <div class="date-row">
        <input data-exam-field="date" type="date" value="${e.date || ''}" />
        <button type="button" class="mini-btn danger" data-remove-exam="${index}">حذف الفحص</button>
      </div>
      <div class="mini-label">OD</div>
      <div class="triple-grid">
        <input data-exam-field="odSph" placeholder="OD SPH" value="${e.odSph || ''}" />
        <input data-exam-field="odCyl" placeholder="OD CYL" value="${e.odCyl || ''}" />
        <input data-exam-field="odAxis" placeholder="OD AXIS" value="${e.odAxis || ''}" />
      </div>
      <div class="mini-label">OS</div>
      <div class="triple-grid">
        <input data-exam-field="osSph" placeholder="OS SPH" value="${e.osSph || ''}" />
        <input data-exam-field="osCyl" placeholder="OS CYL" value="${e.osCyl || ''}" />
        <input data-exam-field="osAxis" placeholder="OS AXIS" value="${e.osAxis || ''}" />
      </div>
      <textarea data-exam-field="note" placeholder="ملاحظة الفحص">${e.note || ''}</textarea>
    </div>
  `;
}

export function renderEyeExamSection(container, customer, api) {
  const exams = Array.isArray(customer?.exams) && customer.exams.length ? customer.exams.map((e) => ({ ...e })) : [api.emptyExam()];
  container.innerHTML = `
    <div class="section-title">فحص العين</div>
    <div id="eyeExamBlocks">${exams.map(examBlockHtml).join('')}</div>
    <button type="button" class="primary wide" id="addEyeExamBtn">+ إضافة فحص</button>
    <div class="hint">يمكن إضافة أكثر من فحص لنفس الزبون. حذف هذا الملف يخفي هذا القسم فقط.</div>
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
    container.querySelector('#eyeExamBlocks').innerHTML = nextExams.map(examBlockHtml).join('');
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
