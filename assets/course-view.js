(() => {
  const base = new URL('../', document.currentScript.src);
  const body = document.body;
  const day = body.dataset.courseDay;
  const grade = body.dataset.courseGrade || '6';
  const courseRoot = level => ['7','8'].includes(level) ? 'grades/grade-' + level + '/' : '';
  const active = sessionStorage.getItem('mc-teacher') === '1';
  const view = body.dataset.courseView;
  const assessments = new Set(['015','030','045','060','075','090','105','120','135','140']);
  const practice = n => new URL(courseRoot(grade) + 'practice/day-' + n + '.html', base).href;
  if (!active && view === 'assessment') {
    location.replace(practice(day));
    return;
  }
  document.documentElement.dataset.mode = active ? 'teacher' : 'student';
  let printFrame;
  const printSheet = (sheet, title) => {
    printFrame?.remove();
    const frame = document.createElement('iframe');
    printFrame = frame;
    frame.className = 'teacher-print-frame';
    frame.title = title;
    const printDocument = document.implementation.createHTMLDocument(title);
    for (const path of ['assets/style.css', 'assets/teacher-print.css']) {
      const link = printDocument.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL(path, base).href;
      printDocument.head.append(link);
    }
    printDocument.body.append(sheet);
    frame.onload = async () => {
      await frame.contentDocument.fonts.ready;
      frame.contentWindow.addEventListener('afterprint', () => frame.remove(), {once: true});
      frame.contentWindow.focus();
      frame.contentWindow.print();
    };
    frame.srcdoc = '<!doctype html>' + printDocument.documentElement.outerHTML;
    document.body.append(frame);
  };
  const studentPrintHeader = lesson => {
    const header = document.createElement('header');
    header.className = 'classwork-header';
    const title = document.createElement('h1');
    const lessonTitle = lesson.querySelector('h1').cloneNode(true);
    lessonTitle.querySelector('.day-label')?.remove();
    title.textContent = 'Math Coach · Grade ' + grade + ' · Day ' + day + ' · ' + lessonTitle.textContent.trim();
    const identity = document.createElement('div');
    identity.className = 'classwork-identity';
    identity.innerHTML = '<span>Name <span class="name-line"></span></span><span>Date <span class="date-line"></span></span>';
    header.append(title, identity);
    return header;
  };
  const preparePrintedQuestions = questions => {
    questions.className = 'classwork-questions';
    questions.querySelectorAll('.question-tag, .work-space').forEach(element => element.remove());
    questions.querySelectorAll('input').forEach(input => { input.checked = false; input.removeAttribute('checked'); });
    questions.querySelectorAll('.response-options').forEach(options => {
      if ([...options.children].every(option => option.textContent.trim().length <= 40)) {
        options.classList.add('compact-options');
      }
    });
  };
  if (active && view === 'lesson') {
    const tools = document.querySelector('.lesson-tools');
    const lesson = document.querySelector('.lesson-shell');
    const practiceSection = lesson?.querySelector('#practice');
    const printLesson = kind => {
      const sheet = document.createElement('main');
      sheet.className = kind === 'classwork' ? 'classwork-sheet' : 'lesson-shell lesson-plan-sheet';
      if (kind === 'classwork') {
        const questions = practiceSection.querySelector('.problems').cloneNode(true);
        preparePrintedQuestions(questions);
        sheet.append(studentPrintHeader(lesson), questions);
      } else {
        for (const child of lesson.children) {
          if (child === practiceSection) break;
          if (!child.matches('.lesson-tools')) sheet.append(child.cloneNode(true));
        }
      }
      printSheet(sheet, kind === 'classwork' ? 'Print Classwork' : 'Print Lesson Plan');
    };
    if (tools && practiceSection) {
      for (const [kind, label] of [['lesson-plan', 'Print Lesson Plan'], ['classwork', 'Print Classwork']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.dataset.teacherOnly = '';
        button.addEventListener('click', () => printLesson(kind));
        tools.append(button);
      }
    }
  }
  if (active && view === 'assessment' && day !== '140') {
    const lesson = document.querySelector('.lesson-shell');
    const tools = lesson.querySelector('.lesson-tools');
    const questions = [...lesson.querySelectorAll('#practice .problems > li')];
    const customize = document.createElement('button');
    customize.type = 'button';
    customize.textContent = 'Customize Test';
    customize.dataset.teacherOnly = '';
    customize.setAttribute('aria-haspopup', 'dialog');
    customize.setAttribute('aria-controls', 'customize-test-dialog');
    tools.append(customize);

    const dialog = document.createElement('dialog');
    dialog.id = 'customize-test-dialog';
    dialog.className = 'practice-help-dialog customize-test-dialog';
    dialog.setAttribute('aria-labelledby', 'customize-test-title');
    dialog.innerHTML = '<div class="practice-help-header"><h2 id="customize-test-title">Customize Test</h2><button type="button" class="practice-help-close" aria-label="Close customize test">×</button></div>' +
      '<form class="test-selection-form"><div class="test-selection-actions" role="group" aria-label="Quick question selection"></div><div class="test-question-selection"></div>' +
      '<div class="test-selection-footer"><p role="status" aria-live="polite"></p><button type="submit" class="practice-help-button">Print Test</button></div></form>';
    const form = dialog.querySelector('form');
    const choices = dialog.querySelector('.test-question-selection');
    questions.forEach((question, index) => {
      const label = document.createElement('label');
      label.className = 'test-question-choice';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'test-question';
      checkbox.value = index;
      checkbox.checked = true;
      const text = document.createElement('span');
      const number = document.createElement('strong');
      number.textContent = 'Question ' + (index + 1);
      const prompt = document.createElement('span');
      prompt.innerHTML = question.querySelector('p').innerHTML;
      text.append(number, prompt);
      label.append(checkbox, text);
      choices.append(label);
    });
    const checkboxes = [...choices.querySelectorAll('input')];
    const updateSelection = () => {
      const selected = checkboxes.filter(checkbox => checkbox.checked).length;
      dialog.querySelector('[role=status]').textContent = selected + ' of ' + questions.length + ' questions selected';
      form.querySelector('[type=submit]').disabled = selected === 0;
    };
    const actions = dialog.querySelector('.test-selection-actions');
    for (const [label, select] of [
      ['All', () => true],
      ['None', () => false],
      ['Odds', index => index % 2 === 0],
      ['Evens', index => index % 2 === 1]
    ]) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'teacher-toggle';
      button.textContent = label;
      button.addEventListener('click', () => {
        checkboxes.forEach((checkbox, index) => { checkbox.checked = select(index); });
        updateSelection();
      });
      actions.append(button);
    }
    choices.addEventListener('change', updateSelection);
    form.addEventListener('submit', event => {
      event.preventDefault();
      const selected = checkboxes.filter(checkbox => checkbox.checked);
      if (!selected.length) return;
      const test = document.createElement('main');
      for (let start = 0; start < selected.length; start += 10) {
        const pageQuestions = selected.slice(start, start + 10);
        const sheet = document.createElement('section');
        sheet.className = 'classwork-sheet custom-test-sheet';
        const list = document.createElement('ol');
        for (const checkbox of pageQuestions) {
          const index = Number(checkbox.value);
          const question = questions[index].cloneNode(true);
          question.dataset.testNumber = index + 1;
          question.value = index + 1;
          list.append(question);
        }
        preparePrintedQuestions(list);
        list.style.gridTemplateRows = 'repeat(' + Math.ceil(pageQuestions.length / 2) + ', minmax(0, 1fr))';
        sheet.append(studentPrintHeader(lesson), list);
        test.append(sheet);
      }
      printSheet(test, 'Print Test');
    });
    dialog.querySelector('.practice-help-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => customize.focus());
    customize.addEventListener('click', () => dialog.showModal());
    updateSelection();
    document.body.append(dialog);
  }
  const last = 'mc-teacher-last';
  const cookie = 'mc_resume';
  const record = () => {
    if (active && day && view !== 'landing') sessionStorage.setItem(last, JSON.stringify({grade,subject:'math',day,view}));
  };
  record();
  addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
  if (!active) {
    const route = (el, attr) => {
      const match = el.getAttribute(attr)?.match(/(?:^|\/)lessons\/day-(\d{3})\.html(?:#.*)?$|^day-(\d{3})\.html(?:#.*)?$/);
      if (match && !match[1]) match[1] = match[2];
      if (!match || !assessments.has(match[1])) return;
      el.setAttribute(attr, practice(match[1]));
      if (el.tagName === 'OPTION') el.textContent = 'Day ' + match[1] + ' · Practice Test';
      const title = el.querySelector('h4');
      if (title) {
        title.textContent = 'Practice Test';
        el.querySelector('.card-day span').textContent = 'Practice';
        el.dataset.search = match[1] + ' practice test';
      }
      if (el.hasAttribute('aria-label')) el.setAttribute('aria-label', 'Practice Test, Day ' + match[1]);
    };
    document.querySelectorAll('a[href], option[value]').forEach(el => route(el, el.tagName === 'OPTION' ? 'value' : 'href'));
    const resume = document.querySelector('[data-resume]');
    if (resume) new MutationObserver(() => route(resume,'href')).observe(resume,{attributes:true,attributeFilter:['href']});
  }
  document.querySelectorAll('[data-teacher-toggle]').forEach(button => {
    button.textContent = active ? 'Logout' : 'Teacher login';
    button.addEventListener('click', () => {
      if (active) {
        record();
        const saved = sessionStorage.getItem(last);
        if (saved) document.cookie = cookie + '=' + encodeURIComponent(saved) + '; Path=' + base.pathname + '; Max-Age=31536000; SameSite=Lax' + (location.protocol === 'https:' ? '; Secure' : '');
        sessionStorage.removeItem('mc-teacher');
        location.reload();
        return;
      }
      const dialog = document.querySelector('#teacher-login');
      dialog.showModal();
      dialog.querySelector('input').focus();
    });
  });
  const dialog = document.querySelector('#teacher-login');
  dialog?.querySelector('form').addEventListener('submit', e => {
    e.preventDefault();
    const input = dialog.querySelector('input');
    if (input.value !== '235711') {
      dialog.querySelector('[role=status]').textContent = 'That PIN did not match.';
      input.select();
      return;
    }
    sessionStorage.setItem('mc-teacher','1');
    try {
      const entry = document.cookie.split('; ').find(x => x.startsWith(cookie+'='));
      const saved = JSON.parse(decodeURIComponent(entry?.slice(cookie.length+1) || 'null'));
      if (saved?.subject === 'math' && /^[3-8]$/.test(saved.grade) && /^(000|0[0-9]{2}|1[0-3][0-9]|140)$/.test(saved.day)) {
        const path = saved.day === '000' ? 'grades/grade-' + saved.grade + '/index.html#day-000' :
          ['6','7','8'].includes(saved.grade) ? courseRoot(saved.grade) + (saved.view === 'practice' ? 'practice/' : 'lessons/') + 'day-' + saved.day + '.html' : null;
        if (path) { location.assign(new URL(path,base)); return; }
      }
    } catch {}
    location.reload();
  });
  dialog?.querySelector('[data-cancel]').addEventListener('click', () => dialog.close());
})();
