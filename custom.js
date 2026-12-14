/**
 * user/custom.js — Antigravity 长文本粘贴自动折叠为引用卡片扩展 (v2.1.0)
 * 功能：粘贴 >=500 字或 >=10 行的长文本时自动折叠为输入框顶部引用胶囊，
 *       发送后在历史气泡内保持折叠卡片 + 附言分离显示，未发送时点击弹窗支持直接就地编辑、还原与展开到输入框。
 */
(function () {
  if (typeof window.__ag_paste_card_cleanup === 'function') {
    try {
      window.__ag_paste_card_cleanup();
    } catch (e) {}
  }

  let disposed = false;
  let rafId = 0;

  // ---- 长文本粘贴自动折叠为引用卡片 ----------------------------------------
  const PASTE_CHAR_THRESHOLD = 500;
  const PASTE_LINE_THRESHOLD = 10;
  const PASTE_MODAL_ID = 'ag-paste-preview-modal';
  const SENT_RECORDS_KEY = 'ag_sent_paste_records_v1';
  const pastedChips = [];
  let pasteSeq = 0;
  let isInjectingPaste = false;
  let pasteModalEscHandler = null;

  function computeChipMeta(rawText) {
    const text = String(rawText || '').replace(/\r\n/g, '\n');
    const lines = text ? text.split('\n').length : 0;
    const chars = text.length;
    const firstLine =
      text
        .split('\n')
        .map((s) => s.trim())
        .find((s) => s.length > 0) || '';
    const preview = firstLine.length > 28 ? firstLine.slice(0, 28) + '…' : firstLine;
    return { text, lines, chars, preview };
  }

  function loadSentPasteRecords() {
    try {
      const raw = localStorage.getItem(SENT_RECORDS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveSentPasteRecord(record) {
    try {
      const list = loadSentPasteRecords();
      list.unshift(record);
      if (list.length > 200) list.length = 200;
      localStorage.setItem(SENT_RECORDS_KEY, JSON.stringify(list));
    } catch (e) {}
  }

  function normForMatch(s) {
    return String(s || '').replace(/[\s\u200B-\u200D\uFEFF]+/g, '').trim();
  }

  function matchSentPasteRecord(rawText, rawNorm, records) {
    if (!rawNorm || !Array.isArray(records) || records.length === 0) return null;
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (!r || !Array.isArray(r.chips) || r.chips.length === 0) continue;
      if (r.fullNorm && normForMatch(r.fullNorm) === rawNorm) {
        return {
          chips: r.chips,
          typedText: String(r.typedText || '').replace(/[\u200B-\u200D\uFEFF]+/g, '').trim()
        };
      }
      const combined = r.chips.map((c) => c.text).join('\n\n---\n\n');
      const typed = String(r.typedText || '').replace(/[\u200B-\u200D\uFEFF]+/g, '').trim();
      if (typed) {
        if (normForMatch(typed + combined) === rawNorm || normForMatch(combined + typed) === rawNorm) {
          return { chips: r.chips, typedText: typed };
        }
      } else if (normForMatch(combined) === rawNorm) {
        return { chips: r.chips, typedText: '' };
      }
    }
    for (let i = 0; i < records.length; i++) {
      const r = records[i];
      if (!r || !Array.isArray(r.chips) || r.chips.length === 0) continue;
      let allMatched = true;
      let totalChipNormLen = 0;
      for (let j = 0; j < r.chips.length; j++) {
        const cn = normForMatch(r.chips[j].text);
        if (!cn || rawNorm.indexOf(cn) < 0) {
          allMatched = false;
          break;
        }
        totalChipNormLen += cn.length;
      }
      if (!allMatched || totalChipNormLen === 0) continue;
      let typed = String(r.typedText || '').replace(/[\u200B-\u200D\uFEFF]+/g, '').trim();
      if (!typed && rawNorm.length > totalChipNormLen) {
        let rest = rawText;
        for (let j = 0; j < r.chips.length; j++) {
          const ct = String(r.chips[j].text || '').trim();
          if (ct) rest = rest.replace(ct, '');
        }
        rest = rest.replace(/(?:^|\n)\s*---\s*(?:\n|$)/g, '\n').replace(/[\u200B-\u200D\uFEFF]+/g, '').trim();
        typed = rest;
      }
      return { chips: r.chips, typedText: typed };
    }
    return null;
  }

  function getComposerBox() {
    return document.querySelector('[id="antigravity.agentSidePanelInputBox"]');
  }

  function getComposerCard(box) {
    const b = box || getComposerBox();
    if (!b) return null;
    return b.querySelector('.surface-composer-card') || b;
  }

  function getComposerEditor(box) {
    const b = box || getComposerBox();
    if (!b) return null;
    return b.querySelector('[data-lexical-editor="true"], [contenteditable="true"]');
  }

  function closePastePreview() {
    if (pasteModalEscHandler) {
      document.removeEventListener('keydown', pasteModalEscHandler, true);
      pasteModalEscHandler = null;
    }
    const modal = document.getElementById(PASTE_MODAL_ID);
    if (modal) modal.remove();
  }

  function openPastePreview(chip, readOnly) {
    closePastePreview();
    if (!document.body || !chip) return;
    const backdrop = document.createElement('div');
    backdrop.id = PASTE_MODAL_ID;
    backdrop.setAttribute('data-ag-token-ui', '1');

    const dialog = document.createElement('div');
    dialog.className = 'ag-paste-modal-card';

    const header = document.createElement('div');
    header.className = 'ag-paste-modal-header';

    const title = document.createElement('span');
    title.className = 'ag-paste-modal-title';
    const updateTitle = (meta, dirty, isEmpty) => {
      if (isEmpty) {
        title.textContent = '引用文本 · 内容为空（关闭将保留原文）';
      } else {
        title.textContent =
          '引用文本 · ' + meta.lines + ' 行 / ' + meta.chars + ' 字' + (dirty ? ' · 已修改' : '');
      }
    };
    updateTitle(chip, false, false);

    const actions = document.createElement('div');
    actions.className = 'ag-paste-modal-actions';

    let bodyEl;
    if (readOnly) {
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'ag-paste-modal-btn';
      copyBtn.textContent = '复制全文';
      copyBtn.addEventListener('click', () => {
        try {
          navigator.clipboard.writeText(chip.text);
          copyBtn.textContent = '已复制';
          setTimeout(() => { copyBtn.textContent = '复制全文'; }, 1500);
        } catch (e) {}
      });
      actions.appendChild(copyBtn);

      const closeBtn = document.createElement('button');
      closeBtn.type = 'button';
      closeBtn.className = 'ag-paste-modal-btn ag-paste-modal-close';
      closeBtn.textContent = '关闭';
      closeBtn.addEventListener('click', closePastePreview);
      actions.appendChild(closeBtn);

      const pre = document.createElement('pre');
      pre.className = 'ag-paste-modal-body';
      pre.textContent = chip.text;
      bodyEl = pre;
    } else {
      const originalText = String(chip.text || '').replace(/\r\n/g, '\n');

      const editorArea = document.createElement('textarea');
      editorArea.className = 'ag-paste-modal-editor';
      editorArea.value = originalText;
      editorArea.spellcheck = false;
      editorArea.setAttribute('aria-label', '编辑引用文本');

      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'ag-paste-modal-btn';
      resetBtn.textContent = '还原';
      resetBtn.disabled = true;
      resetBtn.addEventListener('click', () => {
        editorArea.value = originalText;
        const meta = computeChipMeta(originalText);
        chip.text = meta.text;
        chip.lines = meta.lines;
        chip.chars = meta.chars;
        chip.preview = meta.preview;
        renderPasteChips();
        updateTitle(meta, false, false);
        resetBtn.disabled = true;
        editorArea.focus();
      });

      const unwrapBtn = document.createElement('button');
      unwrapBtn.type = 'button';
      unwrapBtn.className = 'ag-paste-modal-btn';
      unwrapBtn.textContent = '展开到输入框';
      unwrapBtn.addEventListener('click', () => {
        const latest = editorArea.value.replace(/\r\n/g, '\n');
        const idx = pastedChips.findIndex((c) => c.id === chip.id);
        if (idx >= 0) pastedChips.splice(idx, 1);
        renderPasteChips();
        closePastePreview();
        if (latest.length > 0) {
          const editor = getComposerEditor();
          if (editor) {
            insertTextAtEnd(editor, latest);
          }
        }
      });

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'ag-paste-modal-btn ag-paste-modal-btn-primary ag-paste-modal-close';
      doneBtn.textContent = '完成';
      doneBtn.addEventListener('click', closePastePreview);

      editorArea.addEventListener('input', () => {
        const val = editorArea.value.replace(/\r\n/g, '\n');
        const isEmpty = val.length === 0;
        if (!isEmpty) {
          const meta = computeChipMeta(val);
          chip.text = meta.text;
          chip.lines = meta.lines;
          chip.chars = meta.chars;
          chip.preview = meta.preview;
          renderPasteChips();
          updateTitle(meta, meta.text !== originalText, false);
        } else {
          updateTitle({ lines: 0, chars: 0 }, true, true);
        }
        resetBtn.disabled = val === originalText;
      });

      editorArea.addEventListener('keydown', (ev) => {
        if ((ev.ctrlKey || ev.metaKey) && ev.key === 'Enter') {
          ev.preventDefault();
          ev.stopPropagation();
          closePastePreview();
        }
      });

      actions.appendChild(resetBtn);
      actions.appendChild(unwrapBtn);
      actions.appendChild(doneBtn);
      bodyEl = editorArea;
    }

    header.appendChild(title);
    header.appendChild(actions);

    dialog.appendChild(header);
    dialog.appendChild(bodyEl);
    backdrop.appendChild(dialog);
    backdrop.addEventListener('click', (ev) => {
      if (ev.target === backdrop) closePastePreview();
    });
    pasteModalEscHandler = (ev) => {
      if (ev.key === 'Escape' && document.getElementById(PASTE_MODAL_ID)) {
        ev.preventDefault();
        ev.stopPropagation();
        closePastePreview();
      }
    };
    document.addEventListener('keydown', pasteModalEscHandler, true);
    document.body.appendChild(backdrop);

    if (!readOnly && bodyEl && typeof bodyEl.focus === 'function') {
      requestAnimationFrame(() => {
        try {
          bodyEl.focus();
          const len = bodyEl.value.length;
          bodyEl.setSelectionRange(len, len);
        } catch (e) {}
      });
    }
  }

  function renderPasteChips() {
    const box = getComposerBox();
    const card = getComposerCard(box);
    if (!card) return;
    let bar = card.querySelector('.ag-paste-chips-bar');
    if (pastedChips.length === 0) {
      if (bar) bar.remove();
      if (box) box.removeAttribute('data-ag-has-paste-chips');
      return;
    }
    if (box) box.setAttribute('data-ag-has-paste-chips', '1');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'ag-paste-chips-bar';
      bar.setAttribute('data-ag-token-ui', '1');
      card.insertBefore(bar, card.firstChild);
    }
    bar.textContent = '';
    for (let i = 0; i < pastedChips.length; i++) {
      const chip = pastedChips[i];
      const item = document.createElement('div');
      item.className = 'ag-paste-chip';

      const mainBtn = document.createElement('button');
      mainBtn.type = 'button';
      mainBtn.className = 'ag-paste-chip-main';
      mainBtn.title = '点击查看或直接编辑内容，也可展开到输入框';

      const icon = document.createElement('span');
      icon.className = 'ag-paste-chip-badge';
      icon.textContent = '引用 ' + chip.lines + '行/' + chip.chars + '字';

      const preview = document.createElement('span');
      preview.className = 'ag-paste-chip-preview';
      preview.textContent = chip.preview;

      mainBtn.appendChild(icon);
      mainBtn.appendChild(preview);
      mainBtn.addEventListener('click', () => openPastePreview(chip));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ag-paste-chip-del';
      delBtn.setAttribute('aria-label', '移除引用文本');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const idx = pastedChips.findIndex((c) => c.id === chip.id);
        if (idx >= 0) pastedChips.splice(idx, 1);
        renderPasteChips();
      });

      item.appendChild(mainBtn);
      item.appendChild(delBtn);
      bar.appendChild(item);
    }
  }

  function insertTextAtEnd(editor, text) {
    if (!editor || !text) return;
    editor.focus();
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    const existing = String(editor.textContent || '').trim();
    const payload = existing.length > 0 ? '\n\n' + text : text;
    const prevInjecting = isInjectingPaste;
    isInjectingPaste = true;
    try {
      try {
        const dt = new DataTransfer();
        dt.setData('text/plain', payload);
        const pasteEv = new ClipboardEvent('paste', {
          bubbles: true,
          cancelable: true,
          clipboardData: dt
        });
        editor.dispatchEvent(pasteEv);
        if (pasteEv.defaultPrevented) return;
      } catch (e) {}
      try {
        document.execCommand('insertText', false, payload);
      } catch (e) {}
    } finally {
      isInjectingPaste = prevInjecting;
    }
  }

  function flushChipsAndSubmit() {
    if (pastedChips.length === 0 || isInjectingPaste) return false;
    const box = getComposerBox();
    const editor = getComposerEditor(box);
    if (!editor) return false;
    isInjectingPaste = true;
    const editorWrap = editor.closest('.relative.w-full') || editor;
    const lockedHeight = editorWrap ? editorWrap.getBoundingClientRect().height : 0;
    if (editorWrap && lockedHeight > 0) {
      editorWrap.style.height = Math.round(lockedHeight) + 'px';
      editorWrap.style.maxHeight = Math.round(lockedHeight) + 'px';
      editorWrap.style.overflow = 'hidden';
      editorWrap.setAttribute('data-ag-flushing', '1');
    }
    const typedText = String(editor.innerText || editor.textContent || '').replace(/[\u200B-\u200D\uFEFF]+/g, '').trim();
    const chipsSnapshot = pastedChips.map((c) => ({
      text: c.text,
      lines: c.lines,
      chars: c.chars,
      preview: c.preview
    }));
    const combined = chipsSnapshot.map((c) => c.text).join('\n\n---\n\n');
    const fullTextNorm = normForMatch(typedText ? typedText + combined : combined);
    saveSentPasteRecord({
      chips: chipsSnapshot,
      typedText,
      fullNorm: fullTextNorm
    });

    pastedChips.length = 0;
    renderPasteChips();
    closePastePreview();
    insertTextAtEnd(editor, combined);

    const releaseLock = () => {
      if (editorWrap) {
        editorWrap.style.height = '';
        editorWrap.style.maxHeight = '';
        editorWrap.style.overflow = '';
        editorWrap.removeAttribute('data-ag-flushing');
      }
      isInjectingPaste = false;
    };

    requestAnimationFrame(() => {
      setTimeout(() => {
        try {
          const b = getComposerBox();
          const sendBtn =
            b &&
            b.querySelector(
              '[data-testid="send-button"], button[aria-label*="发送"], button[aria-label*="Send"]'
            );
          if (sendBtn && !sendBtn.disabled) {
            sendBtn.click();
          }
        } finally {
          setTimeout(releaseLock, 80);
        }
      }, 16);
    });
    return true;
  }

  function onDocPaste(e) {
    if (disposed || isInjectingPaste) return;
    const editor = getComposerEditor();
    if (!editor) return;
    if (!(e.target instanceof Node) || !editor.contains(e.target)) return;
    if (!e.clipboardData) return;
    if (e.clipboardData.files && e.clipboardData.files.length > 0) return;
    const raw = e.clipboardData.getData('text/plain');
    if (!raw) return;
    const meta = computeChipMeta(raw);
    if (meta.chars < PASTE_CHAR_THRESHOLD && meta.lines < PASTE_LINE_THRESHOLD) return;

    e.preventDefault();
    e.stopPropagation();
    pastedChips.push({
      id: ++pasteSeq,
      text: meta.text,
      lines: meta.lines,
      chars: meta.chars,
      preview: meta.preview
    });
    renderPasteChips();
  }

  function onDocKeyDownCapture(e) {
    if (disposed || pastedChips.length === 0 || isInjectingPaste) return;
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    const editor = getComposerEditor();
    if (!editor || !(e.target instanceof Node) || !editor.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    flushChipsAndSubmit();
  }

  function onDocClickCapture(e) {
    if (disposed || pastedChips.length === 0 || isInjectingPaste) return;
    if (!(e.target instanceof Element)) return;
    const btn = e.target.closest(
      '[data-testid="send-button"], button[aria-label*="发送"], button[aria-label*="Send"]'
    );
    const box = getComposerBox();
    if (!btn || !box || !box.contains(btn)) return;
    e.preventDefault();
    e.stopPropagation();
    flushChipsAndSubmit();
  }

  function onDocMouseDownCapture(e) {
    if (disposed || pastedChips.length === 0 || isInjectingPaste || e.button !== 0) return;
    const box = getComposerBox();
    if (!box) return;
    const btn = box.querySelector(
      '[data-testid="send-button"], button[aria-label*="发送"], button[aria-label*="Send"]'
    );
    if (!btn || !btn.disabled) return;
    const r = btn.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) {
      e.preventDefault();
      e.stopPropagation();
      flushChipsAndSubmit();
    }
  }

  function syncSentPasteBubbles() {
    if (disposed) return;
    const bubbles = document.querySelectorAll('[data-testid="user-message-bubble"]');
    const records = loadSentPasteRecords();
    for (let i = 0; i < bubbles.length; i++) {
      const bubble = bubbles[i];
      if (bubble.hasAttribute('data-ag-paste-rendered')) continue;
      const content = bubble.querySelector('[data-testid="user-message-content"]');
      if (!content) continue;
      const rawText = String(content.innerText || content.textContent || '');
      const rawNorm = normForMatch(rawText);
      if (!rawNorm) continue;

      const matched = matchSentPasteRecord(rawText, rawNorm, records);
      if (!matched || !matched.chips || matched.chips.length === 0) continue;

      bubble.setAttribute('data-ag-paste-rendered', '1');
      content.setAttribute('data-ag-paste-src-hidden', '1');

      const view = document.createElement('div');
      view.className = 'ag-sent-paste-view';
      view.setAttribute('data-ag-token-ui', '1');

      for (let j = 0; j < matched.chips.length; j++) {
        const chip = matched.chips[j];
        const cardBtn = document.createElement('button');
        cardBtn.type = 'button';
        cardBtn.className = 'ag-sent-paste-card';
        cardBtn.title = '点击查看完整引用文本';

        const badge = document.createElement('span');
        badge.className = 'ag-paste-chip-badge';
        badge.textContent = '引用 ' + chip.lines + '行/' + chip.chars + '字';

        const prev = document.createElement('span');
        prev.className = 'ag-paste-chip-preview';
        prev.textContent = chip.preview;

        cardBtn.appendChild(badge);
        cardBtn.appendChild(prev);
        cardBtn.addEventListener('click', () => openPastePreview(chip, true));
        view.appendChild(cardBtn);
      }

      if (matched.typedText) {
        const typedEl = document.createElement('div');
        typedEl.className = 'ag-sent-paste-typed';
        typedEl.textContent = matched.typedText;
        view.appendChild(typedEl);
      }

      bubble.insertBefore(view, content);
    }
  }

  document.addEventListener('paste', onDocPaste, true);
  document.addEventListener('keydown', onDocKeyDownCapture, true);
  document.addEventListener('click', onDocClickCapture, true);
  document.addEventListener('mousedown', onDocMouseDownCapture, true);
  syncSentPasteBubbles();

  function scheduleSync() {
    if (disposed || rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      if (!disposed) syncSentPasteBubbles();
    });
  }

  const observer = typeof MutationObserver === 'function'
    ? new MutationObserver(scheduleSync)
    : null;
  if (observer && document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }

  function cleanupAll() {
    if (disposed) return;
    disposed = true;
    if (observer) observer.disconnect();
    if (rafId) cancelAnimationFrame(rafId);
    document.removeEventListener('paste', onDocPaste, true);
    document.removeEventListener('keydown', onDocKeyDownCapture, true);
    document.removeEventListener('click', onDocClickCapture, true);
    document.removeEventListener('mousedown', onDocMouseDownCapture, true);
    closePastePreview();
    pastedChips.length = 0;
    document.querySelectorAll('.ag-paste-chips-bar, .ag-sent-paste-view').forEach((el) => el.remove());
    document.querySelectorAll('[data-ag-has-paste-chips]').forEach((el) => el.removeAttribute('data-ag-has-paste-chips'));
    document.querySelectorAll('[data-ag-paste-rendered]').forEach((el) => el.removeAttribute('data-ag-paste-rendered'));
    document.querySelectorAll('[data-ag-paste-src-hidden]').forEach((el) => el.removeAttribute('data-ag-paste-src-hidden'));
  }

  window.__ag_paste_card_cleanup = cleanupAll;
  if (typeof ctx !== 'undefined' && ctx && typeof ctx.onCleanup === 'function') {
    ctx.onCleanup(cleanupAll);
  }
})();
