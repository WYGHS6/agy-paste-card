;((host)=>{
  'use strict';
  const {id,version,cleanup,style}={
  "id": "agy-paste-card",
  "version": "2.2.1",
  "cleanup": "__ag_paste_card_cleanup",
  "style": "ag-paste-card-style"
};
  const registry=window.__agyPublicPluginsV1 ||= Object.create(null);
  const owner=host && typeof host.onCleanup==='function'?'theme':'native';
  const prev=registry[id];
  if(owner==='native'&&prev?.alive?.()&&prev.owner==='theme')return;
  if (prev?.dispose) prev.dispose();
  if(id==='agy-selection-translate'&&typeof window.__ag_translate_cleanup==='function'){
    window.__ag_translate_cleanup();
    delete window.__ag_translate_cleanup;
  }
  const subscriptions=new Set();
  const scoped=Object.create(host||null);
  Object.defineProperty(scoped,'onCleanup',{value:fn=>{if(typeof fn==='function')subscriptions.add(fn)}});
  let fn,dead=false;
  const entry={owner,version,alive:()=>!dead&&registry[id]===entry&&window[cleanup]===dispose,dispose};
  function dispose(){
    if(dead)return;
    dead=true;
    if(registry[id]!==entry)return;
    try{
      for(const cb of subscriptions)try{cb()}catch{}
      if(fn&&!subscriptions.has(fn))fn();
    }finally{
      subscriptions.clear();
      if(window[cleanup]===dispose)delete window[cleanup];
      if(owner==='native')document.getElementById(style)?.remove();
      if(registry[id]===entry)delete registry[id];
    }
  }
  registry[id]=entry;
  try{
    ((ctx)=>{
/**
 * AGY 长文本折叠 2.2.1
 * 仅用当前窗口内存。非空选区走原生粘贴。手动折叠优先处理已确认的连续尾部粘贴。
 */
;(function () {
  'use strict';
  if (typeof window.__ag_paste_card_cleanup === 'function') window.__ag_paste_card_cleanup();
  const bridge = window.__agyComposerV1 ||= { owner: null };
  const previousPending = bridge.hasPendingPaste;
  const PASTE_CHAR_THRESHOLD = 500;
  const PASTE_LINE_THRESHOLD = 10;
  const PASTE_MODAL_ID = 'ag-paste-preview-modal';
  const FOLD_BTN_ATTR = 'data-ag-paste-fold-btn';
  const SEND = 'button[data-testid="send-button"],button[data-testid="input-send-button"],button.agy-send-button,button[aria-label*="发送"],button[aria-label*="Send"]';
  const BUBBLE = '[data-testid="user-message-bubble"]';
  const drafts = new Map();
  const folds = new Map();
  const records = new Map();
  const timers = new Set();
  let disposed = false, composing = false, writing = false;
  let active = null, action = null, ownClick = null, pendingPaste = null, tail = null;
  let editSeq = 0, pasteSeq = 0, pasteModalEscHandler = null;
  let syncTimer = 0, inputTimer = 0, noticeTimer = 0, noticeEl = null;

  function later(fn, ms) {
    const id = setTimeout(() => {
      timers.delete(id);
      if (!disposed) fn();
    }, ms);
    timers.add(id);
    return id;
  }
  function cancel(id) {
    if (id) clearTimeout(id);
    timers.delete(id);
  }
  function notify(text) {
    if (!document.body || disposed) return;
    noticeEl?.remove();
    cancel(noticeTimer);
    noticeEl = document.createElement('div');
    noticeEl.className = 'ag-paste-notice';
    noticeEl.setAttribute('role', 'status');
    noticeEl.textContent = text;
    document.body.appendChild(noticeEl);
    noticeTimer = later(() => noticeEl?.remove(), 4200);
  }

  function findFooterRow(box) {
    if (!box || !box.querySelector) return null;
    const directFooter = box.querySelector('.agy-composer-footer');
    if (directFooter && directFooter.children.length >= 2) {
      return directFooter;
    }
    const rows = box.querySelectorAll('div.flex.w-full.items-center.justify-between');
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r.getAttribute('data-testid') === 'input-box-bottom-toolbar') continue;
      if (r.querySelector('[data-testid="model-selector-trigger"], [data-testid="send-button"]')) {
        return r;
      }
    }
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r.getAttribute('data-testid') !== 'input-box-bottom-toolbar') return r;
    }
    return directFooter || null;
  }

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

  function isSubpaneBox(el) {
    return !!(el && el.closest && el.closest(
      '[data-testid="side-question-tab-content"],[data-testid="side-question-tab-composer"],[data-side-panel-composer],[data-media-drop-scope="subpane"],[data-testid="aux-pane-floating-composer"],[data-testid="aux-pane-floating-composer-host"]'
    ));
  }
  function getComposerBox() {
    const boxes = document.querySelectorAll('[id="antigravity.agentSidePanelInputBox"]');
    let firstMain = null;
    for (const b of boxes) {
      if (isSubpaneBox(b)) continue;
      if (!firstMain) firstMain = b;
      const r = b.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return b;
    }
    return firstMain || boxes[0] || null;
  }

  function getComposerCard(box) {
    const b = box || getComposerBox();
    if (!b) return null;
    return b.querySelector('.surface-composer-card') || b;
  }

  function getComposerEditor(box) {
    const b = box || getComposerBox();
    if (!b) return null;
    return b.querySelector('[data-lexical-editor="true"], [contenteditable="true"], textarea');
  }


  function route(box) {
    const sp = new URLSearchParams(location.search || '');
    const focusId = sp.get('focused') || sp.get('cascadeId') || '';
    const domCid = box?.getAttribute('data-conversation-id') || box?.closest?.('[data-cascade-id]')?.getAttribute('data-cascade-id') || '';
    return JSON.stringify([location.pathname, focusId, domCid]);
  }
  function current(s) {
    return !disposed && !!s && active === s && s.key === route(s.box) &&
      s.box.isConnected && s.ed.isConnected && getComposerBox() === s.box && getComposerEditor(s.box) === s.ed;
  }
  function syncSession() {
    if (disposed) return null;
    if (current(active)) return active;
    const box = getComposerBox(), ed = box && getComposerEditor(box);
    if (active) {
      active.box.removeAttribute('data-ag-has-paste-chips');
      active.box.querySelector('.ag-paste-chips-bar')?.remove();
      active.box.querySelector('.ag-paste-fold-btn')?.remove();
      if (action?.s === active && !action.submitted) {
        active.draft.resume = {before:action.before, text:action.text, chips:action.chips};
      }
      if (active.draft.rescue?.submitted) active.draft.rescue = null;
      if (!active.draft.chips.length && !active.draft.rescue && !active.draft.resume) drafts.delete(active.key);
      closePastePreview();
      for (const bubble of folds.keys()) unrender(bubble);
      composing = false;
      ++editSeq;
      tail = pendingPaste = null;
      if (action) release(action);
      active = null;
    }
    if (!ed) return null;
    const key = route(box);
    if (!drafts.has(key)) drafts.set(key, {chips: [], rescue: null});
    active = {box, ed, key, draft: drafts.get(key)};
    const saved = active.draft.resume;
    if (saved) {
      delete active.draft.resume;
      if (textOf(ed) !== saved.text) active.draft.rescue = {text:saved.text, blocked:true};
    }
    renderPasteChips();
    return active;
  }
  function hasPendingPaste() {
    const s = syncSession();
    return !!(s && (s.draft.chips.length || s.draft.rescue?.blocked));
  }
  function textOf(ed) {
    const raw = ed.tagName === 'TEXTAREA' ? ed.value : ed.innerText ?? ed.textContent;
    // 单独的空段落是编辑器的占位符，保留真实内容中的空行、缩进、ZWJ 和 ZWNJ。
    if (ed.tagName !== 'TEXTAREA' && raw === '\n' && !ed.textContent) return '';
    return String(raw || '').replace(/\r\n/g, '\n');
  }
  function selected(ed) {
    if (ed.tagName === 'TEXTAREA') return ed.selectionStart !== ed.selectionEnd;
    const sel = window.getSelection();
    return !!(sel && !sel.isCollapsed && (ed.contains(sel.anchorNode) || ed.contains(sel.focusNode)));
  }
  function rich(ed) {
    return !!ed.querySelector('[contenteditable="false"], [data-uri], [data-beautiful-mention], img');
  }
  function enough(text) {
    return text.length >= PASTE_CHAR_THRESHOLD || text.split('\n', PASTE_LINE_THRESHOLD).length >= PASTE_LINE_THRESHOLD;
  }
  function joinDraft(before, added) {
    return before ? before + '\n\n' + added : added;
  }

  // 选区严格限定在目标编辑器。用一次编辑替换，绝不先删再补写附言。
  function replace(s, value, append) {
    const ed = s.ed;
    const initial = textOf(ed);
    ed.focus();
    if (!current(s) || textOf(ed) !== initial ||
        (document.activeElement && !ed.contains(document.activeElement))) return;
    if (ed.tagName === 'TEXTAREA') {
      ed.setSelectionRange(append ? ed.value.length : 0, ed.value.length);
    } else {
      const sel = window.getSelection();
      if (!sel) return;
      const range = document.createRange();
      range.selectNodeContents(ed);
      if (append) range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    if (value && ed.hasAttribute('data-lexical-editor') &&
        typeof DataTransfer !== 'undefined' && typeof ClipboardEvent !== 'undefined') {
      const old = textOf(ed);
      const dt = new DataTransfer();
      dt.setData('text/plain', value);
      const event = new ClipboardEvent('paste', {bubbles: true, cancelable: true, clipboardData: dt});
      ed.dispatchEvent(event);
      if (event.defaultPrevented || old !== textOf(ed) || !current(s)) return;
    }
    document.execCommand(value ? 'insertText' : 'delete', false, value || null);
  }

  function write(s, before, expected, append) {
    if (writing || !current(s) || textOf(s.ed) !== before || rich(s.ed)) return false;
    writing = true;
    ++editSeq;
    tail = pendingPaste = null;
    try {
      try { replace(s, append ? expected.slice(before.length) : expected, append); } catch {}
      if (current(s) && matchesExpected(textOf(s.ed), expected)) return true;
      if (current(s) && textOf(s.ed) !== before) {
        try { replace(s, before, false); } catch {}
      }
      if (!current(s) || textOf(s.ed) !== before) {
        // 当前框可能只写了一部分。冻结自动拼接，提供只读快照供人工恢复。
        s.draft.rescue = {text: before, blocked: true};
      }
      notify('写入未完成，已停止操作。请核对草稿和引用');
      return false;
    } finally {
      writing = false;
      if (current(s)) renderPasteChips();
    }
  }

  function addChip(s, text) {
    s.draft.chips.push({id: ++pasteSeq, ...computeChipMeta(text)});
    renderPasteChips();
  }
  function normForMatch(str) {
    return String(str || '')
      .replace(/\r\n?/g, '\n')
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\u00A0/g, ' ')
      .trim();
  }
  function matchesExpected(actual, expected) {
    if (actual === expected) return true;
    const ne = normForMatch(expected);
    return ne.length > 0 && normForMatch(actual) === ne;
  }
  function foldEditorTextToChip(s) {
    if (!current(s) || composing || bridge.owner || rich(s.ed) || s.draft.rescue?.blocked) return;
    const sel = typeof window.getSelection === 'function' ? window.getSelection() : null;
    if (sel && sel.rangeCount > 0 && !sel.isCollapsed) {
      const range = sel.getRangeAt(0);
      if (s.ed.contains(range.commonAncestorContainer)) {
        const picked = String(sel.toString() || '');
        if (picked.trim()) {
          writing = true;
          let removed = false;
          try {
            s.ed.focus();
            removed = typeof document.execCommand === 'function' && document.execCommand('delete', false);
          } catch {} finally { writing = false; }
          if (removed) {
            tail = null;
            addChip(s, picked);
            syncFoldButton();
            return;
          }
        }
      }
    }
    const text = textOf(s.ed);
    if (!text.trim() || !enough(text)) return;
    const before = tail?.s === s && tail.exact === text ? tail.before : '';
    const clip = text.slice(before.length);
    if (!clip.trim()) return;
    if (before && s.ed.hasAttribute('data-lexical-editor')) {
      // Lexical paste commits asynchronously: verify on next frame before deciding
      writing = true;
      ++editSeq;
      tail = pendingPaste = null;
      try { replace(s, before, false); } catch {} finally { writing = false; }
      const snapSeq = editSeq;
      const checkFold = (attempt = 0) => {
        if (!current(s) || editSeq !== snapSeq) return;
        const curText = textOf(s.ed);
        if (matchesExpected(curText, before)) {
          addChip(s, clip);
          syncFoldButton();
          return;
        }
        if (attempt < 6) {
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => checkFold(attempt + 1));
          else later(() => checkFold(attempt + 1), 16);
          return;
        }
        if (!matchesExpected(curText, text)) {
          s.draft.rescue = { text, blocked: true };
          renderPasteChips();
        }
        notify('写入未完成，已停止操作。请核对草稿和引用');
      };
      checkFold(0);
      return;
    }
    if (write(s, text, before, false)) addChip(s, clip);
    syncFoldButton();
  }
  function unwrap(s, chip, value) {
    if (!current(s) || bridge.owner || composing || s.draft.rescue?.blocked) return;
    const idx = s.draft.chips.indexOf(chip);
    if (idx < 0 || !value) return;
    flushChipsAndSubmit(s, {chip, value});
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
    const session = active;
    if (!document.body || !chip || !current(session) || bridge.owner) return;
    const valid = () => current(session) && session.draft.chips.includes(chip) && !bridge.owner;
    const backdrop = document.createElement('div');
    backdrop.id = PASTE_MODAL_ID;
    backdrop.setAttribute('data-ag-token-ui', '1');

    const dialog = document.createElement('div');
    dialog.className = 'ag-paste-modal-card';
    dialog.setAttribute('role','dialog');
    dialog.setAttribute('aria-modal','true');
    dialog.setAttribute('aria-label','引用文本');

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
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(chip.text);
          copyBtn.textContent = '已复制';
          later(() => { copyBtn.textContent = '复制全文'; }, 1500);
        } catch { copyBtn.textContent = '复制失败'; }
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
        if (!valid()) return;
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
        if (valid() && latest && backdrop.isConnected) unwrap(session, chip, latest);
      });

      const doneBtn = document.createElement('button');
      doneBtn.type = 'button';
      doneBtn.className = 'ag-paste-modal-btn ag-paste-modal-btn-primary ag-paste-modal-close';
      doneBtn.textContent = '完成';
      doneBtn.addEventListener('click', closePastePreview);

      editorArea.addEventListener('input', () => {
        if (!valid()) return;
        const val = editorArea.value.replace(/\r\n/g, '\n');
        const isEmpty = val.length === 0;
        unwrapBtn.disabled = isEmpty;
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
      later(() => {
        if (!backdrop.isConnected || !valid()) return;
        try {
          bodyEl.focus();
          const len = bodyEl.value.length;
          bodyEl.setSelectionRange(len, len);
        } catch (e) {}
      }, 0);
    }
  }

  function renderPasteChips() {
    const session = active;
    if (!current(session)) return;
    const box = session.box;
    const {chips: pastedChips, rescue} = session.draft;
    const card = getComposerCard(box);
    if (!card) return;
    let bar = card.querySelector('.ag-paste-chips-bar');
    if (pastedChips.length === 0 && (!rescue || rescue.submitted)) {
      if (bar) bar.remove();
      if (box) box.removeAttribute('data-ag-has-paste-chips');
      return;
    }
    if (pastedChips.length) box.setAttribute('data-ag-has-paste-chips', '1');
    else box.removeAttribute('data-ag-has-paste-chips');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'ag-paste-chips-bar';
      bar.setAttribute('data-ag-token-ui', '1');
      card.insertBefore(bar, card.firstChild);
    }
    bar.textContent = '';
    if (rescue) {
      const view = document.createElement('button');
      view.type = 'button';
      view.className = 'ag-paste-modal-btn';
      view.textContent = rescue.blocked ? '请核对原稿' : '查看待确认原稿';
      view.addEventListener('click', () => {
        if (current(session) && session.draft.rescue === rescue) openPastePreview(computeChipMeta(rescue.text), true);
      });
      const dismiss = document.createElement('button');
      dismiss.type = 'button';
      dismiss.className = 'ag-paste-modal-btn';
      dismiss.textContent = '已核对';
      dismiss.addEventListener('click', () => {
        if (!current(session) || bridge.owner || session.draft.rescue !== rescue) return;
        session.draft.rescue = null;
        renderPasteChips();
      });
      bar.appendChild(view);
      bar.appendChild(dismiss);
    }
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
      mainBtn.addEventListener('click', () => { if (current(session) && pastedChips.includes(chip)) openPastePreview(chip); });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'ag-paste-chip-del';
      delBtn.setAttribute('aria-label', '移除引用文本');
      delBtn.textContent = '×';
      delBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!current(session) || bridge.owner) return;
        const idx = pastedChips.findIndex((c) => c.id === chip.id);
        if (idx >= 0) pastedChips.splice(idx, 1);
        renderPasteChips();
      });

      item.appendChild(mainBtn);
      item.appendChild(delBtn);
      bar.appendChild(item);
    }
  }

  // 只折叠本窗口内、新出现且全文一致的用户消息。无稳定消息 ID 时仅关联同一 DOM 节点。
  function messageId(b) {
    return b.closest('[data-message-id]')?.getAttribute('data-message-id') || b.getAttribute('data-step-index') || '';
  }
  function bubbleText(el) {
    const raw = textOf(el);
    if (!el.querySelector('a')) return raw;
    return raw.replace(/[（(]\s*(?:opens in external browser|在外部浏览器中打开)\s*[）)]/gi, '');
  }
  function unrender(bubble) {
    const view = folds.get(bubble);
    if (!view) return;
    view.content.removeAttribute('data-ag-paste-src-hidden');
    view.el.remove();
    folds.delete(bubble);
  }
  function renderSent(bubble, content, record) {
    const el = document.createElement('div');
    el.className = 'ag-sent-paste-view';
    el.setAttribute('data-ag-token-ui', '1');
    for (const chip of record.chips) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-sent-paste-card';
      btn.textContent = '引用 ' + chip.lines + ' 行 / ' + chip.chars + ' 字 · ' + chip.preview;
      btn.addEventListener('click', () => {
        if (current(active) && active.key === record.key) openPastePreview(chip, true);
      });
      el.appendChild(btn);
    }
    if (record.before) {
      const note = document.createElement('div');
      note.className = 'ag-sent-paste-typed';
      note.textContent = record.before;
      el.appendChild(note);
    }
    content.parentElement.insertBefore(el, content);
    content.setAttribute('data-ag-paste-src-hidden','1');
    folds.set(bubble, {content, el, record});
  }
  function syncHistory() {
    const s = syncSession();
    if (!s) return;
    for (const [b, view] of folds) {
      if (!b.isConnected || !view.el.isConnected || !b.contains(view.content) ||
          view.record.key !== s.key || view.record.id !== messageId(b) ||
          view.content.textContent !== view.sourceText) unrender(b);
    }
    const rescue = s.draft.rescue;
    if (rescue?.submitted && rescue.at && Date.now() - rescue.at > 8000) {
      s.draft.rescue = null;
      renderPasteChips();
    }
    const activeRescue = s.draft.rescue;
    if (!activeRescue?.submitted && !records.size) return;
    for (const b of document.querySelectorAll(BUBBLE)) {
      if (folds.has(b)) continue;
      const content = b.querySelector('[data-testid="user-message-content"]');
      if (!content) continue;
      const id = messageId(b);
      const token = id ? JSON.stringify([s.key, id]) : b;
      let rec = records.get(token);
      if (activeRescue?.submitted && s.draft.rescue === activeRescue && !activeRescue.seen.has(token) &&
          matchesExpected(bubbleText(content), activeRescue.text)) {
        rec = {key: s.key, id, text: activeRescue.text, chips: activeRescue.chips, before: activeRescue.before};
        records.set(token, rec);
        if (records.size > 40) records.delete(records.keys().next().value);
        s.draft.rescue = null;
        renderPasteChips();
      }
      if (!rec || rec.key !== s.key || !matchesExpected(bubbleText(content), rec.text)) continue;
      renderSent(b, content, rec);
      folds.get(b).sourceText = content.textContent;
    }
  }

  function release(op) {
    if (!op || action !== op) return;
    cancel(op.timer); cancel(op.deadline);
    if (op.frame != null) cancelAnimationFrame(op.frame);
    action = null;
    ownClick = null;
    if (bridge.owner === 'paste') bridge.owner = null;
  }
  function sendable(s) {
    return current(s) && !composing && !rich(s.ed) &&
      !s.box.querySelector('[data-testid="stop-button"], [data-testid="stop-generating"], [data-testid="input-cancel-button"], [data-testid="cancel-button"]');
  }
  function flushChipsAndSubmit(s, unwrapOnly = null) {
    const canProceed = unwrapOnly ? (current(s) && !composing) : sendable(s);
    if (!canProceed || bridge.owner || !s.draft.chips.length || s.draft.rescue?.blocked) {
      notify('请先核对草稿、引用和当前生成状态');
      return;
    }
    const before = textOf(s.ed);
    const originalChips = s.draft.chips.slice();
    const chips = unwrapOnly ? [computeChipMeta(unwrapOnly.value)] : originalChips;
    const text = joinDraft(before, chips.map(c => c.text).join('\n\n---\n\n'));
    const MAX_POLL_FRAMES = 36, MAX_POLL_MS = 1200;
    const now = () => typeof performance === 'object' ? performance.now() : Date.now();
    const op = action = {s, text, before, chips, start:now(), frames:0, cancelled:false};
    bridge.owner = 'paste';
    tail = pendingPaste = null;
    // The operation owns the only copy that may be appended, even while Lexical commits.
    s.draft.chips = unwrapOnly ? originalChips.filter(c => c !== unwrapOnly.chip) : [];
    closePastePreview();
    renderPasteChips();
    function valid() {
      return action === op && bridge.owner === 'paste' && current(s);
    }
    function leave(message,restore) {
      if (action !== op) return;
      try {
        if (!current(s)) {
          if (!op.submitted) s.draft.resume = {before, text, chips};
          return;
        }
        const value = textOf(s.ed);
        if (matchesExpected(value, text)) {
          // Expanded editor content is authoritative. A retry uses the native send button.
          s.draft.rescue = null;
        } else if (value === before && restore && !op.edited) {
          s.draft.chips = originalChips;
        } else {
          // Never overwrite a newer draft. The recovery view cannot append text.
          s.draft.rescue = {text, blocked:true};
        }
        renderPasteChips();
        if (message) notify(message);
      } finally { release(op); scheduleSync(); }
    }
    function expire() {
      if (action !== op) return;
      if (!valid()) return leave();
      const value = textOf(s.ed);
      if (matchesExpected(value, text) && unwrapOnly) return leave();
      if (matchesExpected(value, text)) {
        const seen = new Set(Array.from(document.querySelectorAll(BUBBLE), b => {
          const id = messageId(b);
          return id ? JSON.stringify([s.key, id]) : b;
        }));
        s.draft.rescue = { before, chips, text, submitted: true, seen, at: Date.now() };
        op.submitted = true;
        try {
          s.ed.focus();
          s.ed.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
        } catch {}
        later(() => {
          if (current(s) && matchesExpected(textOf(s.ed), text)) {
            s.draft.rescue = null;
            renderPasteChips();
            notify('正文已展开保留，请核对后手动发送');
          }
        }, 160);
        release(op);
        scheduleSync();
        return;
      }
      if (!op.cancelled && !op.edited && value !== before && value.startsWith(before) &&
          text.startsWith(value) && !selected(s.ed) && !rich(s.ed) &&
          (!document.activeElement || s.ed.contains(document.activeElement))) {
        writing = true;
        try { replace(s, before, false); } catch {} finally { writing = false; }
      }
      leave('未确认完整写入，已停止发送，请核对原稿', true);
    }
    function scheduleFrame() {
      if (typeof requestAnimationFrame === 'function') op.frame = requestAnimationFrame(pollWriteback);
      else op.timer = later(pollWriteback,16);
    }
    function pollWriteback() {
      op.frame = null;
      if (action !== op) return;
      try {
        if (!valid()) return leave();
        if (now()-op.start >= MAX_POLL_MS) return expire();
        ++op.frames;
        const raw = textOf(s.ed);
        const ready = matchesExpected(raw, text) && text.length > 0;
        if (!sendable(s) || (document.activeElement && document.activeElement!==document.body &&
            !s.ed.contains(document.activeElement) && !s.box.contains(document.activeElement))) op.cancelled=true;
        if (ready && unwrapOnly) return leave();
        if (ready && op.cancelled) return leave('已取消自动发送，正文保留在输入框中');
        const matches=Array.from(s.box.querySelectorAll(SEND)).filter(b=>b.isConnected && !b.disabled &&
          b.getAttribute('aria-disabled')!=='true' && b.getAttribute('aria-hidden')!=='true' && !b.hidden);
        if (ready && matches.length===1 && !op.cancelled) {
          const btn=matches[0];
          const seen=new Set(Array.from(document.querySelectorAll(BUBBLE),b=>{
            const id=messageId(b);
            return id ? JSON.stringify([s.key,id]) : b;
          }));
          if (!valid() || now()-op.start >= MAX_POLL_MS || !sendable(s) ||
              !btn.isConnected || !s.box.contains(btn) || btn.disabled ||
              btn.getAttribute('aria-disabled')==='true' || !matchesExpected(textOf(s.ed), text)) return expire();
          s.draft.rescue={before,chips,text,submitted:true,seen,at:Date.now()};
          op.submitted=true;
          ownClick=btn;
          try { btn.click(); } finally { release(op); scheduleSync(); }
          return;
        }
        if (op.frames >= MAX_POLL_FRAMES) return expire();
        scheduleFrame();
      } catch { leave('未确认提交，请核对原稿'); }
    }
    // One dispatch only. Read the editor and the current button together after DOM commits.
    writing = true;
    ++editSeq;
    try { replace(s,text.slice(before.length),true); }
    catch { op.cancelled=true; }
    finally { writing=false; }
    if (action!==op) return;
    if (typeof requestAnimationFrame === 'function') op.deadline=later(expire,MAX_POLL_MS);
    scheduleFrame();
  }
  function interruptWrite(e) {
    if (!action || writing || action.submitted) return;
    if (e.type==='keydown' && e.key==='Escape') {
      action.cancelled=true;
      return;
    }
    if (action.s.ed.contains(e.target)) {
      action.cancelled=true;
      action.edited=true;
    }
  }
  function requestSend(e, s) {
    if (bridge.owner === 'compact' || writing) return;
    if (!s.draft.chips.length && !action && !s.draft.rescue?.blocked) return;
    e.preventDefault();
    e.stopPropagation();
    if (!action) flushChipsAndSubmit(s);
  }
  let lastCompositionEndAt = 0;
  function onKey(e) {
    if (e.key==='Escape' && action) interruptWrite(e);
    if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey ||
        e.isComposing || e.keyCode === 229 || composing || writing ||
        Date.now() - lastCompositionEndAt < 120) return;
    if (document.querySelector('[data-mention-menu], #typeahead-menu, [role="listbox"]')) return;
    const s = syncSession();
    if (s && s.ed.contains(e.target)) requestSend(e, s);
  }
  function onClick(e) {
    const btn = e.target.closest?.(SEND);
    if (!btn || btn === ownClick || writing) return;
    const s = syncSession();
    if (s && s.box.contains(btn)) requestSend(e, s);
  }
  function onMouse(e) {
    if (e.button !== 0) return;
    const s = syncSession();
    const btn = s?.box.querySelector(SEND);
    if (btn?.disabled && btn.contains(e.target)) requestSend(e, s);
  }

  function syncFoldButton() {
    const s = syncSession();
    if (!s || composing || writing || action) return;
    const footer = findFooterRow(s.box);
    const right = footer?.children[1];
    if (!right) return;
    let btn = right.querySelector('.ag-paste-fold-btn');
    const text = textOf(s.ed);
    if (rich(s.ed) || !text.trim() || !enough(text)) {
      btn?.remove();
      return;
    }
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ag-paste-fold-btn';
      btn.setAttribute(FOLD_BTN_ATTR, '1');
      btn.setAttribute('data-ag-token-ui','1');
      btn.textContent = '收为引用';
      btn.addEventListener('mousedown', (e) => {
        e.preventDefault();
      });
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        foldEditorTextToChip(s);
      });
      right.insertBefore(btn, right.firstChild);
    }
    btn.title = tail?.s === s && tail.exact === text ? '折叠末尾连续粘贴的内容' : '将整个输入框收为引用';
  }
  function onPaste(e) {
    if (action && !writing) interruptWrite(e);
    if (writing || e.defaultPrevented || !e.clipboardData || e.clipboardData.files?.length) return;
    const s = syncSession();
    if (!s || !s.ed.contains(e.target)) return;
    pendingPaste = null;
    if (composing || bridge.owner || rich(s.ed) || selected(s.ed) || s.draft.rescue?.blocked) {
      tail = null;
      return;
    }
    const text = e.clipboardData.getData('text/plain').replace(/\r\n/g, '\n');
    if (!text.trim()) return;
    if (enough(text)) {
      e.preventDefault();
      e.stopPropagation();
      addChip(s, text);
      return;
    }
    const old = textOf(s.ed);
    const before = tail?.s === s && tail.exact === old ? tail.before : old;
    pendingPaste = {s, before, exact: old + text};
  }
  function onInput(e) {
    if (writing) return;
    if (action && !action.submitted && action.s.ed.contains(e.target) &&
        (e.isComposing || !matchesExpected(textOf(action.s.ed), action.text))) interruptWrite(e);
    const s = syncSession();
    if (!s || !s.ed.contains(e.target)) return;
    ++editSeq;
    // 只跟踪原生编辑器已确认的连续追加，不以子串推断来源。撤销和任意编辑均使记录失效。
    tail = e.inputType === 'insertFromPaste' && pendingPaste?.s === s &&
      pendingPaste.exact === textOf(s.ed) ? pendingPaste : null;
    pendingPaste = null;
    if (e.isComposing || composing) return;
    cancel(inputTimer);
    inputTimer = later(syncFoldButton, 60);
  }
  function onComposition(e) {
    interruptWrite(e);
    const s = syncSession();
    if (!s || !s.ed.contains(e.target)) return;
    composing = e.type === 'compositionstart';
    if (e.type === 'compositionend') lastCompositionEndAt = Date.now();
    onInput(e);
  }
  function scheduleSync() {
    if (disposed || syncTimer) return;
    syncTimer = later(() => {
      syncTimer = 0;
      const s = syncSession();
      if (s && (s.draft.chips.length || s.draft.rescue) && !s.box.querySelector('.ag-paste-chips-bar')) renderPasteChips();
      syncFoldButton();
      syncHistory();
    }, 80);
  }
  function routeChanged() {
    syncSession();
    scheduleSync();
  }
  const observer = new MutationObserver(changes => {
    if (changes.some(m => {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      return !t?.closest('[contenteditable="true"],[data-lexical-editor="true"],textarea,input,.ag-paste-chips-bar,.ag-sent-paste-view,#ag-paste-preview-modal');
    })) scheduleSync();
  });
  const hooks = {beforeinput:interruptWrite, keydown: onKey, click: onClick, mousedown: onMouse, paste: onPaste, input: onInput,
    compositionstart: onComposition, compositionend: onComposition};
  function cleanup() {
    if (disposed) return;
    disposed = true;
    release(action);
    observer.disconnect();
    for (const id of timers) clearTimeout(id);
    timers.clear();
    for (const [event, fn] of Object.entries(hooks)) document.removeEventListener(event, fn, true);
    window.navigation?.removeEventListener('currententrychange',routeChanged);
    window.removeEventListener('popstate', routeChanged);
    window.removeEventListener('hashchange', routeChanged);
    closePastePreview();
    noticeEl?.remove();
    active?.box.removeAttribute('data-ag-has-paste-chips');
    active?.box.querySelector('.ag-paste-chips-bar')?.remove();
    active?.box.querySelector('.ag-paste-fold-btn')?.remove();
    for (const b of folds.keys()) unrender(b);
    drafts.clear();
    records.clear();
    if (bridge.hasPendingPaste === hasPendingPaste) {
      if (previousPending === undefined) delete bridge.hasPendingPaste;
      else bridge.hasPendingPaste = previousPending;
    }
    if (window.__ag_paste_card_cleanup === cleanup) delete window.__ag_paste_card_cleanup;
  }
  window.__ag_paste_card_cleanup = cleanup;
  bridge.hasPendingPaste = hasPendingPaste;
  if (typeof ctx !== 'undefined' && ctx && typeof ctx.onCleanup === 'function') ctx.onCleanup(cleanup);
  for (const [event, fn] of Object.entries(hooks)) document.addEventListener(event, fn, true);
  window.navigation?.addEventListener('currententrychange',routeChanged);
  window.addEventListener('popstate', routeChanged);
  window.addEventListener('hashchange', routeChanged);
  observer.observe(document.body || document.documentElement, {subtree: true, childList: true});
  syncFoldButton();
})();

    })(scoped);
    fn=window[cleanup];
    if(typeof fn!=='function')throw Error('Plugin failed to mount: '+id);
    window[cleanup]=dispose;
    if(owner==='theme')host.onCleanup(dispose);
  }catch(e){dispose();throw e}
})(typeof ctx==='object'&&ctx?ctx:null);
