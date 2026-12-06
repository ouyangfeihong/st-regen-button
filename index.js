/**
 * 一键重新生成 / 酒馆扩展
 *
 * 一个可以拖动、位置会被记住的浮动按钮，点一下重新生成最后一条消息。
 * 不依赖任何 import，兼容新旧版本的 SillyTavern。
 */
(function () {
  'use strict';

  const ID = 'qr_regen_fab';
  const POS_KEY = 'qr_regen_fab_pos';

  /** 拿 ST 的上下文对象；拿不到就返回 null */
  function ctx() {
    try {
      return (window.SillyTavern && window.SillyTavern.getContext)
        ? window.SillyTavern.getContext()
        : null;
    } catch (e) {
      return null;
    }
  }

  /** 重新生成 */
  async function regenerate() {
    const c = ctx();

    // 首选：斜杠命令（最稳，走 ST 自己的 regen 流程）
    if (c && typeof c.executeSlashCommands === 'function') {
      try {
        await c.executeSlashCommands('/regen');
        return;
      } catch (e) {
        console.warn('[一键重新生成] /regen 失败，尝试下一个方式', e);
      }
    }

    // 次选：直接调 generate
    if (c && typeof c.generate === 'function') {
      try {
        await c.generate('regenerate');
        return;
      } catch (e) {
        console.warn('[一键重新生成] generate 失败，尝试点击按钮', e);
      }
    }

    // 兜底：点 ST 自己的重新生成按钮
    const selectors = [
      '#regenerate_button',
      '#option_regenerate',
      '.mes.last_mes .mes_regen',
      '.mes[is_user="false"]:last-of-type .mes_button[title*="重新"]',
      '[data-i18n="Regenerate"]',
    ];
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        el.click();
        return;
      }
    }

    console.warn('[一键重新生成] 找不到可用的重生成入口，请检查酒馆版本');
  }

  /** 恢复上次拖到的位置 */
  function restorePos(el) {
    try {
      const p = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (p && typeof p.x === 'number' && typeof p.y === 'number') {
        el.style.left = p.x + 'px';
        el.style.top = p.y + 'px';
        el.style.right = 'auto';
        el.style.bottom = 'auto';
      }
    } catch (e) {
      /* 忽略 */
    }
  }

  function mount() {
    if (document.getElementById(ID)) return;
    if (!document.body) return;

    const el = document.createElement('div');
    el.id = ID;
    el.textContent = '⟳';
    el.title = '重新生成（可拖动）';

    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originX = 0;
    let originY = 0;

    el.addEventListener('pointerdown', (e) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const r = el.getBoundingClientRect();
      originX = r.left;
      originY = r.top;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      e.preventDefault();
    });

    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true;
      el.style.left = (originX + dx) + 'px';
      el.style.top = (originY + dy) + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
    });

    el.addEventListener('pointerup', (e) => {
      if (!dragging) return;
      dragging = false;
      try { el.releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      if (moved) {
        const r = el.getBoundingClientRect();
        try {
          localStorage.setItem(POS_KEY, JSON.stringify({ x: r.left, y: r.top }));
        } catch (err) { /* 忽略 */ }
      }
    });

    el.addEventListener('click', (e) => {
      if (moved) { moved = false; return; }
      e.stopPropagation();
      regenerate();
    });

    document.body.appendChild(el);
    restorePos(el);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  // 切角色卡 / 切聊天的时候，ST 有时会重建界面，这里兜一下
  setInterval(mount, 2000);
})();
