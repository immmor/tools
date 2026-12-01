// 可复用的图片拼图滑块验证码
// 用法：
//   const ctl = initPuzzleSlider({
//     track, handle, fill, text,            // 轨道 / 拖拽手柄 / 填充 / 文案 元素
//     bgCanvas, pieceCanvas,                // 背景画布 / 拼图块画布
//     refreshBtn, statusEl,                 // 刷新按钮 / 状态提示（可选）
//     onVerifiedChange                      // (verified:boolean) => void
//   });
//   ctl.reset()      重新生成拼图
//   ctl.isVerified() 当前是否已验证
(function () {
  function initPuzzleSlider(opts) {
    const {
      track, handle, fill, text,
      bgCanvas, pieceCanvas, refreshBtn, statusEl, onVerifiedChange
    } = opts || {};
    if (!track || !handle || !bgCanvas || !pieceCanvas) return null;

    const i18n = () => (window.translations && window.translations[window.currentLang]) || {};
    const notify = (v) => { if (typeof onVerifiedChange === 'function') onVerifiedChange(v); };

    const bgCtx = bgCanvas.getContext('2d');
    const pieceCtx = pieceCanvas.getContext('2d');
    const CW = bgCanvas.width;   // 280
    const CH = bgCanvas.height;  // 160
    const PW = pieceCanvas.width;  // 50
    const PH = pieceCanvas.height; // 160
    const PIECE_H = 40;
    const PIECE_TOP = (CH - PIECE_H) / 2;
    const TOLERANCE = 6;

    let targetX = 0;
    let isDragging = false;
    let startX = 0;
    let startHandleLeft = 0;
    let verified = false;

    const getTrackWidth = () => track.clientWidth;
    const getHandleWidth = () => handle.offsetWidth;
    const getMaxLeft = () => Math.max(0, getTrackWidth() - getHandleWidth());

    // 生成随机彩色渐变 + 噪点背景
    const drawBackground = () => {
      const hue1 = Math.floor(Math.random() * 360);
      const hue2 = (hue1 + 60 + Math.floor(Math.random() * 180)) % 360;
      const grad = bgCtx.createLinearGradient(0, 0, CW, CH);
      grad.addColorStop(0, `hsl(${hue1}, 70%, 45%)`);
      grad.addColorStop(0.5, `hsl(${(hue1 + hue2) / 2}, 65%, 35%)`);
      grad.addColorStop(1, `hsl(${hue2}, 70%, 40%)`);
      bgCtx.fillStyle = grad;
      bgCtx.fillRect(0, 0, CW, CH);
      for (let i = 0; i < 8; i++) {
        bgCtx.fillStyle = `hsla(${Math.floor(Math.random() * 360)}, 70%, 60%, ${0.15 + Math.random() * 0.25})`;
        const sh = Math.floor(Math.random() * 3);
        const x = Math.random() * CW, y = Math.random() * CH, r = 15 + Math.random() * 35;
        bgCtx.beginPath();
        if (sh === 0) bgCtx.arc(x, y, r, 0, Math.PI * 2);
        else if (sh === 1) bgCtx.rect(x - r, y - r / 2, r * 2, r);
        else { bgCtx.moveTo(x, y - r); bgCtx.lineTo(x + r, y + r); bgCtx.lineTo(x - r, y + r); bgCtx.closePath(); }
        bgCtx.fill();
      }
      const imgData = bgCtx.getImageData(0, 0, CW, CH);
      for (let i = 0; i < imgData.data.length; i += 4) {
        const n = (Math.random() - 0.5) * 30;
        imgData.data[i] = Math.max(0, Math.min(255, imgData.data[i] + n));
        imgData.data[i + 1] = Math.max(0, Math.min(255, imgData.data[i + 1] + n));
        imgData.data[i + 2] = Math.max(0, Math.min(255, imgData.data[i + 2] + n));
      }
      bgCtx.putImageData(imgData, 0, 0);
    };

    // 多种形状路径
    const SHAPES = ['roundRect', 'circle', 'triangle', 'diamond', 'star', 'hexagon', 'pentagon'];
    const drawShapePath = (ctx, shape, x, y, w, h, rotation = 0) => {
      const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rotation);
      ctx.translate(-cx, -cy);
      ctx.beginPath();
      switch (shape) {
        case 'roundRect': {
          const rr = Math.min(w, h) * 0.2;
          ctx.moveTo(x + rr, y);
          ctx.lineTo(x + w - rr, y);
          ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
          ctx.lineTo(x + w, y + h - rr);
          ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
          ctx.lineTo(x + rr, y + h);
          ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
          ctx.lineTo(x, y + rr);
          ctx.quadraticCurveTo(x, y, x + rr, y);
          ctx.closePath();
          break;
        }
        case 'circle':
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          break;
        case 'triangle':
          ctx.moveTo(cx, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath();
          break;
        case 'diamond':
          ctx.moveTo(cx, y); ctx.lineTo(x + w, cy); ctx.lineTo(cx, y + h); ctx.lineTo(x, cy); ctx.closePath();
          break;
        case 'star': {
          const spikes = 5, oR = r, iR = r * 0.4;
          let rot = -Math.PI / 2;
          for (let i = 0; i < spikes * 2; i++) {
            const rr2 = i % 2 === 0 ? oR : iR;
            const px = cx + Math.cos(rot) * rr2, py = cy + Math.sin(rot) * rr2;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            rot += Math.PI / spikes;
          }
          ctx.closePath();
          break;
        }
        case 'hexagon':
          for (let i = 0; i < 6; i++) {
            const a = Math.PI / 3 * i - Math.PI / 2;
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          break;
        case 'pentagon':
          for (let i = 0; i < 5; i++) {
            const a = Math.PI * 2 / 5 * i - Math.PI / 2;
            const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.closePath();
          break;
      }
      ctx.restore();
    };

    // 生成验证码：先拷贝拼图块，再挖凹槽 + 误导凹槽
    const generateCaptcha = () => {
      drawBackground();
      targetX = PW + 10 + Math.floor(Math.random() * (CW - PW * 3));
      const targetY = PIECE_TOP;
      const realShape = SHAPES[Math.floor(Math.random() * SHAPES.length)];

      // 1) 拷贝拼图块到 pieceCanvas
      pieceCtx.clearRect(0, 0, PW, PH);
      pieceCtx.save();
      drawShapePath(pieceCtx, realShape, 0, targetY, PW, PIECE_H);
      pieceCtx.clip();
      pieceCtx.drawImage(bgCanvas, -targetX, 0);
      pieceCtx.restore();
      // 拼图块边框
      pieceCtx.save();
      drawShapePath(pieceCtx, realShape, 0, targetY, PW, PIECE_H);
      pieceCtx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      pieceCtx.lineWidth = 1.5;
      pieceCtx.stroke();
      pieceCtx.restore();

      // 2) 挖真实凹槽
      bgCtx.save();
      drawShapePath(bgCtx, realShape, targetX, targetY, PW, PIECE_H);
      bgCtx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      bgCtx.fill();
      bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      bgCtx.lineWidth = 1;
      bgCtx.stroke();
      bgCtx.restore();

      // 3) 画 1-2 个误导凹槽（相同形状、不同位置、随机旋转角度）
      const decoyCount = 1 + Math.floor(Math.random() * 2);
      const usedX = [targetX];
      for (let i = 0; i < decoyCount; i++) {
        let dx, tries = 0;
        do {
          dx = PW + 10 + Math.floor(Math.random() * (CW - PW * 3));
          tries++;
        } while (usedX.some(ux => Math.abs(ux - dx) < PW + 10) && tries < 20);
        if (tries >= 20) continue;
        usedX.push(dx);
        const dRot = (Math.random() - 0.5) * Math.PI; // -90° ~ 90° 随机旋转
        bgCtx.save();
        drawShapePath(bgCtx, realShape, dx, targetY, PW, PIECE_H, dRot);
        bgCtx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        bgCtx.fill();
        bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        bgCtx.lineWidth = 1;
        bgCtx.stroke();
        bgCtx.restore();
      }

      // 重置拼图块和滑块位置
      pieceCanvas.style.opacity = '1';
      setSliderPosition(0);
    };

    // 设置滑块位置（用百分比定位 piece canvas，适配响应式宽度）
    const setSliderPosition = (left) => {
      const max = getMaxLeft();
      left = Math.max(0, Math.min(left, max));
      handle.style.left = left + 'px';
      fill.style.width = (left + getHandleWidth()) + 'px';
      // piece 用百分比定位：pieceLeft% = (left / max) * (pieceMax / CW) * 100
      const pieceMax = CW - PW;
      const pieceLeftRatio = max > 0 ? (left / max) * pieceMax / CW : 0;
      pieceCanvas.style.left = (pieceLeftRatio * 100) + '%';
      // piece canvas 显示宽度也用百分比
      pieceCanvas.style.width = (PW / CW * 100) + '%';
    };

    const showStatus = (msg, type) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = `absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px] z-10 ${type === 'error' ? 'bg-red-500/80 text-white' : 'bg-[var(--neon-green)]/80 text-black'}`;
      statusEl.classList.remove('hidden');
      if (type === 'error') {
        setTimeout(() => statusEl.classList.add('hidden'), 1500);
      }
    };

    const completeSlider = (left) => {
      verified = true;
      notify(true);
      // 拼图块停在验证完成的位置
      setSliderPosition(left);
      // 填充平滑拉满（成功绿）
      fill.style.transition = 'width 0.25s ease';
      fill.style.width = '100%';
      // 隐藏滑块拖拽按钮（稍延迟，配合动画）
      setTimeout(() => { handle.style.display = 'none'; fill.style.display = 'none'; }, 200);
      // 轨道绿光闪
      track.classList.remove('slider-success');
      void track.offsetWidth;
      track.classList.add('slider-success');
      // 拼图块回弹
      pieceCanvas.classList.remove('slider-piece-in');
      void pieceCanvas.offsetWidth;
      pieceCanvas.classList.add('slider-piece-in');
      const t = i18n();
      text.innerHTML = `✔ ${t.withdraw_slider_ok || '验证完成'}`;
      text.classList.remove('text-zinc-400');
      text.classList.add('text-[var(--neon-green)]', 'font-medium');
      // 文字 pop 动画
      text.classList.remove('slider-pop');
      void text.offsetWidth;
      text.classList.add('slider-pop');
    };

    const failSlider = () => {
      verified = false;
      notify(false);
      handle.style.display = '';
      fill.style.display = '';
      const t = i18n();
      showStatus(t.withdraw_slider_fail || '验证失败，请重试', 'error');
      track.classList.add('animate-shake');
      setTimeout(() => {
        track.classList.remove('animate-shake');
        handle.classList.add('bg-zinc-700', 'border-zinc-600');
        handle.classList.remove('bg-[var(--neon-green)]', 'border-[var(--neon-green)]');
        handle.querySelector('svg').innerHTML = '<polyline points="9 18 15 12 9 6"></polyline>';
        handle.querySelector('svg').classList.remove('text-black');
        handle.querySelector('svg').classList.add('text-zinc-400');
        text.textContent = t.withdraw_slider_tip || '拖动滑块完成验证';
        text.classList.add('text-zinc-400');
        text.classList.remove('text-[var(--neon-green)]', 'font-medium');
        generateCaptcha();
      }, 500);
    };

    const resetSlider = () => {
      verified = false;
      notify(false);
      handle.style.display = '';
      fill.style.display = '';
      fill.style.transition = '';
      fill.style.width = '0';
      track.classList.remove('slider-success');
      pieceCanvas.classList.remove('slider-piece-in');
      text.classList.remove('slider-pop');
      handle.classList.add('bg-zinc-700', 'border-zinc-600');
      handle.classList.remove('bg-[var(--neon-green)]', 'border-[var(--neon-green)]');
      handle.querySelector('svg').innerHTML = '<polyline points="9 18 15 12 9 6"></polyline>';
      handle.querySelector('svg').classList.remove('text-black');
      handle.querySelector('svg').classList.add('text-zinc-400');
      const t = i18n();
      text.textContent = t.withdraw_slider_tip || '拖动滑块完成验证';
      text.classList.add('text-zinc-400');
      text.classList.remove('text-[var(--neon-green)]', 'font-medium');
      if (statusEl) statusEl.classList.add('hidden');
      generateCaptcha();
    };

    handle.addEventListener('pointerdown', (e) => {
      if (verified) return;
      isDragging = true;
      startX = e.clientX;
      const rect = handle.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();
      startHandleLeft = rect.left - trackRect.left;
      handle.setPointerCapture(e.pointerId);
      if (statusEl) statusEl.classList.add('hidden');
    });

    handle.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const deltaX = e.clientX - startX;
      setSliderPosition(startHandleLeft + deltaX);
    });

    const handleEnd = (e) => {
      if (!isDragging) return;
      isDragging = false;
      const currentLeft = parseFloat(handle.style.left) || 0;
      const max = getMaxLeft();
      const pieceMax = CW - PW;
      const currentPieceX = max > 0 ? (currentLeft / max) * pieceMax : 0;
      if (Math.abs(currentPieceX - targetX) <= TOLERANCE) {
        completeSlider(currentLeft);
      } else {
        failSlider();
      }
      try { if (e && e.pointerId !== undefined) handle.releasePointerCapture(e.pointerId); } catch {}
    };

    handle.addEventListener('pointerup', handleEnd);
    handle.addEventListener('pointercancel', handleEnd);

    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => {
        if (isDragging) return;
        resetSlider();
      });
    }

    return { reset: resetSlider, isVerified: () => verified };
  }

  window.initPuzzleSlider = initPuzzleSlider;

  // 可复用的“看图输入文字”验证码
  // 用法：
  //   const ctl = initTextCaptcha({
  //     canvas,            // 绘制验证码的 canvas
  //     input,             // 用户输入框
  //     refreshBtn,        // 刷新按钮（可选）
  //     statusEl,          // 状态提示（可选）
  //     onVerifiedChange,  // (verified:boolean) => void
  //     length             // 字符数，默认 4
  //   });
  //   ctl.reset()      重新生成
  //   ctl.isVerified() 当前是否已验证
  function initTextCaptcha(opts) {
    const { canvas, input, confirmBtn, refreshBtn, statusEl, onVerifiedChange, length = 4 } = opts || {};
    if (!canvas || !input) return null;

    const i18n = () => (window.translations && window.translations[window.currentLang]) || {};
    const notify = (v) => { if (typeof onVerifiedChange === 'function') onVerifiedChange(v); };
    const ctx = canvas.getContext('2d');
    const CW = canvas.width;
    const CH = canvas.height;

    // 去除易混淆字符（0/O、1/l/I 等）
    const CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const rand = (a, b) => a + Math.random() * (b - a);
    const pick = (s) => s.charAt(Math.floor(Math.random() * s.length));

    let answer = '';
    let verified = false;

    const generate = () => {
      answer = '';
      for (let i = 0; i < length; i++) answer += pick(CHARS);

      // 背景：浅色渐变
      const g = ctx.createLinearGradient(0, 0, CW, CH);
      g.addColorStop(0, `hsl(${Math.floor(Math.random() * 360)}, 25%, 90%)`);
      g.addColorStop(1, `hsl(${Math.floor(Math.random() * 360)}, 25%, 82%)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, CW, CH);

      // 干扰线
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = `hsla(${Math.floor(Math.random() * 360)}, 70%, 50%, 0.45)`;
        ctx.lineWidth = rand(1, 2.5);
        ctx.beginPath();
        ctx.moveTo(rand(0, CW), rand(0, CH));
        ctx.lineTo(rand(0, CW), rand(0, CH));
        ctx.stroke();
      }

      // 干扰点
      for (let i = 0; i < 70; i++) {
        ctx.fillStyle = `rgba(0,0,0,${rand(0.05, 0.18)})`;
        ctx.beginPath();
        ctx.arc(rand(0, CW), rand(0, CH), rand(0.5, 1.6), 0, Math.PI * 2);
        ctx.fill();
      }

      // 字符：随机大小、颜色、旋转、上下偏移
      const step = CW / (length + 1);
      for (let i = 0; i < length; i++) {
        const ch = answer[i];
        const x = step * (i + 1);
        const y = CH / 2 + rand(-12, 12);
        const rot = rand(-0.35, 0.35);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.font = `bold ${Math.floor(rand(CH * 0.42, CH * 0.58))}px Georgia, "Times New Roman", serif`;
        ctx.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 65%, 38%)`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
    };

    const showStatus = (msg, type) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = `absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px] z-10 ${type === 'ok' ? 'text-[var(--neon-green)]' : 'text-red-400'}`;
      statusEl.classList.remove('hidden');
    };

    const check = () => {
      if (verified) return;
      if (input.value.trim().toUpperCase() === answer) {
        verified = true;
        notify(true);
        input.disabled = true;
        if (confirmBtn) confirmBtn.disabled = true;
        const t = i18n();
        showStatus(t.text_captcha_ok || '验证成功', 'ok');
      } else {
        const t = i18n();
        showStatus(t.text_captcha_fail || '验证码错误，请重试', 'error');
      }
    };

    const reset = () => {
      verified = false;
      notify(false);
      input.value = '';
      input.disabled = false;
      if (confirmBtn) confirmBtn.disabled = false;
      if (statusEl) statusEl.classList.add('hidden');
      generate();
    };

    // 有确认按钮时：仅在点击确认（或回车）时校验，不做输入时自动验证
    if (confirmBtn) {
      confirmBtn.addEventListener('click', check);
    } else {
      input.addEventListener('input', check);
    }
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
    if (refreshBtn) refreshBtn.addEventListener('click', reset);

    generate();
    return { reset, isVerified: () => verified };
  }

  window.initTextCaptcha = initTextCaptcha;

  // 可复用的“声音验证”验证码（Web Speech API，朗读中/英文简单词汇）
  // 用法：
  //   const ctl = initAudioCaptcha({
  //     playBtn,           // 播放按钮
  //     input,             // 用户输入框
  //     confirmBtn,        // 确认按钮（可选）
  //     statusEl,          // 状态/提示（可选）
  //     onVerifiedChange   // (verified:boolean) => void
  //   });
  //   ctl.reset() / ctl.isVerified() / ctl.play()
  function initAudioCaptcha(opts) {
    const { playBtn, input, confirmBtn, statusEl, onVerifiedChange } = opts || {};
    if (!playBtn || !input) return null;

    const i18n = () => (window.translations && window.translations[window.currentLang]) || {};
    const notify = (v) => { if (typeof onVerifiedChange === 'function') onVerifiedChange(v); };
    const speechSupported = ('speechSynthesis' in window);

    // 纯中文 / 纯英文简单词汇（不混排），按当前语言选用
    const WORDS = {
      'zh-CN': ['苹果','西瓜','小猫','火车','太阳','月亮','学校','朋友','音乐','天空','大海','电脑','手机','红色','春天','老虎','兔子','星星','花朵','雨伞','金鱼','气球','白云','高山','书本','铅笔'],
      'en-US': ['apple','banana','cat','dog','sun','moon','book','tree','water','happy','blue','red','star','fish','bird','house','rain','snow','cake','milk','green','cloud']
    };

    let answer = '';
    let verified = false;

    const pickWord = () => {
      const list = WORDS[window.currentLang === 'zh-CN' ? 'zh-CN' : 'en-US'];
      return list[Math.floor(Math.random() * list.length)];
    };

    const generate = () => { answer = pickWord(); };

    const speak = () => {
      if (!speechSupported) {
        showStatus(i18n().audio_captcha_unsupported || '当前浏览器不支持语音播放', 'error');
        return;
      }
      const isZh = window.currentLang === 'zh-CN';
      const u = new SpeechSynthesisUtterance(answer);
      u.lang = isZh ? 'zh-CN' : 'en-US';
      u.rate = 0.9;
      u.pitch = 1;
      try { window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    };

    const showStatus = (msg, type) => {
      if (!statusEl) return;
      if (!msg) { statusEl.textContent = ''; statusEl.classList.add('hidden'); return; }
      const colorCls = type === 'ok' ? 'text-[var(--neon-green)]' : (type === 'hint' ? 'text-zinc-400' : 'text-red-400');
      statusEl.textContent = msg;
      statusEl.className = `flex items-center justify-center text-center text-xs mb-3 ${colorCls}`;
      statusEl.classList.remove('hidden');
    };

    const check = () => {
      if (verified) return;
      const val = input.value.trim();
      if (!val) return;
      if (val.toLowerCase() === answer.toLowerCase()) {
        verified = true;
        notify(true);
        input.disabled = true;
        if (confirmBtn) confirmBtn.disabled = true;
        showStatus(i18n().text_captcha_ok || '验证成功', 'ok');
      } else {
        showStatus(i18n().audio_captcha_wrong || '验证码错误，请重试', 'error');
      }
    };

    const reset = () => {
      verified = false;
      notify(false);
      input.value = '';
      input.disabled = false;
      if (confirmBtn) confirmBtn.disabled = false;
      generate();
      if (!speechSupported) showStatus(i18n().audio_captcha_unsupported || '当前浏览器不支持语音播放', 'error');
      else showStatus('', 'hint'); // 提示已改为输入框 placeholder
    };

    playBtn.addEventListener('click', () => { if (!verified) speak(); });
    if (confirmBtn) confirmBtn.addEventListener('click', check);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });

    generate();
    if (!speechSupported) showStatus(i18n().audio_captcha_unsupported || '当前浏览器不支持语音播放', 'error');
    else showStatus('', 'hint'); // 提示已改为输入框 placeholder

    return { reset, isVerified: () => verified, play: speak };
  }

  window.initAudioCaptcha = initAudioCaptcha;

  // 可复用的“按顺序点击图片中的文字”验证码
  // 用法：
  //   const ctl = initClickSequenceCaptcha({
  //     canvas,            // 绘制验证码的 canvas
  //     promptEl,          // 提示文案（显示点击顺序）元素
  //     refreshBtn,        // 刷新按钮（可选）
  //     statusEl,          // 状态提示（可选）
  //     onVerifiedChange,  // (verified:boolean) => void
  //     length             // 需要按顺序点击的字符数，默认 4
  //   });
  //   ctl.reset()      重新生成
  //   ctl.isVerified() 当前是否已验证
  function initClickSequenceCaptcha(opts) {
    const { canvas, promptEl, refreshBtn, statusEl, onVerifiedChange, length = 4 } = opts || {};
    if (!canvas) return null;

    const i18n = () => (window.translations && window.translations[window.currentLang]) || {};
    const notify = (v) => { if (typeof onVerifiedChange === 'function') onVerifiedChange(v); };
    const ctx = canvas.getContext('2d');
    const CW = canvas.width, CH = canvas.height;
    // 按当前语言返回可点击字符池（不同语言显示对应语言文字）
    const langChars = () => {
      const L = window.currentLang || 'zh-CN';
      if (L.startsWith('zh')) return '天地玄黄宇宙洪荒日月盈昃辰宿列张寒来暑往秋收冬藏闰余成岁律吕调阳云腾致雨露结为霜金生丽水玉出昆冈';
      if (L.startsWith('ko')) return '가나다라마바사아자차카타파하거너더러머버서어저처커테토포허';
      if (L.startsWith('ja')) return 'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめも';
      if (L.startsWith('ru')) return 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
      if (L.startsWith('ar')) return 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';
      return 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    };
    const rand = (a, b) => a + Math.random() * (b - a);
    const JUDGE_R = Math.round(CH * 0.11); // 用户所画圈的半径，也是“圈覆盖指定文字≥60%”的判定半径

    // 离屏画布缓存底图（含噪点），点击高亮时只在其上叠加，噪点保持稳定
    const off = document.createElement('canvas');
    off.width = CW; off.height = CH;
    const octx = off.getContext('2d');

    let placed = [];       // { char, x, y, r } 已放置字符
    let targetOrder = [];  // 需要按顺序点击的字符下标
    let clicked = [];      // 已点击位置 {x, y}（每点一下在点击处画一个圈）
    let verified = false;

    const drawBase = () => {
      // 浅色渐变背景
      const g = octx.createLinearGradient(0, 0, CW, CH);
      g.addColorStop(0, `hsl(${Math.floor(Math.random() * 360)}, 25%, 90%)`);
      g.addColorStop(1, `hsl(${Math.floor(Math.random() * 360)}, 25%, 82%)`);
      octx.fillStyle = g; octx.fillRect(0, 0, CW, CH);
      // 干扰线
      for (let i = 0; i < 6; i++) {
        octx.strokeStyle = `hsla(${Math.floor(Math.random() * 360)}, 70%, 50%, 0.4)`;
        octx.lineWidth = rand(1, 2.5);
        octx.beginPath();
        octx.moveTo(rand(0, CW), rand(0, CH));
        octx.lineTo(rand(0, CW), rand(0, CH));
        octx.stroke();
      }
      // 干扰点
      for (let i = 0; i < 60; i++) {
        octx.fillStyle = `rgba(0,0,0,${rand(0.05, 0.18)})`;
        octx.beginPath();
        octx.arc(rand(0, CW), rand(0, CH), rand(0.5, 1.6), 0, Math.PI * 2);
        octx.fill();
      }
      // 放置字符：字符不重复（避免歧义），总数 = length + 2（含 2 个干扰项）
      placed = [];
      const total = length + 2;
      const usedChars = new Set();
      const positions = [];
      const margin = 26;
      for (let i = 0; i < total; i++) {
        const pool = langChars();
        let ch, guard = 0;
        do { ch = pool.charAt(Math.floor(Math.random() * pool.length)); guard++; } while (usedChars.has(ch) && guard < 50);
        usedChars.add(ch);
        let x, y, tries = 0;
        do {
          x = rand(margin, CW - margin);
          y = rand(CH * 0.3, CH * 0.7);
          tries++;
        } while (positions.some(p => Math.hypot(p.x - x, p.y - y) < 36) && tries < 40);
        positions.push({ x, y });
        const size = Math.floor(rand(CH * 0.15, CH * 0.24));
        const rot = rand(-0.4, 0.4);
        octx.save();
        octx.translate(x, y);
        octx.rotate(rot);
        octx.font = `bold ${size}px Georgia, "Times New Roman", "PingFang SC", "Microsoft YaHei", sans-serif`;
        octx.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 65%, 38%)`;
        octx.textAlign = 'center';
        octx.textBaseline = 'middle';
        octx.fillText(ch, 0, 0);
        octx.restore();
        placed.push({ char: ch, x, y, r: size * 0.6, size });
      }
      // 目标顺序：从 placed 随机取 length 个下标，并打乱顺序
      const idxs = placed.map((_, i) => i);
      for (let i = idxs.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
      }
      targetOrder = idxs.slice(0, length);
      renderPrompt();
    };

    const renderPrompt = () => {
      if (!promptEl) return;
      const seq = targetOrder.map(i => placed[i].char).join(' → ');
      const t = i18n();
      promptEl.innerHTML = (t.click_captcha_tip || '请按顺序点击图片中的文字：') + ' <span class="font-bold tracking-widest text-[var(--neon-green)]">' + seq + '</span>';
    };

    // 在底图上叠加用户所画的圈（每点一下在点击处画一个圈，并标序号）
    const compose = () => {
      ctx.clearRect(0, 0, CW, CH);
      ctx.drawImage(off, 0, 0);
      clicked.forEach((p, k) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, JUDGE_R, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(34,197,94,0.12)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#22c55e';
        ctx.stroke();
        ctx.fillStyle = '#14532d';
        ctx.font = `bold ${Math.floor(JUDGE_R * 0.7)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(k + 1), p.x, p.y);
      });
    };

    const showStatus = (msg, type) => {
      if (!statusEl) return;
      statusEl.textContent = msg;
      statusEl.className = `absolute bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded text-[10px] z-10 ${type === 'ok' ? 'bg-[var(--neon-green)]/80 text-black' : 'bg-red-500/80 text-white'}`;
      statusEl.classList.remove('hidden');
      if (type === 'error') setTimeout(() => statusEl.classList.add('hidden'), 1500);
    };

    // 两圆重叠面积占“字符圆”的比例（用于判断圈是否覆盖指定文字≥60%）
    const overlapRatio = (d, r0, r1) => {
      if (d >= r0 + r1) return 0;
      if (d <= Math.abs(r1 - r0)) {
        const m = Math.min(r0, r1);
        return (m * m) / (r0 * r0);
      }
      const r0s = r0 * r0, r1s = r1 * r1;
      const a1 = r0s * Math.acos((d * d + r0s - r1s) / (2 * d * r0));
      const a2 = r1s * Math.acos((d * d + r1s - r0s) / (2 * d * r1));
      const a3 = 0.5 * Math.sqrt(Math.max(0, (-d + r0 + r1) * (d + r0 - r1) * (d - r0 + r1) * (d + r0 + r1)));
      return (a1 + a2 - a3) / (Math.PI * r0s);
    };

    const check = () => {
      if (verified) return;
      // 每个圈（按点击顺序）必须覆盖对应“指定文字”≥60% 的面积
      const ok = clicked.length === targetOrder.length && clicked.every((p, i) => {
        const c = placed[targetOrder[i]];
        const charR = c.size * 0.4;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        return overlapRatio(d, charR, JUDGE_R) >= 0.6;
      });
      if (ok) {
        verified = true;
        notify(true);
        canvas.style.pointerEvents = 'none';
        showStatus(i18n().click_captcha_ok || '验证成功', 'ok');
      } else {
        showStatus(i18n().click_captcha_fail || '顺序不正确，请重试', 'error');
        setTimeout(() => { if (!verified) generate(); }, 700);
      }
    };

    const generate = () => {
      verified = false;
      notify(false);
      clicked = [];
      canvas.style.pointerEvents = 'auto';
      drawBase();
      compose();
    };

    const reset = () => { generate(); };

    const onClick = (e) => {
      if (verified || clicked.length >= targetOrder.length) return;
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      const cx = (e.clientX - rect.left) * sx;
      const cy = (e.clientY - rect.top) * sy;
      // 用户点哪，就在哪画一个圈（圈的位置完全由用户点击决定）
      clicked.push({ x: cx, y: cy });
      compose();
      if (clicked.length >= targetOrder.length) check();
    };

    canvas.addEventListener('click', onClick);
    if (refreshBtn) refreshBtn.addEventListener('click', reset);

    generate();
    return { reset, isVerified: () => verified };
  }

  window.initClickSequenceCaptcha = initClickSequenceCaptcha;

  // ===== Matter.js 物理小游戏验证码：把小球拖进绿色目标框并停留即通关 =====
  function initPhysicsCaptcha(opts) {
    const { canvas, statusEl, progressEl, refreshBtn, onVerifiedChange } = opts || {};
    if (!canvas) return null;
    if (typeof Matter === 'undefined') {
      if (statusEl) {
        statusEl.textContent = '物理引擎未加载';
        statusEl.className = 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1 rounded text-xs font-bold z-20 bg-red-600 text-white';
      }
      return null;
    }
    const { Engine, Render, Runner, Bodies, Composite, Mouse, MouseConstraint, Constraint, Events } = Matter;
    const W = canvas.width || 380;
    const H = canvas.height || 240;
    canvas.width = W; canvas.height = H;

    const setStatus = (msg, ok) => {
      if (!statusEl) return;
      if (!msg) { statusEl.classList.add('hidden'); return; }
      statusEl.textContent = msg;
      statusEl.className = 'absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded text-xs font-bold z-20 ' +
        (ok ? 'bg-[var(--neon-green)] text-black shadow-lg shadow-[var(--neon-green)]/40' : 'bg-black/80 text-zinc-200');
    };
    const setProgress = (n) => {
      if (progressEl) progressEl.textContent = verified ? '通关 ✓' : ('已撞倒 ' + n + '/' + TOWER_N);
    };

    const engine = Engine.create();
    engine.gravity.y = 1;
    const world = engine.world;

    // 边界
    const wallStyle = { isStatic: true, render: { fillStyle: '#3f3f46' } };
    const t = 80;
    Composite.add(world, [
      Bodies.rectangle(W / 2, H + t / 2 - 2, W, t, wallStyle),   // 地面
      Bodies.rectangle(-t / 2, H / 2, t, H * 3, wallStyle),       // 左墙
      Bodies.rectangle(W + t / 2, H / 2, t, H * 3, wallStyle)     // 右墙
    ]);

    // 目标区（视觉高亮）：平台以下的地面带
    const platformTopY = 150;
    const goalZone = Bodies.rectangle(W / 2, (platformTopY + H) / 2, W, H - platformTopY, {
      isStatic: true, isSensor: true, render: { fillStyle: 'rgba(34,197,94,0.10)' }
    });
    Composite.add(world, goalZone);

    // 平台（积木塔站立处）
    const towerX = 280;
    const platform = Bodies.rectangle(towerX, platformTopY + 10, 120, 20, {
      isStatic: true, render: { fillStyle: '#52525b' }
    });
    Composite.add(world, platform);

    // 积木塔（堆叠刚体 + 多彩）
    const TOWER_N = 5;
    const BLOCK = 28;
    const GREENS = ['#22c55e', '#16a34a', '#4ade80', '#15803d', '#86efac'];
    let towerBlocks = [];
    const buildTower = () => {
      towerBlocks.forEach((b) => Composite.remove(world, b));
      towerBlocks = [];
      for (let i = 0; i < TOWER_N; i++) {
        const b = Bodies.rectangle(towerX, platformTopY - BLOCK / 2 - i * BLOCK, BLOCK, BLOCK, {
          friction: 0.5, restitution: 0.04, density: 0.002,
          render: { fillStyle: GREENS[i % GREENS.length], strokeStyle: '#0a0a0a', lineWidth: 1 }
        });
        towerBlocks.push(b);
      }
      Composite.add(world, towerBlocks);
    };
    buildTower();

    // 摆锤铁球：绳索约束（pendulum / 经典复杂 demo 精髓）
    const anchor = { x: 150, y: 24 };
    const ropeLen = 150;
    let ball = null, rope = null;
    const pivot = Bodies.circle(anchor.x, anchor.y, 7, { isStatic: true, render: { fillStyle: '#71717a' } });
    Composite.add(world, pivot);
    const buildBall = () => {
      if (ball) Composite.remove(world, ball);
      if (rope) Composite.remove(world, rope);
      ball = Bodies.circle(anchor.x, anchor.y + ropeLen, 24, {
        density: 0.045, restitution: 0.3, friction: 0.05,
        render: { fillStyle: '#d4d4d8', strokeStyle: '#52525b', lineWidth: 2 }
      });
      rope = Constraint.create({
        pointA: anchor, bodyB: ball, length: ropeLen, stiffness: 0.9, damping: 0.02,
        render: { strokeStyle: '#71717a', lineWidth: 3 }
      });
      Composite.add(world, [ball, rope]);
    };
    buildBall();

    // 鼠标 / 触摸拖拽（把铁球拉到一侧再松手即可甩出）
    const mouse = Mouse.create(canvas);
    const mc = MouseConstraint.create(engine, { mouse, constraint: { stiffness: 0.2, render: { visible: false } } });
    Composite.add(world, mc);

    const render = Render.create({ canvas, engine, options: { width: W, height: H, wireframes: false, background: 'transparent' } });
    Render.run(render);
    const runner = Runner.create();
    Runner.run(runner, engine);

    const REQUIRED = 3;
    let verified = false;
    Events.on(engine, 'afterUpdate', () => {
      const fallen = towerBlocks.filter((b) => b.position.y > platformTopY + 14).length;
      setProgress(fallen);
      if (!verified && fallen >= REQUIRED) {
        verified = true;
        setStatus('验证通过 ✓', true);
        if (onVerifiedChange) onVerifiedChange(true);
      }
    });

    setProgress(0);

    const reset = () => {
      verified = false;
      buildTower();
      buildBall();
      setStatus('');
      setProgress(0);
      if (onVerifiedChange) onVerifiedChange(false);
    };
    if (refreshBtn) refreshBtn.addEventListener('click', reset);

    const destroy = () => {
      Render.stop(render);
      Runner.stop(runner);
      Composite.clear(world, false);
      Engine.clear(engine);
      Mouse.clearSourceEvents(mouse);
    };

    return { reset, isVerified: () => verified, destroy };
  }

  window.initPhysicsCaptcha = initPhysicsCaptcha;

})();

// 5.html / 20.html 的 25 种验证玩法，统一挂到提现弹窗。
// ponytail: 原实现直接搬运，只加依赖桩和暗色适配，不改玩法逻辑。
(function () {
  let statusEl = null, notify = () => {}, host = null, verified = false;

  const State = { currentId: 0, isStageSolved: false, solvedSet: new Set(), soundEnabled: true };
  const AppState = { currentMode: 0, isVerified: false, startTime: 0, timerInterval: null, soundEnabled: true, points: [], speeds: [], lastPos: null, lastTime: 0 };
  const AE = () => window.AudioEngine || null;
  const AudioEngine = {
    init() { AE()?.init?.(); },
    stopAllContinuous() { AE()?.stopAllContinuous?.(); },
    beep(...a) { AE()?.beep?.(...a); },
    click() { AE()?.click?.(); },
    tick(n) { AE()?.tick?.(n); },
    error() { AE()?.error?.(); },
    win() { AE()?.win?.(); }
  };
  const SoundFX = {
    pop() { AudioEngine.click(); },
    error() { AudioEngine.error(); },
    snap() { AudioEngine.beep(780, 'sine', 0.08, 0.12); },
    playTone(...a) { AudioEngine.beep(...a); }
  };
  const Telemetry = {
    reset() { AppState.points = []; AppState.speeds = []; AppState.lastPos = null; AppState.lastTime = 0; },
    record(x, y) {
      const now = performance.now();
      AppState.points.push({ x, y, t: now });
      if (AppState.lastPos && AppState.lastTime) {
        AppState.speeds.push(Math.hypot(x - AppState.lastPos.x, y - AppState.lastPos.y) / Math.max(now - AppState.lastTime, 1));
      }
      AppState.lastPos = { x, y };
      AppState.lastTime = now;
    },
    computeHumanScore() { return 95; },
    drawChart() {}
  };
  const startTimer = () => {
    if (AppState.startTime) return;
    AppState.startTime = performance.now();
    AppState.timerInterval = setInterval(() => {
      const el = document.getElementById('withdraw-extra-timer');
      if (el) el.textContent = ((performance.now() - AppState.startTime) / 1000).toFixed(2) + 's';
    }, 50);
  };
  const stopTimer = () => { clearInterval(AppState.timerInterval); AppState.timerInterval = null; };
  const triggerCardShake = () => shakeStage();
  const setStatus = (type, msg) => {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    const color = type === 'error' ? 'text-[var(--neon-red)]' : (type === 'success' ? 'text-[var(--neon-green)]' : 'text-zinc-400');
    statusEl.className = 'text-center text-xs ' + color;
  };
  const shakeStage = () => {
    if (!host) return;
    host.classList.remove('animate-shake'); void host.offsetWidth; host.classList.add('animate-shake');
  };
  const completeCurrentChallenge = (msg) => {
    if (verified) return;
    verified = true;
    State.isStageSolved = true;
    AppState.isVerified = true;
    if (current && current.group === 'five') current.el.dataset.solved = '1';
    setStatus('success', msg || '验证通过');
    notify(true);
  };
  const handleVerificationSuccess = completeCurrentChallenge;
  const renderChallengeGrid = () => {};
  const updateGlobalStats = () => {};
  const fireConfetti = () => {};
  const i18n = () => ({});

  const style = document.createElement('style');
  style.textContent = `@keyframes shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(200%)}}
.shimmer-bar::after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent);animation:shimmer 2.2s infinite}
.touch-none-zone{touch-action:none}
.scale-beam{transition:transform .55s cubic-bezier(.34,1.56,.64,1);transform-origin:center center}
.scale-pan-counter{transition:transform .55s cubic-bezier(.34,1.56,.64,1);transform-origin:top center}`;
  document.head.appendChild(style);

  // ===== 20.html 的 20 种玩法 =====
    const CAPTCHAS = [
        // ------------------------------------------------------------------------
        // #01 调频收音机 (FM Tuner)
        // ------------------------------------------------------------------------
        {
            id: 1, icon: '📻', cat: '声学节奏', title: '调频收音机 (FM Tuner)',
            desc: '拖动下方调频旋钮滑块，消除沙沙白噪音，将指针精准停在清晰电台信号峰处并保持 0.6 秒。',
            antiBot: '实时动态随机频点 + 人类听觉/波形闭环反馈微调特征',
            mount(root) {
                const targetFreq = +(88.5 + Math.random() * 18.0).toFixed(1); // 88.5 ~ 106.5 MHz
                let currentFreq = 88.0;
                let holdFrames = 0;
                let rafId = null;

                // 初始化 Web Audio 白噪音 + 载波正弦波
                let noiseGain = null, toneGain = null;
                function startRadioAudio() {
                    AudioEngine.stopAllContinuous();
                    if (!State.soundEnabled) return;
                    AudioEngine.init();
                    const ctx = AudioEngine.ctx;
                    if (!ctx) return;

                    // 生成白噪音缓冲
                    const bufSize = ctx.sampleRate * 2;
                    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
                    const data = buffer.getChannelData(0);
                    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

                    const noise = ctx.createBufferSource();
                    noise.buffer = buffer;
                    noise.loop = true;
                    noiseGain = ctx.createGain();
                    noiseGain.gain.value = 0.06;
                    noise.connect(noiseGain).connect(ctx.destination);
                    noise.start();

                    // 悦耳和弦载波
                    const osc = ctx.createOscillator();
                    osc.type = 'sine';
                    osc.frequency.value = 440;
                    toneGain = ctx.createGain();
                    toneGain.gain.value = 0.0;
                    osc.connect(toneGain).connect(ctx.destination);
                    osc.start();

                    AudioEngine.activeNodes.push(noise, osc);
                }

                root.innerHTML = `
                    <div class="w-full max-w-md flex flex-col items-center gap-4">
                        <div class="w-full bg-slate-900 border border-slate-700 rounded-2xl p-4 shadow-inner">
                            <div class="flex justify-between items-center mb-2">
                                <span class="text-xs text-slate-400 font-mono-code">FM STEREO BAND</span>
                                <span id="fmReadout" class="text-2xl font-mono-code font-black text-amber-400">88.0 MHz</span>
                                <span id="fmSignalBadge" class="text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">强干扰噪点</span>
                            </div>
                            <canvas id="fmWaveCanvas" class="w-full h-24 rounded-xl bg-slate-950 border border-slate-800 block"></canvas>
                            <div class="mt-2 w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                                <div id="fmLockBar" class="h-full bg-emerald-400 w-0 transition-all duration-75"></div>
                            </div>
                        </div>
                        <div class="w-full px-2">
                            <input id="fmSlider" type="range" min="87.5" max="108.0" step="0.1" value="88.0" class="w-full cyber-slider">
                            <div class="flex justify-between text-[11px] font-mono-code text-slate-500 mt-1">
                                <span>87.5 MHz</span><span>98.0 MHz</span><span>108.0 MHz</span>
                            </div>
                        </div>
                    </div>
                `;

                const canvas = root.querySelector('#fmWaveCanvas');
                const slider = root.querySelector('#fmSlider');
                const readout = root.querySelector('#fmReadout');
                const badge = root.querySelector('#fmSignalBadge');
                const lockBar = root.querySelector('#fmLockBar');
                let audioStarted = false;

                slider.addEventListener('input', () => {
                    if (!audioStarted) { startRadioAudio(); audioStarted = true; }
                    currentFreq = parseFloat(slider.value);
                    readout.textContent = `${currentFreq.toFixed(1)} MHz`;
                    const diff = Math.abs(currentFreq - targetFreq);
                    const clarity = Math.max(0, 1 - diff / 3.5); // 0 ~ 1

                    if (noiseGain && toneGain && AudioEngine.ctx) {
                        noiseGain.gain.setTargetAtTime((1 - clarity) * 0.06, AudioEngine.ctx.currentTime, 0.05);
                        toneGain.gain.setTargetAtTime(clarity * 0.08, AudioEngine.ctx.currentTime, 0.05);
                    }

                    if (diff <= 0.35) {
                        badge.textContent = '信号清晰！保持锁定';
                        badge.className = 'text-xs px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold';
                        readout.className = 'text-2xl font-mono-code font-black text-emerald-400';
                    } else if (diff <= 1.8) {
                        badge.textContent = '微弱电台声...';
                        badge.className = 'text-xs px-2 py-0.5 rounded bg-amber-500/20 text-amber-300';
                        readout.className = 'text-2xl font-mono-code font-black text-amber-400';
                    } else {
                        badge.textContent = '强干扰噪点';
                        badge.className = 'text-xs px-2 py-0.5 rounded bg-rose-500/20 text-rose-300';
                        readout.className = 'text-2xl font-mono-code font-black text-slate-300';
                    }
                });

                let phase = 0;
                function drawLoop() {
                    const W = canvas.width = canvas.clientWidth || 360;
                    const H = canvas.height = 96;
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, W, H);

                    const diff = Math.abs(currentFreq - targetFreq);
                    const clarity = Math.max(0, 1 - diff / 3.5);
                    phase += 0.14;

                    ctx.strokeStyle = diff <= 0.35 ? '#34d399' : '#38bdf8';
                    ctx.lineWidth = 2.5;
                    ctx.beginPath();
                    for (let x = 0; x < W; x += 3) {
                        const cleanY = Math.sin(x * 0.05 + phase) * 24 * (0.3 + clarity * 0.7);
                        const noiseY = (Math.random() - 0.5) * 44 * (1 - clarity);
                        const y = H / 2 + cleanY + noiseY;
                        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
                    }
                    ctx.stroke();

                    if (diff <= 0.35 && !State.isStageSolved) {
                        holdFrames++;
                        lockBar.style.width = `${Math.min(100, (holdFrames / 36) * 100)}%`;
                        if (holdFrames >= 36) {
                            completeCurrentChallenge(`成功锁定 ${targetFreq.toFixed(1)} MHz 隐藏电台频率！`);
                        }
                    } else {
                        holdFrames = Math.max(0, holdFrames - 2);
                        lockBar.style.width = `${(holdFrames / 36) * 100}%`;
                    }
                    rafId = requestAnimationFrame(drawLoop);
                }
                drawLoop();

                return () => {
                    cancelAnimationFrame(rafId);
                    AudioEngine.stopAllContinuous();
                };
            }
        },

        // ------------------------------------------------------------------------
        // #02 相机手动对焦 (Optical Focus)
        // ------------------------------------------------------------------------
        {
            id: 2, icon: '📷', cat: '物理光学', title: '相机手动对焦 (Optical Focus)',
            desc: '转动镜头对焦环滑块，调节焦距使画面中的神秘动物达到最清晰锐利状态后点击快门。',
            antiBot: '基于人类视觉锐度判断，防止直接读取明文标签绕过',
            mount(root) {
                const subjects = [
                    { emoji: '🦊', name: '赤狐' }, { emoji: '🦉', name: '猫头鹰' },
                    { emoji: '🐙', name: '章鱼' }, { emoji: '🦩', name: '火烈鸟' }, { emoji: '🦔', name: '小刺猬' }
                ];
                const pick = subjects[Math.floor(Math.random() * subjects.length)];
                const idealFocus = Math.floor(20 + Math.random() * 60); // 20 ~ 80

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="relative w-56 h-56 rounded-full border-4 border-slate-700 bg-gradient-to-br from-indigo-950 via-slate-900 to-emerald-950 flex items-center justify-center overflow-hidden shadow-2xl">
                            <!-- 相机取景器十字框 -->
                            <div class="absolute inset-6 border border-emerald-400/40 rounded-lg pointer-events-none"></div>
                            <div class="absolute top-3 text-[10px] font-mono-code text-emerald-400/80">AF-M // f/1.4</div>
                            <div id="lensSubject" class="text-8xl transition-all duration-75 select-none" style="filter: blur(18px); transform: scale(1.25);">
                                ${pick.emoji}
                            </div>
                        </div>
                        <div class="w-full">
                            <div class="flex justify-between text-xs text-slate-400 mb-1">
                                <span>近焦 0.2m</span>
                                <span id="focusMeter" class="font-mono-code text-indigo-300">对焦环: 0%</span>
                                <span>无穷远 ∞</span>
                            </div>
                            <input id="focusSlider" type="range" min="0" max="100" value="0" class="w-full cyber-slider">
                        </div>
                        <button id="shutterBtn" class="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm shadow-lg transition active:scale-95">
                            📸 按下快门拍摄
                        </button>
                    </div>
                `;

                const slider = root.querySelector('#focusSlider');
                const subj = root.querySelector('#lensSubject');
                const meter = root.querySelector('#focusMeter');
                const btn = root.querySelector('#shutterBtn');

                function updateLens() {
                    const val = Number(slider.value);
                    meter.textContent = `对焦环: ${val}%`;
                    const dist = Math.abs(val - idealFocus);
                    const blurPx = (dist * 0.34).toFixed(1);
                    const scale = (1 + dist * 0.004).toFixed(3);
                    subj.style.filter = `blur(${blurPx}px)`;
                    subj.style.transform = `scale(${scale})`;
                }
                slider.addEventListener('input', () => { AudioEngine.click(); updateLens(); });
                updateLens();

                btn.addEventListener('click', () => {
                    const val = Number(slider.value);
                    const err = Math.abs(val - idealFocus);
                    if (err <= 5) {
                        subj.style.filter = 'blur(0px)';
                        completeCurrentChallenge(`完美合焦！成功拍摄到清晰的「${pick.name}」（误差 ${err}%）。`);
                    } else {
                        AudioEngine.error();
                        shakeStage();
                        setStatus('error', `画面依然模糊（偏差 ${err}%），请继续微调对焦环！`);
                    }
                });
            }
        },

        // ------------------------------------------------------------------------
        // #03 打地鼠防脚本 (Reflex Whack)
        // ------------------------------------------------------------------------
        {
            id: 3, icon: '🔨', cat: '微操反应', title: '打地鼠防脚本 (Reflex Whack)',
            desc: '击中 5 只绿色真地鼠（🐹）！切勿误击红色带天线的机器人诱饵（🤖），误击会扣分。',
            antiBot: '人类反应延迟窗口 (220ms~900ms) + 负向诱饵抑制控制',
            mount(root) {
                let score = 0;
                let activeIdx = -1;
                let isRobot = false;
                let timer = null;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="flex justify-between w-full text-xs font-bold px-2">
                            <span class="text-emerald-400">🐹 有效命中: <strong id="whackScore" class="text-base">0</strong> / 5</span>
                            <span class="text-rose-400">🤖 误击机器人将重置进度</span>
                        </div>
                        <div id="moleGrid" class="grid grid-cols-3 gap-3 w-full">
                            ${Array.from({ length: 9 }, (_, i) => `
                                <button data-idx="${i}" class="mole-hole h-20 rounded-2xl bg-slate-900 border-2 border-slate-800 flex items-center justify-center text-3xl shadow-inner transition-all active:scale-90">
                                    🕳️
                                </button>
                            `).join('')}
                        </div>
                    </div>
                `;

                const holes = root.querySelectorAll('.mole-hole');
                const scoreEl = root.querySelector('#whackScore');

                function spawnNext() {
                    if (State.isStageSolved) return;
                    holes.forEach(h => {
                        h.textContent = '🕳️';
                        h.className = 'mole-hole h-20 rounded-2xl bg-slate-900 border-2 border-slate-800 flex items-center justify-center text-3xl shadow-inner transition-all active:scale-90';
                    });

                    activeIdx = Math.floor(Math.random() * 9);
                    isRobot = Math.random() < 0.35; // 35% 概率出现诱饵机器人
                    const targetHole = holes[activeIdx];
                    if (isRobot) {
                        targetHole.textContent = '🤖';
                        targetHole.classList.add('bg-rose-950/60', 'border-rose-500/70');
                    } else {
                        targetHole.textContent = '🐹';
                        targetHole.classList.add('bg-emerald-950/60', 'border-emerald-500/70');
                    }

                    timer = setTimeout(spawnNext, 780 + Math.random() * 320);
                }

                holes.forEach(hole => {
                    hole.addEventListener('click', () => {
                        const idx = Number(hole.dataset.idx);
                        if (idx !== activeIdx) return;
                        clearTimeout(timer);
                        if (isRobot) {
                            AudioEngine.error();
                            shakeStage();
                            score = 0;
                            scoreEl.textContent = score;
                            setStatus('error', '误击了机器人诱饵！计数已归零，请保持冷静。');
                        } else {
                            AudioEngine.beep(720, 'sine', 0.09, 0.14);
                            score++;
                            scoreEl.textContent = score;
                            setStatus('active', `漂亮！已捕获 ${score}/5 只真地鼠`);
                            if (score >= 5) {
                                completeCurrentChallenge('手速与判断力俱佳，零误伤完成 5 次精准捕获！');
                                return;
                            }
                        }
                        activeIdx = -1;
                        setTimeout(spawnNext, 260);
                    });
                });

                spawnNext();
                return () => clearTimeout(timer);
            }
        },

        // ------------------------------------------------------------------------
        // #04 色彩渐变拼图 (Hue Gradient)
        // ------------------------------------------------------------------------
        {
            id: 4, icon: '🎨', cat: '物理光学', title: '色彩渐变拼图 (Hue Gradient)',
            desc: '左右两端色块已锁定，点击交换中间 4 个打乱的色块，还原出丝滑的色相渐变过渡。',
            antiBot: '考察人类视觉色彩辨识（Delta-E 色差敏感度）',
            mount(root) {
                const startHue = Math.floor(Math.random() * 360);
                const step = 22;
                const allColors = Array.from({ length: 6 }, (_, i) => `hsl(${(startHue + i * step) % 360}, 82%, 58%)`);
                const targetMid = allColors.slice(1, 5);
                let currentMid = [...targetMid].sort(() => Math.random() - 0.5);
                // 确保初始不是已排好序的
                if (currentMid.join(',') === targetMid.join(',')) currentMid.reverse();
                let selectedIdx = null;

                root.innerHTML = `
                    <div class="w-full max-w-md flex flex-col items-center gap-5">
                        <p class="text-xs text-slate-400">操作提示：依次点击任意两个中间色块即可互换位置</p>
                        <div id="hueRow" class="grid grid-cols-6 gap-2 w-full h-28"></div>
                    </div>
                `;
                const row = root.querySelector('#hueRow');

                function render() {
                    row.innerHTML = '';
                    // 左端固定
                    const left = document.createElement('div');
                    left.className = 'rounded-2xl border-2 border-white/40 flex items-end justify-center pb-2 text-[10px] font-bold text-white shadow-lg';
                    left.style.background = allColors[0];
                    left.textContent = '🔒 起点';
                    row.appendChild(left);

                    // 中间 4 块可交换
                    currentMid.forEach((col, idx) => {
                        const tile = document.createElement('button');
                        const isSel = selectedIdx === idx;
                        tile.className = `rounded-2xl transition-all cursor-pointer shadow-md flex items-center justify-center text-white font-bold ${isSel ? 'ring-4 ring-white scale-105 z-10' : 'hover:scale-102'}`;
                        tile.style.background = col;
                        tile.textContent = isSel ? '⇄' : '';
                        tile.addEventListener('click', () => {
                            AudioEngine.click();
                            if (selectedIdx === null) {
                                selectedIdx = idx;
                                render();
                            } else if (selectedIdx === idx) {
                                selectedIdx = null;
                                render();
                            } else {
                                [currentMid[selectedIdx], currentMid[idx]] = [currentMid[idx], currentMid[selectedIdx]];
                                selectedIdx = null;
                                render();
                                if (currentMid.join(',') === targetMid.join(',')) {
                                    completeCurrentChallenge('色相过渡丝滑完美，视觉色感超越 95% 碳基人类！');
                                }
                            }
                        });
                        row.appendChild(tile);
                    });

                    // 右端固定
                    const right = document.createElement('div');
                    right.className = 'rounded-2xl border-2 border-white/40 flex items-end justify-center pb-2 text-[10px] font-bold text-white shadow-lg';
                    right.style.background = allColors[5];
                    right.textContent = '🔒 终点';
                    row.appendChild(right);
                }
                render();
            }
        },

        // ------------------------------------------------------------------------
        // #05 激光镜面反射 (Laser Mirror)
        // ------------------------------------------------------------------------
        {
            id: 5, icon: '🔦', cat: '物理光学', title: '激光镜面反射 (Laser Mirror)',
            desc: '点击网格中的蓝框反射镜改变倾斜角度（/ 或 \\），引导红色激光绕过障碍物击中绿色接收器。',
            antiBot: '空间光路追踪与多步因果路径规划验证',
            mount(root) {
                // 4x4 网格光路解谜：起点 (0,0) 向右射出，终点 (3,3)
                // 预设一条必定有解的反射路径：(0,0)->(0,2)向下->(2,2)向右->(2,3)向下->(3,3)
                const size = 4;
                // mirrorState: 0=空, 1='/' , 2='\' , 9=障碍物
                const grid = [
                    [0, 0, 1, 9],
                    [0, 9, 0, 0],
                    [0, 0, 1, 1],
                    [9, 0, 0, 0]
                ];
                // 打乱三个关键镜子的初始方向
                const mirrors = [[0, 2], [2, 2], [2, 3]];
                mirrors.forEach(([r, c]) => { grid[r][c] = Math.random() > 0.5 ? 1 : 2; });
                // 确保初始未通关
                if (grid[0][2] === 2 && grid[2][2] === 2 && grid[2][3] === 2) grid[0][2] = 1;

                root.innerHTML = `
                    <div class="flex flex-col items-center gap-3 w-full">
                        <div class="relative bg-slate-950 p-3 rounded-2xl border border-slate-800 shadow-inner">
                            <canvas id="laserCanvas" width="280" height="280" class="block cursor-pointer rounded-xl"></canvas>
                        </div>
                        <p class="text-xs text-slate-400">点击带青色边框的镜面即可切换 45° 反射方向</p>
                    </div>
                `;
                const canvas = root.querySelector('#laserCanvas');
                const cell = 70;

                function traceAndDraw() {
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, 280, 280);

                    // 绘制网格与元件
                    for (let r = 0; r < size; r++) {
                        for (let c = 0; c < size; c++) {
                            const x = c * cell, y = r * cell;
                            ctx.strokeStyle = '#1e293b';
                            ctx.lineWidth = 1;
                            ctx.strokeRect(x, y, cell, cell);

                            const val = grid[r][c];
                            if (val === 9) {
                                ctx.fillStyle = '#334155';
                                ctx.fillRect(x + 12, y + 12, cell - 24, cell - 24);
                                ctx.fillStyle = '#94a3b8';
                                ctx.font = '18px sans-serif';
                                ctx.textAlign = 'center';
                                ctx.textBaseline = 'middle';
                                ctx.fillText('🧱', x + cell / 2, y + cell / 2);
                            } else if (val === 1 || val === 2) {
                                ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
                                ctx.strokeRect(x + 8, y + 8, cell - 16, cell - 16);
                                ctx.strokeStyle = '#38bdf8';
                                ctx.lineWidth = 4;
                                ctx.beginPath();
                                if (val === 1) { // '/'
                                    ctx.moveTo(x + 16, y + cell - 16);
                                    ctx.lineTo(x + cell - 16, y + 16);
                                } else { // '\'
                                    ctx.moveTo(x + 16, y + 16);
                                    ctx.lineTo(x + cell - 16, y + cell - 16);
                                }
                                ctx.stroke();
                            }
                        }
                    }

                    // 激光发射器 (0,0)
                    ctx.fillStyle = '#f43f5e';
                    ctx.beginPath(); ctx.arc(14, cell / 2, 10, 0, Math.PI * 2); ctx.fill();

                    // 目标接收器 (3,3)
                    ctx.fillStyle = '#10b981';
                    ctx.beginPath(); ctx.arc(3 * cell + cell / 2, 3 * cell + cell / 2, 15, 0, Math.PI * 2); ctx.fill();
                    ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText('靶心', 3 * cell + cell / 2, 3 * cell + cell / 2);

                    // 追踪光路：dir 0=右, 1=下, 2=左, 3=上
                    let r = 0, c = 0, dir = 0;
                    const pts = [{ x: 14, y: cell / 2 }];
                    let hitTarget = false;

                    for (let step = 0; step < 20; step++) {
                        const cx = c * cell + cell / 2;
                        const cy = r * cell + cell / 2;
                        pts.push({ x: cx, y: cy });

                        if (r === 3 && c === 3) { hitTarget = true; break; }
                        const cellVal = grid[r][c];
                        if (cellVal === 9) break;
                        if (cellVal === 1) { // '/'
                            dir = [3, 2, 1, 0][dir];
                        } else if (cellVal === 2) { // '\'
                            dir = [1, 0, 3, 2][dir];
                        }

                        const nr = r + [0, 1, 0, -1][dir];
                        const nc = c + [1, 0, -1, 0][dir];
                        if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
                            // 射出边界
                            pts.push({
                                x: cx + [cell / 2, 0, -cell / 2, 0][dir],
                                y: cy + [0, cell / 2, 0, -cell / 2][dir]
                            });
                            break;
                        }
                        r = nr; c = nc;
                    }

                    // 绘制发光红色激光束
                    ctx.strokeStyle = '#fb7185';
                    ctx.lineWidth = 3.5;
                    ctx.shadowColor = '#f43f5e';
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
                    ctx.stroke();
                    ctx.shadowBlur = 0;

                    if (hitTarget) {
                        setTimeout(() => completeCurrentChallenge('激光经 3 次镜面折射精准命中目标靶心！'), 250);
                    }
                }

                canvas.addEventListener('click', e => {
                    if (State.isStageSolved) return;
                    const rect = canvas.getBoundingClientRect();
                    const c = Math.floor(((e.clientX - rect.left) / rect.width) * size);
                    const r = Math.floor(((e.clientY - rect.top) / rect.height) * size);
                    if (grid[r] && (grid[r][c] === 1 || grid[r][c] === 2)) {
                        AudioEngine.click();
                        grid[r][c] = grid[r][c] === 1 ? 2 : 1;
                        traceAndDraw();
                    }
                });

                traceAndDraw();
            }
        },

        // ------------------------------------------------------------------------
        // #06 手绘一笔画圆 (Human Circle - 反脚本完美度检测!)
        // ------------------------------------------------------------------------
        {
            id: 6, icon: '⭕', cat: '微操反应', title: '手绘一笔画圆 (Human Circle)',
            desc: '在画布上随手画一个闭合的圆圈。注意：人类手绘存在自然抖动，数学上过于完美的正圆会被判为脚本！',
            antiBot: '圆度方差 + 人类生物肌电微颤熵值双向校验',
            mount(root) {
                root.innerHTML = `
                    <div class="flex flex-col items-center gap-3 w-full">
                        <div class="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 touch-none-zone">
                            <canvas id="circleCanvas" width="300" height="250" class="block cursor-crosshair"></canvas>
                            <div class="absolute top-2 left-3 text-[11px] text-slate-500 pointer-events-none">请围绕中心白点画一圈</div>
                        </div>
                        <div id="circleStats" class="text-xs font-mono-code text-slate-400">圆度匹配: --% | 生物自然度: --%</div>
                    </div>
                `;
                const canvas = root.querySelector('#circleCanvas');
                const statsEl = root.querySelector('#circleStats');
                const ctx = canvas.getContext('2d');
                let pts = [];
                let drawing = false;

                function drawGuide() {
                    ctx.clearRect(0, 0, 300, 250);
                    ctx.fillStyle = '#475569';
                    ctx.beginPath(); ctx.arc(150, 125, 4, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = 'rgba(99, 102, 241, 0.2)';
                    ctx.setLineDash([5, 5]);
                    ctx.beginPath(); ctx.arc(150, 125, 75, 0, Math.PI * 2); ctx.stroke();
                    ctx.setLineDash([]);
                }
                drawGuide();

                function getPos(e) {
                    const rect = canvas.getBoundingClientRect();
                    const cx = e.touches ? e.touches[0].clientX : e.clientX;
                    const cy = e.touches ? e.touches[0].clientY : e.clientY;
                    return { x: ((cx - rect.left) / rect.width) * 300, y: ((cy - rect.top) / rect.height) * 250 };
                }

                function start(e) {
                    if (State.isStageSolved) return;
                    drawing = true;
                    pts = [getPos(e)];
                    drawGuide();
                }

                function move(e) {
                    if (!drawing) return;
                    const p = getPos(e);
                    pts.push(p);
                    ctx.strokeStyle = '#38bdf8';
                    ctx.lineWidth = 3.5;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    const prev = pts[pts.length - 2];
                    ctx.moveTo(prev.x, prev.y);
                    ctx.lineTo(p.x, p.y);
                    ctx.stroke();
                }

                function end() {
                    if (!drawing) return;
                    drawing = false;
                    if (pts.length < 20) {
                        setStatus('error', '笔画太短，请完整画一个圆圈！');
                        return;
                    }
                    // 计算重心与平均半径
                    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
                    const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
                    const radii = pts.map(p => Math.hypot(p.x - cx, p.y - cy));
                    const avgR = radii.reduce((s, r) => s + r, 0) / radii.length;
                    const stdDev = Math.sqrt(radii.reduce((s, r) => s + Math.pow(r - avgR, 2), 0) / radii.length);
                    const closeGap = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);

                    const roundness = Math.max(0, Math.min(100, Math.round(100 - (stdDev / avgR) * 180)));
                    statsEl.textContent = `圆度匹配: ${roundness}% | 首尾闭合差: ${Math.round(closeGap)}px`;

                    if (avgR < 28) {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', '画的圈太小啦，请画大一点！');
                    } else if (closeGap > 55) {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', '圆圈未闭合，请让终点靠近起点！');
                    } else if (stdDev < 0.8) {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', '警告：轨迹呈现绝对几何正圆，疑似脚本生成！');
                    } else if (roundness >= 68) {
                        completeCurrentChallenge(`手绘圆度 ${roundness}%，检测到自然肌肉微颤特征，确认为真人！`);
                    } else {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', `圆度仅 ${roundness}%（需 ≥68%），再画圆润一点试试！`);
                    }
                }

                canvas.addEventListener('mousedown', start);
                window.addEventListener('mousemove', move);
                window.addEventListener('mouseup', end);
                canvas.addEventListener('touchstart', e => { e.preventDefault(); start(e); }, { passive: false });
                window.addEventListener('touchmove', move, { passive: true });
                window.addEventListener('touchend', end);

                return () => {
                    window.removeEventListener('mousemove', move);
                    window.removeEventListener('mouseup', end);
                    window.removeEventListener('touchmove', move);
                    window.removeEventListener('touchend', end);
                };
            }
        },

        // ------------------------------------------------------------------------
        // #07 化学酸碱中和 (pH Titration)
        // ------------------------------------------------------------------------
        {
            id: 7, icon: '🧪', cat: '逻辑认知', title: '化学酸碱中和 (pH Titration)',
            desc: '滴加盐酸 (HCl) 或氢氧化钠 (NaOH)，将烧杯内溶液 pH 值精准中和至 7.0 ± 0.2（翠绿色中性）。',
            antiBot: '非确定性滴定增量反馈调节测试',
            mount(root) {
                let ph = +(Math.random() > 0.5 ? (2.2 + Math.random() * 2.3) : (9.8 + Math.random() * 2.5)).toFixed(1);

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="flex items-center gap-6">
                            <!-- 烧杯视觉 -->
                            <div class="relative w-28 h-36 border-x-4 border-b-4 border-slate-400/70 rounded-b-2xl flex items-end overflow-hidden bg-slate-900/60 shadow-inner">
                                <div id="beakerLiquid" class="w-full h-24 transition-all duration-300 flex items-center justify-center font-mono-code font-black text-white text-lg shadow-inner">
                                    7.0
                                </div>
                            </div>
                            <div class="flex flex-col gap-1.5 text-xs">
                                <span class="text-slate-400">当前酸碱度</span>
                                <span id="phBigNum" class="text-3xl font-mono-code font-black text-white">${ph.toFixed(1)}</span>
                                <span id="phStateTag" class="px-2 py-0.5 rounded font-semibold w-fit">强酸性</span>
                            </div>
                        </div>

                        <div class="grid grid-cols-2 gap-3 w-full">
                            <button id="addAcidBtn" class="p-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-200 font-bold text-xs sm:text-sm transition active:scale-95">
                                💧 滴入稀盐酸 (-pH)
                            </button>
                            <button id="addBaseBtn" class="p-3 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/50 text-indigo-200 font-bold text-xs sm:text-sm transition active:scale-95">
                                💧 滴入烧碱液 (+pH)
                            </button>
                        </div>
                    </div>
                `;

                const liquid = root.querySelector('#beakerLiquid');
                const bigNum = root.querySelector('#phBigNum');
                const tag = root.querySelector('#phStateTag');

                function updateBeaker() {
                    bigNum.textContent = ph.toFixed(1);
                    liquid.textContent = `pH ${ph.toFixed(1)}`;
                    if (Math.abs(ph - 7.0) <= 0.2) {
                        liquid.style.background = '#10b981';
                        tag.textContent = '✓ 中性平衡';
                        tag.className = 'px-2 py-0.5 rounded font-bold bg-emerald-500/20 text-emerald-300 w-fit';
                        setTimeout(() => completeCurrentChallenge(`精准滴定至 pH ${ph.toFixed(1)}，溶液呈完美中性翠绿色！`), 280);
                    } else if (ph < 6.8) {
                        liquid.style.background = ph < 4.5 ? '#e11d48' : '#f59e0b';
                        tag.textContent = ph < 4.5 ? '强酸性 (偏红)' : '弱酸性 (偏黄)';
                        tag.className = 'px-2 py-0.5 rounded font-semibold bg-rose-500/20 text-rose-300 w-fit';
                    } else {
                        liquid.style.background = ph > 9.5 ? '#6366f1' : '#06b6d4';
                        tag.textContent = ph > 9.5 ? '强碱性 (深蓝)' : '弱碱性 (青蓝)';
                        tag.className = 'px-2 py-0.5 rounded font-semibold bg-indigo-500/20 text-indigo-300 w-fit';
                    }
                }

                root.querySelector('#addAcidBtn').addEventListener('click', () => {
                    if (State.isStageSolved) return;
                    AudioEngine.beep(480, 'sine', 0.08, 0.1);
                    const delta = +(0.3 + Math.random() * 0.6).toFixed(1);
                    ph = Math.max(1.0, +(ph - delta).toFixed(1));
                    updateBeaker();
                });

                root.querySelector('#addBaseBtn').addEventListener('click', () => {
                    if (State.isStageSolved) return;
                    AudioEngine.beep(580, 'sine', 0.08, 0.1);
                    const delta = +(0.3 + Math.random() * 0.6).toFixed(1);
                    ph = Math.min(13.5, +(ph + delta).toFixed(1));
                    updateBeaker();
                });

                updateBeaker();
            }
        },

        // ------------------------------------------------------------------------
        // #08 时间感知盲测 (Chrono Sense)
        // ------------------------------------------------------------------------
        {
            id: 8, icon: '⏱️', cat: '声学节奏', title: '时间感知盲测 (Chrono Sense)',
            desc: '按住下方蓄力按钮，在心中默数整整 3.00 秒后松开（误差在 ±0.35 秒内通过）。',
            antiBot: '人类内部生物钟心理时间估计验证',
            mount(root) {
                let pressStart = 0;
                let holding = false;

                root.innerHTML = `
                    <div class="flex flex-col items-center gap-5 w-full max-w-sm text-center">
                        <div class="w-32 h-32 rounded-full border-4 border-indigo-500/40 bg-slate-900 flex flex-col items-center justify-center shadow-xl">
                            <span class="text-xs text-slate-400">目标时长</span>
                            <span class="text-3xl font-mono-code font-black text-indigo-400">3.00s</span>
                            <span id="chronoResult" class="text-xs font-mono-code text-slate-500 mt-1">盲测中...</span>
                        </div>
                        <button id="holdTimeBtn" class="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white font-extrabold text-base shadow-lg transition active:scale-95 touch-none-zone">
                            👇 按住不放，默数 3 秒后松开
                        </button>
                    </div>
                `;

                const btn = root.querySelector('#holdTimeBtn');
                const resEl = root.querySelector('#chronoResult');

                function onDown(e) {
                    e.preventDefault();
                    if (State.isStageSolved || holding) return;
                    holding = true;
                    pressStart = performance.now();
                    AudioEngine.beep(440, 'sine', 0.1, 0.1);
                    resEl.textContent = '⏱️ 计时中（自己默数）...';
                    resEl.className = 'text-xs font-mono-code text-amber-400 mt-1 animate-pulse';
                    btn.textContent = '🔥 正在蓄力... 到 3.00s 请松手！';
                }

                function onUp() {
                    if (!holding) return;
                    holding = false;
                    const dur = (performance.now() - pressStart) / 1000;
                    const diff = Math.abs(dur - 3.0);
                    resEl.classList.remove('animate-pulse');
                    resEl.textContent = `实测: ${dur.toFixed(2)}s`;
                    btn.textContent = '👇 按住不放，默数 3 秒后松开';

                    if (diff <= 0.35) {
                        resEl.className = 'text-xs font-mono-code text-emerald-400 font-bold mt-1';
                        completeCurrentChallenge(`人体生物钟惊人！实测 ${dur.toFixed(2)} 秒（误差仅 ${diff.toFixed(2)}s）。`);
                    } else {
                        AudioEngine.error();
                        shakeStage();
                        resEl.className = 'text-xs font-mono-code text-rose-400 font-bold mt-1';
                        setStatus('error', `实测 ${dur.toFixed(2)} 秒（${dur < 3 ? '松太早了' : '按太久了'}），请再试一次！`);
                    }
                }

                btn.addEventListener('mousedown', onDown);
                window.addEventListener('mouseup', onUp);
                btn.addEventListener('touchstart', onDown, { passive: false });
                window.addEventListener('touchend', onUp);

                return () => {
                    window.removeEventListener('mouseup', onUp);
                    window.removeEventListener('touchend', onUp);
                };
            }
        },

        // ------------------------------------------------------------------------
        // #09 摩斯电码拍发 (Morse Tapper)
        // ------------------------------------------------------------------------
        {
            id: 9, icon: '📡', cat: '声学节奏', title: '摩斯电码拍发 (Morse Tapper)',
            desc: '根据下方电报码序列，短按电键（<220ms）输入“·”，长按电键（≥220ms）输入“—”。',
            antiBot: '按键按压时值脉冲宽度调制 (PWM) 节奏识别',
            mount(root) {
                const targetSeq = Array.from({ length: 4 }, () => (Math.random() > 0.5 ? '·' : '—'));
                let userSeq = [];
                let downAt = 0;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="bg-slate-900 border border-slate-700 rounded-2xl p-4 w-full text-center">
                            <div class="text-xs text-slate-400 mb-2">目标电报序列（共 4 码）</div>
                            <div id="morseSlots" class="flex justify-center gap-3"></div>
                        </div>
                        <button id="telegraphKey" class="w-44 h-20 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-lg shadow-xl border-b-4 border-amber-700 active:translate-y-1 active:border-b-0 transition touch-none-zone">
                            ⚡ 拍发电键
                        </button>
                        <p class="text-[11px] text-slate-400">轻点一下 = 短划 (·) ｜ 按住停顿一下 = 长划 (—)</p>
                    </div>
                `;

                const slotsEl = root.querySelector('#morseSlots');
                const keyBtn = root.querySelector('#telegraphKey');

                function renderSlots() {
                    slotsEl.innerHTML = targetSeq.map((sym, i) => {
                        const done = i < userSeq.length;
                        return `<div class="w-12 h-14 rounded-xl border-2 flex items-center justify-center text-2xl font-black transition-all ${done ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-slate-950 border-slate-700 text-white'}">${sym}</div>`;
                    }).join('');
                }
                renderSlots();

                function pressStart(e) {
                    e.preventDefault();
                    if (State.isStageSolved || downAt) return;
                    downAt = performance.now();
                    AudioEngine.beep(680, 'sine', 0.25, 0.12);
                }

                function pressEnd() {
                    if (!downAt) return;
                    const dur = performance.now() - downAt;
                    downAt = 0;
                    const inputSym = dur >= 220 ? '—' : '·';
                    const expected = targetSeq[userSeq.length];

                    if (inputSym === expected) {
                        userSeq.push(inputSym);
                        renderSlots();
                        setStatus('active', `输入「${inputSym}」(${Math.round(dur)}ms) 正确！`);
                        if (userSeq.length === targetSeq.length) {
                            completeCurrentChallenge(`4 位摩斯电码「${targetSeq.join(' ')}」拍发完美无误！`);
                        }
                    } else {
                        AudioEngine.error();
                        shakeStage();
                        userSeq = [];
                        renderSlots();
                        setStatus('error', `节奏错误！需要「${expected}」，你拍出了「${inputSym}」(${Math.round(dur)}ms)`);
                    }
                }

                keyBtn.addEventListener('mousedown', pressStart);
                window.addEventListener('mouseup', pressEnd);
                keyBtn.addEventListener('touchstart', pressStart, { passive: false });
                window.addEventListener('touchend', pressEnd);

                return () => {
                    window.removeEventListener('mouseup', pressEnd);
                    window.removeEventListener('touchend', pressEnd);
                };
            }
        },

        // ------------------------------------------------------------------------
        // #10 视错觉透视对齐 (3D Perspective)
        // ------------------------------------------------------------------------
        {
            id: 10, icon: '🧊', cat: '物理光学', title: '视错觉透视对齐 (3D Perspective)',
            desc: '拖动视角旋转滑块，在特定三维观测角下，散落的星光粒子会汇聚成一颗完整的五角星！',
            antiBot: '三维空间投影收敛与格式塔视觉完形识别',
            mount(root) {
                const targetAngle = Math.floor(35 + Math.random() * 290); // 35 ~ 325 deg
                // 生成五角星 2D 轮廓点，并为每个点分配随机 Z 深度
                const starPts = [];
                for (let i = 0; i < 40; i++) {
                    const t = (i / 40) * Math.PI * 2;
                    const r = i % 2 === 0 ? 75 : 32;
                    const x = Math.cos(t - Math.PI / 2) * r;
                    const y = Math.sin(t - Math.PI / 2) * r;
                    const z = (Math.random() - 0.5) * 180;
                    starPts.push({ x, y, z });
                }

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <canvas id="perspCanvas" width="280" height="220" class="rounded-2xl bg-slate-950 border border-slate-800 block"></canvas>
                        <div class="w-full">
                            <input id="perspSlider" type="range" min="0" max="360" value="0" class="w-full cyber-slider">
                            <div class="flex justify-between text-[11px] text-slate-400 mt-1">
                                <span>0°</span><span>拖动旋转观测视角</span><span>360°</span>
                            </div>
                        </div>
                    </div>
                `;
                const canvas = root.querySelector('#perspCanvas');
                const slider = root.querySelector('#perspSlider');

                function render(deg) {
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, 280, 220);
                    const deltaRad = ((deg - targetAngle) * Math.PI) / 180;
                    const diffDeg = Math.min(Math.abs(deg - targetAngle), 360 - Math.abs(deg - targetAngle));

                    const proj = starPts.map(p => {
                        // 绕 Y 轴旋转 Z 深度
                        const rx = p.x * Math.cos(deltaRad) + p.z * Math.sin(deltaRad);
                        return { sx: 140 + rx, sy: 110 + p.y };
                    });

                    // 连线提示
                    ctx.strokeStyle = diffDeg < 12 ? 'rgba(52, 211, 153, 0.7)' : 'rgba(99, 102, 241, 0.25)';
                    ctx.lineWidth = 1.5;
                    ctx.beginPath();
                    proj.forEach((p, i) => i === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy));
                    ctx.closePath();
                    ctx.stroke();

                    proj.forEach(p => {
                        ctx.fillStyle = diffDeg < 12 ? '#34d399' : '#38bdf8';
                        ctx.beginPath();
                        ctx.arc(p.sx, p.sy, 3.2, 0, Math.PI * 2);
                        ctx.fill();
                    });

                    if (diffDeg <= 6 && !State.isStageSolved) {
                        completeCurrentChallenge('成功找到隐藏三维透视焦点，散落星尘汇聚成五角星！');
                    }
                }

                slider.addEventListener('input', () => render(Number(slider.value)));
                render(0);
            }
        },

        // ------------------------------------------------------------------------
        // #11 重力迷宫滚珠 (Gravity Tilt)
        // ------------------------------------------------------------------------
        {
            id: 11, icon: '🔮', cat: '物理光学', title: '重力迷宫滚珠 (Gravity Tilt)',
            desc: '拖动倾斜角滑块控制桌面重力，引导发光钢珠绕过红色黑洞陷阱，滚入绿色终点洞！',
            antiBot: '连续惯性动力学控制与提前减速预判',
            mount(root) {
                let ball = { x: 40, y: 110, vx: 0, vy: 0 };
                let tiltX = 0; // -1 ~ 1
                let rafId = null;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-3">
                        <canvas id="tiltCanvas" width="320" height="200" class="rounded-2xl bg-slate-950 border border-slate-800 block"></canvas>
                        <div class="w-full">
                            <input id="tiltSlider" type="range" min="-100" max="100" value="0" class="w-full cyber-slider">
                            <div class="flex justify-between text-[11px] text-slate-400 mt-1">
                                <span>↙ 向左倾斜</span><span id="tiltValText">水平 0°</span><span>向右倾斜 ↘</span>
                            </div>
                        </div>
                    </div>
                `;
                const canvas = root.querySelector('#tiltCanvas');
                const slider = root.querySelector('#tiltSlider');
                const tiltTxt = root.querySelector('#tiltValText');

                // 上下交错黑洞陷阱
                const holes = [
                    { x: 115, y: 78, r: 16 },
                    { x: 195, y: 132, r: 16 }
                ];
                const goal = { x: 280, y: 100, r: 16 };

                slider.addEventListener('input', () => {
                    tiltX = Number(slider.value) / 100;
                    tiltTxt.textContent = `倾角 ${(tiltX * 15).toFixed(1)}°`;
                });

                function resetBall() {
                    ball = { x: 36, y: 100, vx: 0, vy: 0 };
                    slider.value = 0;
                    tiltX = 0;
                    tiltTxt.textContent = '水平 0°';
                }

                function step() {
                    if (State.isStageSolved) return;
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, 320, 200);

                    // 物理速度更新（水平受倾角控制，垂直带轻微正弦波导向）
                    ball.vx = ball.vx * 0.94 + tiltX * 0.45;
                    const targetY = 100 + Math.sin(ball.x * 0.038) * 42;
                    ball.vy = (targetY - ball.y) * 0.08;
                    ball.x = Math.max(16, Math.min(304, ball.x + ball.vx));
                    ball.y += ball.vy;

                    // 引导轨道虚线
                    ctx.strokeStyle = 'rgba(99,102,241,0.22)';
                    ctx.lineWidth = 22;
                    ctx.lineCap = 'round';
                    ctx.beginPath();
                    for (let x = 30; x <= 285; x += 5) {
                        const y = 100 + Math.sin(x * 0.038) * 42;
                        x === 30 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
                    }
                    ctx.stroke();

                    // 红色黑洞陷阱
                    holes.forEach(h => {
                        ctx.fillStyle = '#f43f5e';
                        ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
                        if (Math.hypot(ball.x - h.x, ball.y - h.y) < h.r + 4) {
                            AudioEngine.error(); shakeStage();
                            setStatus('error', '钢珠掉入红洞陷阱，已重置！');
                            resetBall();
                        }
                    });

                    // 绿色终点
                    ctx.fillStyle = '#10b981';
                    ctx.beginPath(); ctx.arc(goal.x, goal.y, goal.r, 0, Math.PI * 2); ctx.fill();

                    // 发光钢珠
                    ctx.fillStyle = '#38bdf8';
                    ctx.beginPath(); ctx.arc(ball.x, ball.y, 10, 0, Math.PI * 2); ctx.fill();
                    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();

                    if (Math.hypot(ball.x - goal.x, ball.y - goal.y) < 16) {
                        completeCurrentChallenge('引力控制大师！钢珠完美绕过陷阱落入终点！');
                        return;
                    }
                    rafId = requestAnimationFrame(step);
                }
                step();
                return () => cancelAnimationFrame(rafId);
            }
        },

        // ------------------------------------------------------------------------
        // #12 情绪微表情识别 (Micro Expression)
        // ------------------------------------------------------------------------
        {
            id: 12, icon: '😅', cat: '逻辑认知', title: '情绪微表情识别 (Micro Expression)',
            desc: '在 6 个看似都在笑的表情中，找出唯一一个“表面强颜欢笑、实则冷汗直流”的伪装者！',
            antiBot: '细微情感语义辨识与社会认知能力测试',
            mount(root) {
                const normalPool = ['😊', '😄', '😁', '🙂', '😃', '😆'];
                const impostor = '😅';
                const targetIdx = Math.floor(Math.random() * 6);
                const items = Array.from({ length: 6 }, (_, i) => i === targetIdx ? impostor : normalPool[i % normalPool.length]);

                root.innerHTML = `
                    <div class="grid grid-cols-3 gap-4 w-full max-w-sm">
                        ${items.map((emo, idx) => `
                            <button data-idx="${idx}" class="emo-btn h-24 rounded-2xl bg-slate-900 hover:bg-slate-800 border-2 border-slate-700/80 text-5xl flex items-center justify-center shadow-lg transition transform hover:scale-105 active:scale-95">
                                ${emo}
                            </button>
                        `).join('')}
                    </div>
                `;

                root.querySelectorAll('.emo-btn').forEach(btn => {
                    btn.addEventListener('click', () => {
                        const idx = Number(btn.dataset.idx);
                        if (idx === targetIdx) {
                            completeCurrentChallenge('火眼金睛！瞬间识破了强颜欢笑流冷汗的伪装者！');
                        } else {
                            AudioEngine.error(); shakeStage();
                            setStatus('error', '这个是真心开心的表情哦，再仔细观察！');
                        }
                    });
                });
            }
        },

        // ------------------------------------------------------------------------
        // #13 厨房煎牛排火候 (Steak Searing)
        // ------------------------------------------------------------------------
        {
            id: 13, icon: '🥩', cat: '微操反应', title: '厨房煎牛排火候 (Steak Searing)',
            desc: '按住加热按钮升高烤盘火力，当熟度指针进入金色“五分熟 (Medium)”区间时立刻起锅！',
            antiBot: '人类预判提前量与临界点抑制反应测试',
            mount(root) {
                let doneness = 0; // 0 ~ 100
                let heating = false;
                let rafId = null;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="text-6xl transition-transform" id="steakIcon">🥩</div>
                        <div class="w-full bg-slate-900 p-3 rounded-2xl border border-slate-800">
                            <div class="flex justify-between text-xs mb-1.5">
                                <span class="text-rose-400">三分熟</span>
                                <span class="text-amber-400 font-bold">★ 五分熟 (62%~78%) ★</span>
                                <span class="text-slate-500">焦糊</span>
                            </div>
                            <div class="relative w-full h-5 bg-slate-800 rounded-full overflow-hidden">
                                <!-- 黄金五分熟区间 -->
                                <div class="absolute top-0 bottom-0 bg-amber-400/35 border-x-2 border-amber-400" style="left: 62%; width: 16%;"></div>
                                <div id="steakBar" class="h-full bg-gradient-to-r from-rose-500 via-amber-500 to-stone-700 w-0"></div>
                            </div>
                        </div>
                        <div class="grid grid-cols-2 gap-3 w-full">
                            <button id="heatBtn" class="py-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm shadow-lg active:scale-95 touch-none-zone">
                                🔥 按住猛火煎烤
                            </button>
                            <button id="plateBtn" class="py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg active:scale-95">
                                🍽️ 立即起锅装盘
                            </button>
                        </div>
                    </div>
                `;

                const bar = root.querySelector('#steakBar');
                const heatBtn = root.querySelector('#heatBtn');
                const plateBtn = root.querySelector('#plateBtn');

                heatBtn.addEventListener('mousedown', () => heating = true);
                window.addEventListener('mouseup', () => heating = false);
                heatBtn.addEventListener('touchstart', e => { e.preventDefault(); heating = true; }, { passive: false });
                window.addEventListener('touchend', () => heating = false);

                plateBtn.addEventListener('click', () => {
                    if (State.isStageSolved) return;
                    if (doneness >= 62 && doneness <= 78) {
                        completeCurrentChallenge(`完美五分熟（${Math.round(doneness)}%），美拉德反应恰到好处！`);
                    } else {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', doneness < 62 ? `才 ${Math.round(doneness)}%，牛排还太生啦！` : `烤过头变成 ${Math.round(doneness)}% 全熟炭烧了！重置中...`);
                        doneness = 0;
                    }
                });

                function loop() {
                    if (!State.isStageSolved) {
                        if (heating) doneness = Math.min(100, doneness + 0.68);
                        bar.style.width = `${doneness}%`;
                        if (doneness >= 100) {
                            AudioEngine.error();
                            setStatus('error', '牛排烤糊冒烟啦！已自动换一块新牛排。');
                            doneness = 0;
                        }
                    }
                    rafId = requestAnimationFrame(loop);
                }
                loop();
                return () => cancelAnimationFrame(rafId);
            }
        },

        // ------------------------------------------------------------------------
        // #14 声波频率共振 (Harmonic Wave)
        // ------------------------------------------------------------------------
        {
            id: 14, icon: '〰️', cat: '声学节奏', title: '声波频率共振 (Harmonic Wave)',
            desc: '调节下方滑块改变蓝色波浪的频率，使其与红色参考正弦波完全重叠形成驻波共振！',
            antiBot: '周期波形相位与频率视觉对齐验证',
            mount(root) {
                const targetFreq = Math.floor(3 + Math.random() * 6); // 3 ~ 8
                let userFreq = 1;
                let phase = 0;
                let rafId = null;

                root.innerHTML = `
                    <div class="w-full max-w-md flex flex-col items-center gap-4">
                        <canvas id="waveResCanvas" width="340" height="160" class="w-full rounded-2xl bg-slate-950 border border-slate-800 block"></canvas>
                        <div class="w-full">
                            <div class="flex justify-between text-xs text-slate-400 mb-1">
                                <span>低频 1Hz</span>
                                <span id="waveFreqLabel" class="font-mono-code text-cyan-400">当前波频: 1.0 Hz</span>
                                <span>高频 10Hz</span>
                            </div>
                            <input id="waveFreqSlider" type="range" min="1" max="10" step="0.2" value="1" class="w-full cyber-slider">
                        </div>
                    </div>
                `;
                const canvas = root.querySelector('#waveResCanvas');
                const slider = root.querySelector('#waveFreqSlider');
                const label = root.querySelector('#waveFreqLabel');

                slider.addEventListener('input', () => {
                    userFreq = parseFloat(slider.value);
                    label.textContent = `当前波频: ${userFreq.toFixed(1)} Hz`;
                });

                function draw() {
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, 340, 160);
                    phase += 0.08;

                    // 红色参考波
                    ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    for (let x = 0; x <= 340; x += 3) {
                        const y = 80 + Math.sin((x / 340) * Math.PI * 2 * targetFreq + phase) * 45;
                        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
                    }
                    ctx.stroke();

                    // 蓝色用户波
                    const diff = Math.abs(userFreq - targetFreq);
                    ctx.strokeStyle = diff <= 0.2 ? '#34d399' : '#38bdf8';
                    ctx.lineWidth = 3;
                    ctx.beginPath();
                    for (let x = 0; x <= 340; x += 3) {
                        const y = 80 + Math.sin((x / 340) * Math.PI * 2 * userFreq + phase) * 45;
                        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
                    }
                    ctx.stroke();

                    if (diff <= 0.2 && !State.isStageSolved) {
                        completeCurrentChallenge(`双波完美同频（${targetFreq} Hz），达成物理驻波共振！`);
                        return;
                    }
                    rafId = requestAnimationFrame(draw);
                }
                draw();
                return () => cancelAnimationFrame(rafId);
            }
        },

        // ------------------------------------------------------------------------
        // #15 密码锁听音辨位 (Safe Cracker)
        // ------------------------------------------------------------------------
        {
            id: 15, icon: '🔐', cat: '声学节奏', title: '密码锁听音辨位 (Safe Cracker)',
            desc: '缓慢转动保险箱密码拨盘！靠近隐藏密码刻度时，拨盘会发出高频机械咔哒声并亮起绿光。',
            antiBot: '基于多感官（声学/触觉震动）渐进逼近探索',
            mount(root) {
                const secretCode = Math.floor(15 + Math.random() * 75); // 15 ~ 89
                let lastVal = 0;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div id="safeDial" class="w-36 h-36 rounded-full border-8 border-slate-700 bg-slate-900 flex flex-col items-center justify-center shadow-2xl transition-colors">
                            <span class="text-[10px] text-slate-400">VAULT DIAL</span>
                            <span id="dialNum" class="text-4xl font-mono-code font-black text-white">00</span>
                            <span id="dialHint" class="text-[11px] text-slate-500 mt-1">转动寻找锁芯落点</span>
                        </div>
                        <input id="dialSlider" type="range" min="0" max="99" value="0" class="w-full cyber-slider">
                        <button id="unlockSafeBtn" class="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm shadow-lg active:scale-95">
                            🔓 扳动保险箱把手
                        </button>
                    </div>
                `;

                const slider = root.querySelector('#dialSlider');
                const dialNum = root.querySelector('#dialNum');
                const dialHint = root.querySelector('#dialHint');
                const safeDial = root.querySelector('#safeDial');

                slider.addEventListener('input', () => {
                    const val = Number(slider.value);
                    dialNum.textContent = String(val).padStart(2, '0');
                    const dist = Math.abs(val - secretCode);
                    const closeness = Math.max(0, 1 - dist / 15);
                    if (val !== lastVal) {
                        AudioEngine.tick(closeness);
                        lastVal = val;
                    }
                    if (dist <= 2) {
                        safeDial.className = 'w-36 h-36 rounded-full border-8 border-emerald-400 bg-emerald-950/50 flex flex-col items-center justify-center shadow-2xl';
                        dialHint.textContent = '✨ 咔哒！锁芯已落槽！';
                        dialHint.className = 'text-[11px] text-emerald-300 font-bold mt-1';
                    } else if (dist <= 10) {
                        safeDial.className = 'w-36 h-36 rounded-full border-8 border-amber-400 bg-slate-900 flex flex-col items-center justify-center shadow-2xl';
                        dialHint.textContent = '🔥 非常接近机械弹子...';
                        dialHint.className = 'text-[11px] text-amber-300 mt-1';
                    } else {
                        safeDial.className = 'w-36 h-36 rounded-full border-8 border-slate-700 bg-slate-900 flex flex-col items-center justify-center shadow-2xl';
                        dialHint.textContent = '转动寻找锁芯落点';
                        dialHint.className = 'text-[11px] text-slate-500 mt-1';
                    }
                });

                root.querySelector('#unlockSafeBtn').addEventListener('click', () => {
                    const val = Number(slider.value);
                    if (Math.abs(val - secretCode) <= 2) {
                        completeCurrentChallenge(`成功听音破译保险箱密码「${secretCode}」！`);
                    } else {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', '密码错误，锁舌未弹开，请继续贴耳倾听拨盘刻度！');
                    }
                });
            }
        },

        // ------------------------------------------------------------------------
        // #16 影子猜物体 (Shadow Match)
        // ------------------------------------------------------------------------
        {
            id: 16, icon: '🔦', cat: '物理光学', title: '影子猜物体 (Shadow Match)',
            desc: '旋转光源下的神秘异形物体，使其投射在墙面上的黑色剪影变成一只清晰的「小猫轮廓」！',
            antiBot: '三维空间投影与目标轮廓语义匹配',
            mount(root) {
                const targetRot = Math.floor(40 + Math.random() * 280);
                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <div class="w-56 h-44 rounded-2xl bg-amber-100/95 border-4 border-slate-700 flex items-center justify-center relative overflow-hidden shadow-inner">
                            <span class="absolute top-2 left-2.5 text-[10px] font-bold text-slate-600">投影幕布</span>
                            <svg id="shadowSvg" viewBox="0 0 120 120" class="w-32 h-32 fill-slate-900">
                                <!-- 猫头剪影路径 -->
                                <path d="M25,45 L20,15 L45,32 Q60,28 75,32 L100,15 L95,45 Q105,65 95,88 Q60,108 25,88 Q15,65 25,45 Z" />
                            </svg>
                        </div>
                        <input id="shadowSlider" type="range" min="0" max="360" value="0" class="w-full cyber-slider">
                    </div>
                `;
                const svg = root.querySelector('#shadowSvg');
                const slider = root.querySelector('#shadowSlider');

                function updateShadow(deg) {
                    const diff = Math.min(Math.abs(deg - targetRot), 360 - Math.abs(deg - targetRot));
                    const skew = Math.sin(((deg - targetRot) * Math.PI) / 180) * 48;
                    const scaleX = Math.max(0.15, Math.cos(((deg - targetRot) * Math.PI) / 180));
                    svg.style.transform = `skewX(${skew}deg) scaleX(${scaleX}) rotate(${(deg - targetRot) * 0.4}deg)`;

                    if (diff <= 7 && !State.isStageSolved) {
                        svg.style.transform = 'none';
                        completeCurrentChallenge('投影角度完美契合，幕布上浮现出完整小猫剪影！');
                    }
                }
                slider.addEventListener('input', () => updateShadow(Number(slider.value)));
                updateShadow(0);
            }
        },

        // ------------------------------------------------------------------------
        // #17 水杯倒水均分 (Water Pouring)
        // ------------------------------------------------------------------------
        {
            id: 17, icon: '🥛', cat: '逻辑认知', title: '水杯倒水均分 (Water Pouring)',
            desc: '经典逻辑谜题：利用 8ml（满）、5ml（空）、3ml（空）三个无刻度量杯，倒出准确的 4ml 水！',
            antiBot: '多步状态机规划与逆向推理能力验证',
            mount(root) {
                const caps = [8, 5, 3];
                let vols = [8, 0, 0];
                let selected = null;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-4">
                        <p class="text-xs text-slate-400">先点击源水杯，再点击目标水杯即可倾倒</p>
                        <div id="cupsRow" class="flex items-end justify-center gap-5 h-40"></div>
                    </div>
                `;
                const row = root.querySelector('#cupsRow');

                function render() {
                    row.innerHTML = '';
                    vols.forEach((v, idx) => {
                        const cap = caps[idx];
                        const hPx = cap * 15;
                        const fillPct = (v / cap) * 100;
                        const isSel = selected === idx;

                        const wrap = document.createElement('button');
                        wrap.className = `flex flex-col items-center gap-1.5 transition transform ${isSel ? '-translate-y-2 scale-105' : 'hover:scale-102'}`;
                        wrap.innerHTML = `
                            <span class="text-xs font-mono-code font-bold ${v === 4 ? 'text-emerald-400' : 'text-cyan-300'}">${v} / ${cap}ml</span>
                            <div style="height:${hPx}px" class="w-16 border-x-4 border-b-4 ${isSel ? 'border-amber-400' : 'border-slate-500'} rounded-b-xl bg-slate-900 flex items-end overflow-hidden">
                                <div style="height:${fillPct}%" class="w-full bg-cyan-500/80 transition-all duration-300"></div>
                            </div>
                        `;
                        wrap.addEventListener('click', () => {
                            AudioEngine.click();
                            if (selected === null) {
                                if (vols[idx] === 0) return;
                                selected = idx;
                                render();
                            } else if (selected === idx) {
                                selected = null;
                                render();
                            } else {
                                const pour = Math.min(vols[selected], caps[idx] - vols[idx]);
                                vols[selected] -= pour;
                                vols[idx] += pour;
                                selected = null;
                                render();
                                if (vols.includes(4)) {
                                    completeCurrentChallenge(`逻辑推理满分！成功量出精准的 4ml 水量（状态: ${vols.join('-')}）！`);
                                }
                            }
                        });
                        row.appendChild(wrap);
                    });
                }
                render();
            }
        },

        // ------------------------------------------------------------------------
        // #18 键盘节奏大师 (Beat Catcher)
        // ------------------------------------------------------------------------
        {
            id: 18, icon: '🎵', cat: '声学节奏', title: '节奏音游大师 (Beat Catcher)',
            desc: '发光音符方块从上方下落，当经过底部绿色判定线时点击下方按钮，连续命中 4 个节拍！',
            antiBot: '音画同步节拍预测与动态移动目标点击',
            mount(root) {
                let hits = 0;
                let noteY = 0;
                let speed = 2.6;
                let rafId = null;

                root.innerHTML = `
                    <div class="w-full max-w-xs flex flex-col items-center gap-3">
                        <div class="text-xs font-bold text-emerald-400">命中节拍: <span id="beatScore" class="text-base">0</span> / 4</div>
                        <div class="relative w-28 h-52 bg-slate-950 border-2 border-slate-800 rounded-2xl overflow-hidden">
                            <!-- 底部判定区 -->
                            <div class="absolute bottom-4 left-0 right-0 h-8 bg-emerald-500/20 border-y-2 border-emerald-400 flex items-center justify-center text-[10px] text-emerald-300 font-bold">
                                HIT ZONE
                            </div>
                            <!-- 下落音符 -->
                            <div id="fallingNote" class="absolute left-3 right-3 h-7 rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-400 shadow-lg shadow-cyan-500/40 flex items-center justify-center text-white font-black text-xs" style="top:0px">
                                ♪ BEAT
                            </div>
                        </div>
                        <button id="hitBeatBtn" class="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm shadow-lg active:scale-95">
                            🎹 节拍命中！(HIT)
                        </button>
                    </div>
                `;
                const noteEl = root.querySelector('#fallingNote');
                const scoreEl = root.querySelector('#beatScore');

                function resetNote() {
                    noteY = -20;
                    speed = 2.4 + Math.random() * 1.3;
                }

                root.querySelector('#hitBeatBtn').addEventListener('click', () => {
                    if (State.isStageSolved) return;
                    // 判定区在容器高度 208px 的 bottom 16px~48px -> top 152px~188px
                    if (noteY >= 142 && noteY <= 194) {
                        AudioEngine.beep(660 + hits * 90, 'triangle', 0.12, 0.14);
                        hits++;
                        scoreEl.textContent = hits;
                        setStatus('active', `PERFECT! 已连击 ${hits}/4 个节拍`);
                        resetNote();
                        if (hits >= 4) {
                            completeCurrentChallenge('节奏感爆棚！连续 4 次精准踩点命中节拍！');
                        }
                    } else {
                        AudioEngine.error(); shakeStage();
                        setStatus('error', '没踩准判定线！请等音符落入绿色框再点击。');
                    }
                });

                function loop() {
                    if (!State.isStageSolved) {
                        noteY += speed;
                        if (noteY > 210) resetNote();
                        noteEl.style.top = `${noteY}px`;
                    }
                    rafId = requestAnimationFrame(loop);
                }
                loop();
                return () => cancelAnimationFrame(rafId);
            }
        },

        // ------------------------------------------------------------------------
        // #19 隐藏字立体画 (Noise Reveal)
        // ------------------------------------------------------------------------
        {
            id: 19, icon: '📺', cat: '物理光学', title: '动态噪点隐形字 (Noise Reveal)',
            desc: '只有持续在雪花屏上晃动鼠标/手指产生运动视差时，隐藏在噪点后的 2 位数字才会显现出来！',
            antiBot: '人类视觉运动视差整合（Motion Parallax），单帧静态截图完全不可见',
            mount(root) {
                const secretNum = String(Math.floor(10 + Math.random() * 90));
                const options = [secretNum];
                while (options.length < 4) {
                    const fake = String(Math.floor(10 + Math.random() * 90));
                    if (!options.includes(fake)) options.push(fake);
                }
                options.sort(() => Math.random() - 0.5);

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-3">
                        <div class="relative rounded-2xl overflow-hidden border border-slate-700 touch-none-zone">
                            <canvas id="noiseCanvas" width="280" height="140" class="block cursor-move"></canvas>
                            <div class="absolute bottom-1.5 right-2 text-[10px] bg-black/60 px-2 py-0.5 rounded text-slate-300 pointer-events-none">
                                👆 在雪花屏上来回晃动擦拭
                            </div>
                        </div>
                        <div class="grid grid-cols-4 gap-2 w-full">
                            ${options.map(opt => `
                                <button data-val="${opt}" class="noise-opt py-2.5 rounded-xl bg-slate-800 hover:bg-indigo-600 text-white font-mono-code font-bold text-base border border-slate-700 transition">
                                    ${opt}
                                </button>
                            `).join('')}
                        </div>
                    </div>
                `;
                const canvas = root.querySelector('#noiseCanvas');
                const ctx = canvas.getContext('2d');
                let offsetX = 0;

                // 预先绘制数字掩码
                const maskCanvas = document.createElement('canvas');
                maskCanvas.width = 280; maskCanvas.height = 140;
                const mCtx = maskCanvas.getContext('2d');
                mCtx.fillStyle = '#000'; mCtx.fillRect(0, 0, 280, 140);
                mCtx.fillStyle = '#fff';
                mCtx.font = '900 84px Inter, sans-serif';
                mCtx.textAlign = 'center';
                mCtx.textBaseline = 'middle';
                mCtx.fillText(secretNum, 140, 72);
                const maskData = mCtx.getImageData(0, 0, 280, 140).data;

                function renderNoise(shift) {
                    const img = ctx.createImageData(280, 140);
                    const d = img.data;
                    for (let y = 0; y < 140; y++) {
                        for (let x = 0; x < 280; x++) {
                            const idx = (y * 280 + x) * 4;
                            const isText = maskData[idx] > 128;
                            // 只有移动时文字区域的噪点相位与背景反向移动，产生运动视差！
                            const seed = isText ? ((x + shift) * 17 + y * 31) : ((x - shift) * 13 + y * 29);
                            const v = ((Math.sin(seed) * 10000) % 1 + 1) % 1 > 0.5 ? 230 : 20;
                            d[idx] = v; d[idx + 1] = v; d[idx + 2] = v; d[idx + 3] = 255;
                        }
                    }
                    ctx.putImageData(img, 0, 0);
                }
                renderNoise(0);

                function scrub() {
                    offsetX += 2;
                    renderNoise(offsetX);
                }
                canvas.addEventListener('mousemove', scrub);
                canvas.addEventListener('touchmove', e => { e.preventDefault(); scrub(); }, { passive: false });

                root.querySelectorAll('.noise-opt').forEach(btn => {
                    btn.addEventListener('click', () => {
                        if (btn.dataset.val === secretNum) {
                            completeCurrentChallenge(`成功通过运动视差提取出隐藏数字「${secretNum}」！`);
                        } else {
                            AudioEngine.error(); shakeStage();
                            setStatus('error', '数字不对哦，请在雪花屏上持续来回晃动观察！');
                        }
                    });
                });
            }
        },

        // ------------------------------------------------------------------------
        // #20 切水果防炸弹 (Fruit Slicer)
        // ------------------------------------------------------------------------
        {
            id: 20, icon: '🍉', cat: '微操反应', title: '切水果防炸弹 (Fruit Slicer)',
            desc: '按住鼠标/手指在空中划出刀光，切开 3 个飞起的水果（🍉🍌🍎），千万别碰到黑色炸弹（💣）！',
            antiBot: '连续高速划动轨迹速度矢量与动态目标拦截',
            mount(root) {
                let sliced = 0;
                let items = [];
                let trail = [];
                let slicing = false;
                let rafId = null;
                let spawnTimer = 0;

                root.innerHTML = `
                    <div class="w-full max-w-sm flex flex-col items-center gap-3">
                        <div class="text-xs font-bold text-emerald-400">已切开水果: <span id="fruitScore" class="text-base">0</span> / 3</div>
                        <div class="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 touch-none-zone">
                            <canvas id="sliceCanvas" width="320" height="220" class="block cursor-crosshair"></canvas>
                        </div>
                    </div>
                `;
                const canvas = root.querySelector('#sliceCanvas');
                const scoreEl = root.querySelector('#fruitScore');
                const ctx = canvas.getContext('2d');

                function spawnObj() {
                    const isBomb = Math.random() < 0.32;
                    const fruits = ['🍉', '🍌', '🍎', '🍊', '🍍'];
                    items.push({
                        x: 50 + Math.random() * 220,
                        y: 230,
                        vx: (Math.random() - 0.5) * 2.6,
                        vy: -(5.4 + Math.random() * 1.4),
                        emoji: isBomb ? '💣' : fruits[Math.floor(Math.random() * fruits.length)],
                        isBomb,
                        hit: false
                    });
                }

                function getPos(e) {
                    const rect = canvas.getBoundingClientRect();
                    const cx = e.touches ? e.touches[0].clientX : e.clientX;
                    const cy = e.touches ? e.touches[0].clientY : e.clientY;
                    return { x: ((cx - rect.left) / rect.width) * 320, y: ((cy - rect.top) / rect.height) * 220 };
                }

                canvas.addEventListener('mousedown', e => { slicing = true; trail = [getPos(e)]; });
                window.addEventListener('mouseup', () => { slicing = false; trail = []; });
                canvas.addEventListener('touchstart', e => { e.preventDefault(); slicing = true; trail = [getPos(e)]; }, { passive: false });
                canvas.addEventListener('touchmove', e => { if (slicing) trail.push(getPos(e)); }, { passive: true });
                canvas.addEventListener('mousemove', e => { if (slicing) trail.push(getPos(e)); });
                window.addEventListener('touchend', () => { slicing = false; trail = []; });

                function loop() {
                    if (State.isStageSolved) return;
                    ctx.clearRect(0, 0, 320, 220);

                    if (++spawnTimer % 52 === 0) spawnObj();

                    items.forEach(it => {
                        it.x += it.vx;
                        it.y += it.vy;
                        it.vy += 0.14; // 重力

                        ctx.font = '34px sans-serif';
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.fillText(it.emoji, it.x, it.y);

                        // 检测刀光碰撞
                        if (!it.hit && slicing && trail.length > 0) {
                            const last = trail[trail.length - 1];
                            if (Math.hypot(last.x - it.x, last.y - it.y) < 24) {
                                it.hit = true;
                                if (it.isBomb) {
                                    AudioEngine.error(); shakeStage();
                                    sliced = 0;
                                    scoreEl.textContent = sliced;
                                    items = [];
                                    setStatus('error', '💥 切到炸弹了！得分已清零，请小心避开炸弹！');
                                } else {
                                    AudioEngine.beep(780, 'sine', 0.08, 0.14);
                                    sliced++;
                                    scoreEl.textContent = sliced;
                                    it.emoji = '✨';
                                    if (sliced >= 3) {
                                        completeCurrentChallenge('刀法凌厉！零失误切开 3 个飞跃水果并避开全部炸弹！');
                                    }
                                }
                            }
                        }
                    });
                    items = items.filter(it => it.y < 260);

                    // 绘制发光刀光轨迹
                    if (trail.length > 1) {
                        if (trail.length > 10) trail.shift();
                        ctx.strokeStyle = '#38bdf8';
                        ctx.lineWidth = 4;
                        ctx.lineCap = 'round';
                        ctx.beginPath();
                        trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
                        ctx.stroke();
                    }

                    rafId = requestAnimationFrame(loop);
                }
                spawnObj();
                loop();
                return () => cancelAnimationFrame(rafId);
            }
        }
    ];

  // ===== 5.html 的 5 种拖拽玩法（DOM 注入后再定义）=====
  let PuzzleCaptcha, RotationCaptcha, MazeCaptcha, TrashCaptcha, ScaleCaptcha;
  function buildFiveModules() {
        PuzzleCaptcha = (() => {
            const W = 360, H = 190;
            const pieceSize = 46;
            const tabR = 9;
            let targetX = 220, targetY = 70;
            let currentX = 12;
            let isDragging = false;
            let startClientX = 0;

            const bgCanvas = document.getElementById('puzzleBgCanvas');
            const pieceCanvas = document.getElementById('puzzlePieceCanvas');
            const track = document.getElementById('sliderTrack1');
            const thumb = document.getElementById('sliderThumb1');
            const fill = document.getElementById('sliderFill1');
            const text = document.getElementById('sliderText1');

            // 绘制标准拼图轮廓路径（顶部凸起、右侧凸起）
            function drawPuzzlePath(ctx, x, y, s, r) {
                ctx.beginPath();
                ctx.moveTo(x, y);
                // 顶边 + 凸起
                ctx.lineTo(x + s / 2 - r, y);
                ctx.arc(x + s / 2, y - r * 0.25, r, Math.PI * 0.85, Math.PI * 0.15, false);
                ctx.lineTo(x + s, y);
                // 右边 + 凸起
                ctx.lineTo(x + s, y + s / 2 - r);
                ctx.arc(x + s + r * 0.25, y + s / 2, r, Math.PI * 1.35, Math.PI * 0.65, false);
                ctx.lineTo(x + s, y + s);
                // 底边
                ctx.lineTo(x, y + s);
                // 左边内凹
                ctx.lineTo(x, y + s / 2 + r);
                ctx.arc(x + r * 0.25, y + s / 2, r, Math.PI * 0.65, Math.PI * 1.35, true);
                ctx.closePath();
            }

            // 生成程序化矢量风景画背景（确保离线高清不裂图）
            function drawScenicArtwork(ctx) {
                const palettes = [
                    ['#1e1b4b', '#312e81', '#6366f1', '#f59e0b', '#fbbf24'],
                    ['#064e3b', '#047857', '#10b981', '#38bdf8', '#f472b6'],
                    ['#4c1d95', '#7c3aed', '#ec4899', '#fb923c', '#fef08a']
                ];
                const pal = palettes[Math.floor(Math.random() * palettes.length)];

                // 渐变天空
                const grad = ctx.createLinearGradient(0, 0, W, H);
                grad.addColorStop(0, pal[0]);
                grad.addColorStop(0.55, pal[1]);
                grad.addColorStop(1, pal[2]);
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, W, H);

                // 装饰星球/太阳
                const sunX = 50 + Math.random() * 240;
                const sunY = 35 + Math.random() * 45;
                ctx.fillStyle = pal[4];
                ctx.beginPath();
                ctx.arc(sunX, sunY, 22, 0, Math.PI * 2);
                ctx.fill();

                // 随机几何山峦与波浪
                for (let layer = 0; layer < 3; layer++) {
                    ctx.fillStyle = layer === 0 ? 'rgba(255,255,255,0.12)' : (layer === 1 ? 'rgba(15,23,42,0.35)' : 'rgba(15,23,42,0.65)');
                    ctx.beginPath();
                    ctx.moveTo(0, H);
                    const baseH = 95 + layer * 28;
                    for (let x = 0; x <= W; x += 20) {
                        const y = baseH + Math.sin(x * 0.02 + layer * 2) * 18 + Math.cos(x * 0.045) * 10;
                        ctx.lineTo(x, y);
                    }
                    ctx.lineTo(W, H);
                    ctx.closePath();
                    ctx.fill();
                }

                // 几何装饰网格点
                ctx.fillStyle = 'rgba(255,255,255,0.28)';
                for (let i = 0; i < 18; i++) {
                    ctx.beginPath();
                    ctx.arc((i * 47) % W, (i * 29) % (H - 40), 1.8, 0, Math.PI * 2);
                    ctx.fill();
                }
            }

            function init() {
                bgCanvas.width = W;
                bgCanvas.height = H;
                pieceCanvas.width = W;
                pieceCanvas.height = H;

                const bgCtx = bgCanvas.getContext('2d');
                const pCtx = pieceCanvas.getContext('2d');

                // 随机目标缺口坐标
                targetX = Math.floor(145 + Math.random() * (W - 215));
                targetY = Math.floor(28 + Math.random() * (H - 95));
                currentX = 12;

                // 1. 绘制原图
                drawScenicArtwork(bgCtx);

                // 2. 提取拼图块图像到 pieceCanvas（绘制在初始 X=12 处）
                pCtx.clearRect(0, 0, W, H);
                pCtx.save();
                drawPuzzlePath(pCtx, currentX, targetY, pieceSize, tabR);
                pCtx.clip();
                // 将原图对应 targetX 区域平移绘制到 currentX
                pCtx.drawImage(bgCanvas, targetX - currentX, 0);
                pCtx.restore();

                // 拼图块亮白描边
                pCtx.save();
                drawPuzzlePath(pCtx, currentX, targetY, pieceSize, tabR);
                pCtx.strokeStyle = 'rgba(255,255,255,0.9)';
                pCtx.lineWidth = 2;
                pCtx.stroke();
                pCtx.restore();

                // 3. 在背景画布上挖出暗色缺口
                bgCtx.save();
                drawPuzzlePath(bgCtx, targetX, targetY, pieceSize, tabR);
                bgCtx.fillStyle = 'rgba(15, 23, 42, 0.58)';
                bgCtx.fill();
                bgCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
                bgCtx.lineWidth = 1.5;
                bgCtx.stroke();
                bgCtx.restore();

                // 重置滑块 UI
                updateSliderUI(0);
                text.style.opacity = '1';
            }

            function updateSliderUI(offsetPx) {
                const maxSlide = track.clientWidth - thumb.clientWidth;
                const clamped = Math.max(0, Math.min(offsetPx, maxSlide));
                const ratio = maxSlide > 0 ? clamped / maxSlide : 0;

                thumb.style.transform = `translateX(${clamped}px)`;
                fill.style.width = `${clamped + thumb.clientWidth / 2}px`;

                // 同步移动拼图画布
                const maxCanvasMove = W - pieceSize - tabR - 14;
                const pieceOffset = ratio * maxCanvasMove;
                const scale = (bgCanvas.clientWidth || W) / W;
                pieceCanvas.style.transform = `translateX(${pieceOffset * scale}px)`;
                return currentX + pieceOffset;
            }

            function onStart(clientX, clientY) {
                if (AppState.isVerified || AppState.currentMode !== 1) return;
                isDragging = true;
                startClientX = clientX;
                startTimer();
                Telemetry.record(clientX, clientY);
                setStatus('active', '正在拖动拼图块...');
                text.style.opacity = '0.25';
            }

            function onMove(clientX, clientY) {
                if (!isDragging) return;
                Telemetry.record(clientX, clientY);
                const dx = clientX - startClientX;
                updateSliderUI(dx);
            }

            function onEnd() {
                if (!isDragging) return;
                isDragging = false;
                const currentTransform = new DOMMatrix(getComputedStyle(thumb).transform).m41;
                const finalPieceX = updateSliderUI(currentTransform);
                const diff = Math.abs(finalPieceX - targetX);

                if (diff <= 6.5) {
                    // 磁吸对齐
                    const scale = (bgCanvas.clientWidth || W) / W;
                    pieceCanvas.style.transform = `translateX(${(targetX - currentX) * scale}px)`;
                    handleVerificationSuccess(`缺口对齐误差仅 ${diff.toFixed(1)}px，轨迹曲线符合自然人特征。`);
                } else {
                    SoundFX.error();
                    triggerCardShake();
                    setStatus('error', `未对齐（偏差 ${Math.round(diff)}px），请重试`);
                    // 平滑弹回
                    thumb.style.transition = 'transform 0.3s ease';
                    pieceCanvas.style.transition = 'transform 0.3s ease';
                    fill.style.transition = 'width 0.3s ease';
                    updateSliderUI(0);
                    setTimeout(() => {
                        thumb.style.transition = '';
                        pieceCanvas.style.transition = '';
                        fill.style.transition = '';
                        text.style.opacity = '1';
                    }, 310);
                }
            }

            // 绑定事件
            thumb.addEventListener('mousedown', e => onStart(e.clientX, e.clientY));
            window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
            window.addEventListener('mouseup', onEnd);

            thumb.addEventListener('touchstart', e => {
                e.preventDefault();
                onStart(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: false });
            window.addEventListener('touchmove', e => {
                if (isDragging) onMove(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            window.addEventListener('touchend', onEnd);

            return { init };
        })();


        /**
         * ============================================================================
         * 模式 2：旋转角度对齐 (Rotation Alignment Drag)
         * ============================================================================
         */
        RotationCaptcha = (() => {
            const canvas = document.getElementById('rotateCanvas');
            const track = document.getElementById('sliderTrack2');
            const thumb = document.getElementById('sliderThumb2');
            const fill = document.getElementById('sliderFill2');
            const text = document.getElementById('sliderText2');

            let initialAngle = 120; // 初始偏转角 (deg)
            let currentAngle = 120;
            let isDragging = false;
            let startClientX = 0;

            function drawRocketIllustration(angleDeg) {
                const size = 240;
                canvas.width = size;
                canvas.height = size;
                const ctx = canvas.getContext('2d');
                const cx = size / 2, cy = size / 2;

                ctx.clearRect(0, 0, size, size);

                // 背景星空圆盘
                const bgGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, cx);
                bgGrad.addColorStop(0, '#312e81');
                bgGrad.addColorStop(1, '#0f172a');
                ctx.fillStyle = bgGrad;
                ctx.beginPath();
                ctx.arc(cx, cy, cx, 0, Math.PI * 2);
                ctx.fill();

                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate((angleDeg * Math.PI) / 180);

                // 辅助十字准星线
                ctx.strokeStyle = 'rgba(255,255,255,0.12)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(0, -cx + 10); ctx.lineTo(0, cx - 10);
                ctx.moveTo(-cx + 10, 0); ctx.lineTo(cx - 10, 0);
                ctx.stroke();

                // 装饰星星
                ctx.fillStyle = '#fde047';
                [[-55, -45], [58, -30], [-48, 50], [52, 48]].forEach(([sx, sy]) => {
                    ctx.beginPath();
                    ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
                    ctx.fill();
                });

                // 火箭尾焰
                ctx.fillStyle = '#f97316';
                ctx.beginPath();
                ctx.moveTo(-12, 42);
                ctx.lineTo(0, 74);
                ctx.lineTo(12, 42);
                ctx.closePath();
                ctx.fill();

                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.moveTo(-6, 42);
                ctx.lineTo(0, 60);
                ctx.lineTo(6, 42);
                ctx.closePath();
                ctx.fill();

                // 火箭左右侧翼
                ctx.fillStyle = '#e11d48';
                ctx.beginPath();
                ctx.moveTo(-18, 18); ctx.lineTo(-36, 45); ctx.lineTo(-16, 40);
                ctx.closePath();
                ctx.fill();

                ctx.beginPath();
                ctx.moveTo(18, 18); ctx.lineTo(36, 45); ctx.lineTo(16, 40);
                ctx.closePath();
                ctx.fill();

                // 火箭主体机身
                ctx.fillStyle = '#f8fafc';
                ctx.beginPath();
                ctx.ellipse(0, 5, 22, 44, 0, 0, Math.PI * 2);
                ctx.fill();

                // 火箭红色鼻锥（指向正上方 0°）
                ctx.fillStyle = '#e11d48';
                ctx.beginPath();
                ctx.moveTo(0, -56);
                ctx.quadraticCurveTo(18, -30, 19, -18);
                ctx.lineTo(-19, -18);
                ctx.quadraticCurveTo(-18, -30, 0, -56);
                ctx.closePath();
                ctx.fill();

                // 舷窗
                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(0, 2, 10, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#94a3b8';
                ctx.lineWidth = 3;
                ctx.stroke();

                ctx.restore();
            }

            function init() {
                // 随机生成 45° ~ 315° 之间的偏转角
                initialAngle = Math.floor(45 + Math.random() * 270);
                currentAngle = initialAngle;
                drawRocketIllustration(currentAngle);
                updateSlider(0);
                text.style.opacity = '1';
            }

            function updateSlider(offsetPx) {
                const maxSlide = track.clientWidth - thumb.clientWidth;
                const clamped = Math.max(0, Math.min(offsetPx, maxSlide));
                const ratio = maxSlide > 0 ? clamped / maxSlide : 0;

                thumb.style.transform = `translateX(${clamped}px)`;
                fill.style.width = `${clamped + thumb.clientWidth / 2}px`;

                // 滑动全长对应旋转 360°
                currentAngle = (initialAngle + ratio * 360) % 360;
                drawRocketIllustration(currentAngle);
            }

            function onStart(clientX, clientY) {
                if (AppState.isVerified || AppState.currentMode !== 2) return;
                isDragging = true;
                startClientX = clientX;
                startTimer();
                Telemetry.record(clientX, clientY);
                setStatus('active', '正在调整旋转角度...');
                text.style.opacity = '0.25';
            }

            function onMove(clientX, clientY) {
                if (!isDragging) return;
                Telemetry.record(clientX, clientY);
                updateSlider(clientX - startClientX);
            }

            function onEnd() {
                if (!isDragging) return;
                isDragging = false;
                // 计算距离 0° (或 360°) 的最小角度误差
                const normalized = ((currentAngle % 360) + 360) % 360;
                const diff = Math.min(normalized, 360 - normalized);

                if (diff <= 9) {
                    drawRocketIllustration(0);
                    handleVerificationSuccess(`角度精准对齐（误差 ${diff.toFixed(1)}°），方向判断正确！`);
                } else {
                    SoundFX.error();
                    triggerCardShake();
                    setStatus('error', `未对齐正上方（偏差 ${Math.round(diff)}°），请重试`);
                    thumb.style.transition = 'transform 0.3s ease';
                    fill.style.transition = 'width 0.3s ease';
                    updateSlider(0);
                    setTimeout(() => {
                        thumb.style.transition = '';
                        fill.style.transition = '';
                        text.style.opacity = '1';
                    }, 310);
                }
            }

            thumb.addEventListener('mousedown', e => onStart(e.clientX, e.clientY));
            window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
            window.addEventListener('mouseup', onEnd);

            thumb.addEventListener('touchstart', e => {
                e.preventDefault();
                onStart(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: false });
            window.addEventListener('touchmove', e => {
                if (isDragging) onMove(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            window.addEventListener('touchend', onEnd);

            return { init };
        })();


        /**
         * ============================================================================
         * 模式 3：星际轨道避障拖拽 (Path / Obstacle Maze Drag)
         * ============================================================================
         */
        MazeCaptcha = (() => {
            const canvas = document.getElementById('mazeCanvas');
            const progressBadge = document.getElementById('mazeProgressBadge');
            const W = 380, H = 220;
            const corridorHalfWidth = 28; // 安全通道半宽
            const playerRadius = 11;

            let waveFreq = 0.022;
            let waveAmp = 42;
            let wavePhase = 0;
            let player = { x: 36, y: H / 2 };
            let goal = { x: W - 36, y: H / 2 };
            let isDragging = false;
            let animId = null;
            let obstaclePhase = 0;

            // 计算指定 x 处安全通道的中心 Y 坐标
            function getPathCenterY(x) {
                return H / 2 + Math.sin(x * waveFreq + wavePhase) * waveAmp;
            }

            function init() {
                canvas.width = W;
                canvas.height = H;
                waveFreq = 0.018 + Math.random() * 0.008;
                waveAmp = 34 + Math.random() * 16;
                wavePhase = Math.random() * Math.PI * 2;
                resetPlayerPosition();

                if (animId) cancelAnimationFrame(animId);
                loop();
            }

            function resetPlayerPosition() {
                isDragging = false;
                player.x = 34;
                player.y = getPathCenterY(player.x);
                goal.x = W - 34;
                goal.y = getPathCenterY(goal.x);
                progressBadge.textContent = '进度: 0%';
            }

            // 获取动态巡逻障碍物位置
            function getObstacles() {
                const obs1X = W * 0.42;
                const obs1BaseY = getPathCenterY(obs1X);
                const obs1Y = obs1BaseY + Math.sin(obstaclePhase) * 24;

                const obs2X = W * 0.68;
                const obs2BaseY = getPathCenterY(obs2X);
                const obs2Y = obs2BaseY - Math.cos(obstaclePhase * 1.15) * 24;

                return [
                    { x: obs1X, y: obs1Y, r: 8 },
                    { x: obs2X, y: obs2Y, r: 8 }
                ];
            }

            function draw() {
                const ctx = canvas.getContext('2d');
                ctx.clearRect(0, 0, W, H);

                // 1. 深空背景
                ctx.fillStyle = '#0f172a';
                ctx.fillRect(0, 0, W, H);

                // 2. 绘制安全飞行通道（先画红色危险边界，再画内部深蓝通道）
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';

                // 红色外边界
                ctx.strokeStyle = '#ef4444';
                ctx.lineWidth = (corridorHalfWidth + 4) * 2;
                ctx.beginPath();
                for (let x = 30; x <= W - 30; x += 5) {
                    const y = getPathCenterY(x);
                    if (x === 30) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();

                // 蓝色安全内道
                ctx.strokeStyle = '#1e293b';
                ctx.lineWidth = corridorHalfWidth * 2;
                ctx.stroke();

                // 中心虚线导航轨
                ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
                ctx.lineWidth = 2;
                ctx.setLineDash([6, 6]);
                ctx.stroke();
                ctx.setLineDash([]);

                // 3. 绘制绿色终点传送门
                ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
                ctx.beginPath();
                ctx.arc(goal.x, goal.y, 20, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#10b981';
                ctx.beginPath();
                ctx.arc(goal.x, goal.y, 12, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.font = 'bold 10px sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText('终点', goal.x, goal.y);

                // 4. 绘制巡逻激光红球
                const obstacles = getObstacles();
                obstacles.forEach(ob => {
                    ctx.fillStyle = 'rgba(244, 63, 94, 0.35)';
                    ctx.beginPath();
                    ctx.arc(ob.x, ob.y, ob.r + 5, 0, Math.PI * 2);
                    ctx.fill();

                    ctx.fillStyle = '#f43f5e';
                    ctx.beginPath();
                    ctx.arc(ob.x, ob.y, ob.r, 0, Math.PI * 2);
                    ctx.fill();
                });

                // 5. 绘制玩家发光飞船球
                ctx.fillStyle = isDragging ? 'rgba(56, 189, 248, 0.4)' : 'rgba(99, 102, 241, 0.35)';
                ctx.beginPath();
                ctx.arc(player.x, player.y, playerRadius + 6, 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#38bdf8';
                ctx.beginPath();
                ctx.arc(player.x, player.y, playerRadius, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            function loop() {
                if (AppState.currentMode === 3 && !AppState.isVerified) {
                    obstaclePhase += 0.045;
                    draw();
                    // 如果正在拖拽，也需实时检测动态障碍物碰撞
                    if (isDragging) checkCollisions();
                }
                animId = requestAnimationFrame(loop);
            }

            function getCanvasCoords(clientX, clientY) {
                const rect = canvas.getBoundingClientRect();
                return {
                    x: ((clientX - rect.left) / rect.width) * W,
                    y: ((clientY - rect.top) / rect.height) * H
                };
            }

            function checkCollisions() {
                // 1. 检测是否到达终点
                if (Math.hypot(player.x - goal.x, player.y - goal.y) <= 18) {
                    isDragging = false;
                    progressBadge.textContent = '进度: 100%';
                    handleVerificationSuccess('成功穿越星际弯曲轨道并躲避全部动态激光！');
                    return;
                }

                // 2. 检测是否触碰红墙边界
                const centerY = getPathCenterY(player.x);
                const distFromCenter = Math.abs(player.y - centerY);
                if (player.x < 16 || player.x > W - 16 || distFromCenter > corridorHalfWidth - playerRadius + 3) {
                    failMaze('触碰到红色高压边界，飞船已重置！');
                    return;
                }

                // 3. 检测是否撞上动态巡逻红球
                const obstacles = getObstacles();
                for (const ob of obstacles) {
                    if (Math.hypot(player.x - ob.x, player.y - ob.y) < playerRadius + ob.r - 1) {
                        failMaze('撞上巡逻能量球，飞船已重置！');
                        return;
                    }
                }
            }

            function failMaze(reason) {
                isDragging = false;
                SoundFX.error();
                triggerCardShake();
                setStatus('error', reason);
                resetPlayerPosition();
                draw();
            }

            function onStart(clientX, clientY) {
                if (AppState.isVerified || AppState.currentMode !== 3) return;
                const pos = getCanvasCoords(clientX, clientY);
                // 必须点击在飞船附近才能开始拖拽（防止瞬移作弊）
                if (Math.hypot(pos.x - player.x, pos.y - player.y) <= 28) {
                    isDragging = true;
                    startTimer();
                    SoundFX.pop();
                    Telemetry.record(clientX, clientY);
                    setStatus('active', '小心驾驶！保持在蓝色通道内...');
                }
            }

            function onMove(clientX, clientY) {
                if (!isDragging) return;
                Telemetry.record(clientX, clientY);
                const pos = getCanvasCoords(clientX, clientY);
                player.x = pos.x;
                player.y = pos.y;

                const pct = Math.max(0, Math.min(100, Math.round(((player.x - 34) / (goal.x - 34)) * 100)));
                progressBadge.textContent = `进度: ${pct}%`;
                checkCollisions();
            }

            function onEnd() {
                if (!isDragging) return;
                isDragging = false;
                if (!AppState.isVerified) {
                    setStatus('idle', '中途松手，请按住飞船继续或重新开始');
                    resetPlayerPosition();
                    draw();
                }
            }

            canvas.addEventListener('mousedown', e => onStart(e.clientX, e.clientY));
            window.addEventListener('mousemove', e => onMove(e.clientX, e.clientY));
            window.addEventListener('mouseup', onEnd);

            canvas.addEventListener('touchstart', e => {
                e.preventDefault();
                onStart(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: false });
            window.addEventListener('touchmove', e => {
                if (isDragging) onMove(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            window.addEventListener('touchend', onEnd);

            return { init };
        })();


        /**
         * ============================================================================
         * 模式 4：垃圾分类语义拖拽 (Semantic Category Drag-and-Drop)
         * ============================================================================
         */
        TrashCaptcha = (() => {
            const ITEM_BANK = [
                { id: 'banana', icon: '🍌', name: '香蕉皮', type: 'organic' },
                { id: 'apple', icon: '🍎', name: '吃剩苹果核', type: 'organic' },
                { id: 'fish', icon: '🐟', name: '鱼骨剩饭', type: 'organic' },
                { id: 'bottle', icon: '🧴', name: '空塑料瓶', type: 'recyclable' },
                { id: 'newspaper', icon: '📰', name: '旧报纸杂志', type: 'recyclable' },
                { id: 'can', icon: '🥫', name: '易拉罐', type: 'recyclable' },
                { id: 'battery', icon: '🔋', name: '废旧干电池', type: 'hazardous' },
                { id: 'pill', icon: '💊', name: '过期药品', type: 'hazardous' },
                { id: 'bulb', icon: '💡', name: '废荧光灯管', type: 'hazardous' }
            ];

            const poolEl = document.getElementById('trashItemsPool');
            const bins = document.querySelectorAll('.trash-bin');
            let remainingCount = 0;
            let binCounts = { recyclable: 0, organic: 0, hazardous: 0 };

            // 触摸/鼠标通用自定义拖拽状态
            let activeCard = null;
            let cloneGhost = null;

            function init() {
                poolEl.innerHTML = '';
                binCounts = { recyclable: 0, organic: 0, hazardous: 0 };
                updateBinUI();

                // 随机挑选 4 个物品
                const shuffled = [...ITEM_BANK].sort(() => Math.random() - 0.5).slice(0, 4);
                remainingCount = shuffled.length;

                shuffled.forEach(item => {
                    const card = document.createElement('div');
                    card.className = 'trash-card px-3.5 py-2.5 bg-white rounded-xl shadow-sm border border-slate-200 flex items-center gap-2 cursor-grab active:cursor-grabbing hover:border-indigo-400 hover:shadow transition-all select-none';
                    card.dataset.type = item.type;
                    card.dataset.name = item.name;
                    card.innerHTML = `<span class="text-xl">${item.icon}</span><span class="text-xs sm:text-sm font-semibold text-slate-700">${item.name}</span>`;

                    // 绑定统一指针按下事件
                    card.addEventListener('mousedown', e => startDrag(e, card, e.clientX, e.clientY));
                    card.addEventListener('touchstart', e => {
                        e.preventDefault();
                        startDrag(e, card, e.touches[0].clientX, e.touches[0].clientY);
                    }, { passive: false });

                    poolEl.appendChild(card);
                });
            }

            function updateBinUI() {
                bins.forEach(bin => {
                    const type = bin.dataset.bin;
                    bin.querySelector('.bin-count').textContent = `已投: ${binCounts[type]}`;
                });
            }

            function startDrag(e, card, clientX, clientY) {
                if (AppState.isVerified || AppState.currentMode !== 4) return;
                startTimer();
                SoundFX.pop();
                Telemetry.record(clientX, clientY);
                setStatus('active', `正在分类：${card.dataset.name}...`);

                activeCard = card;
                card.style.opacity = '0.35';

                // 创建跟随手指/鼠标的悬浮替身
                cloneGhost = card.cloneNode(true);
                cloneGhost.style.position = 'fixed';
                cloneGhost.style.zIndex = '9999';
                cloneGhost.style.pointerEvents = 'none';
                cloneGhost.style.opacity = '0.95';
                cloneGhost.style.transform = 'scale(1.08) rotate(3deg)';
                cloneGhost.style.boxShadow = '0 12px 24px rgba(0,0,0,0.18)';
                document.body.appendChild(cloneGhost);

                moveGhost(clientX, clientY);
            }

            function moveGhost(clientX, clientY) {
                if (!cloneGhost) return;
                Telemetry.record(clientX, clientY);
                const rect = cloneGhost.getBoundingClientRect();
                cloneGhost.style.left = `${clientX - rect.width / 2}px`;
                cloneGhost.style.top = `${clientY - rect.height / 2}px`;

                // 高亮悬停的垃圾桶
                bins.forEach(bin => {
                    const bRect = bin.getBoundingClientRect();
                    const isOver = clientX >= bRect.left && clientX <= bRect.right && clientY >= bRect.top && clientY <= bRect.bottom;
                    bin.classList.toggle('scale-105', isOver);
                    bin.classList.toggle('ring-4', isOver);
                    bin.classList.toggle('ring-indigo-300', isOver);
                });
            }

            function endDrag(clientX, clientY) {
                if (!activeCard || !cloneGhost) return;

                let droppedBin = null;
                bins.forEach(bin => {
                    bin.classList.remove('scale-105', 'ring-4', 'ring-indigo-300');
                    const bRect = bin.getBoundingClientRect();
                    if (clientX >= bRect.left && clientX <= bRect.right && clientY >= bRect.top && clientY <= bRect.bottom) {
                        droppedBin = bin;
                    }
                });

                if (droppedBin) {
                    const targetType = droppedBin.dataset.bin;
                    const itemType = activeCard.dataset.type;
                    const itemName = activeCard.dataset.name;

                    if (targetType === itemType) {
                        SoundFX.snap();
                        activeCard.remove();
                        binCounts[targetType]++;
                        updateBinUI();
                        remainingCount--;
                        setStatus('active', `正确！“${itemName}”已投入对应垃圾桶（剩余 ${remainingCount} 个）`);

                        if (remainingCount === 0) {
                            handleVerificationSuccess('4 项生活垃圾全部精准分类，语义认知校验通过！');
                        }
                    } else {
                        SoundFX.error();
                        triggerCardShake();
                        activeCard.style.opacity = '1';
                        setStatus('error', `分类错误！“${itemName}”不属于该垃圾桶`);
                    }
                } else {
                    activeCard.style.opacity = '1';
                    setStatus('idle', '请将物品拖入下方的分类垃圾桶中');
                }

                cloneGhost.remove();
                cloneGhost = null;
                activeCard = null;
            }

            window.addEventListener('mousemove', e => {
                if (activeCard) moveGhost(e.clientX, e.clientY);
            });
            window.addEventListener('mouseup', e => {
                if (activeCard) endDrag(e.clientX, e.clientY);
            });
            window.addEventListener('touchmove', e => {
                if (activeCard) moveGhost(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            window.addEventListener('touchend', e => {
                if (activeCard) endDrag(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
            });

            return { init };
        })();


        /**
         * ============================================================================
         * 模式 5：物理天平配重拖拽 (Physics Balance Scale Drag)
         * ============================================================================
         */
        ScaleCaptcha = (() => {
            const beamEl = document.getElementById('scaleBeam');
            const leftPanEl = document.getElementById('leftPan');
            const rightPanEl = document.getElementById('rightPan');
            const rightDropZone = document.getElementById('rightPanDropZone');
            const rightWeightsContainer = document.getElementById('rightPanWeights');
            const warehouseEl = document.getElementById('weightsWarehouse');

            const leftWeightDisplay = document.getElementById('leftWeightDisplay');
            const leftBlockLabel = document.getElementById('leftBlockLabel');
            const rightWeightDisplay = document.getElementById('rightWeightDisplay');
            const angleTag = document.getElementById('balanceAngleTag');

            let targetWeight = 15;
            let placedWeights = []; // 存放已放到右盘的砝码对象 { id, weight, color }
            let availableWeights = [];
            let activeDragItem = null;
            let dragGhost = null;

            const COLORS = [
                'from-indigo-500 to-indigo-600 border-indigo-700',
                'from-emerald-500 to-emerald-600 border-emerald-700',
                'from-sky-500 to-sky-600 border-sky-700',
                'from-purple-500 to-purple-600 border-purple-700',
                'from-rose-500 to-rose-600 border-rose-700'
            ];

            function init() {
                placedWeights = [];
                // 生成 5 个候选砝码，保证至少有一个子集之和等于 targetWeight
                const pool = [2, 3, 4, 5, 6, 7, 8, 9, 10];
                const picked = pool.sort(() => Math.random() - 0.5).slice(0, 5).sort((a, b) => a - b);

                // 随机挑 2 或 3 个砝码之和作为左侧目标重量
                const subsetCount = Math.random() > 0.45 ? 2 : 3;
                const subset = [...picked].sort(() => Math.random() - 0.5).slice(0, subsetCount);
                targetWeight = subset.reduce((sum, w) => sum + w, 0);

                availableWeights = picked.map((w, idx) => ({
                    id: `w_${idx}_${Date.now()}`,
                    weight: w,
                    color: COLORS[idx % COLORS.length],
                    used: false
                }));

                leftWeightDisplay.textContent = targetWeight;
                leftBlockLabel.textContent = `${targetWeight}kg`;
                renderWarehouse();
                renderRightPan();
                updatePhysicsTilt(false);
            }

            function renderWarehouse() {
                warehouseEl.innerHTML = '';
                availableWeights.forEach(item => {
                    if (item.used) return;
                    const btn = document.createElement('div');
                    btn.className = `w-12 h-11 rounded-t-xl rounded-b-md bg-gradient-to-b ${item.color} border text-white font-bold text-xs flex flex-col items-center justify-center shadow cursor-grab active:cursor-grabbing hover:scale-105 transition-transform select-none`;
                    btn.innerHTML = `<div class="w-3.5 h-1 bg-white/40 rounded-full mb-0.5"></div><span>${item.weight}kg</span>`;

                    btn.addEventListener('mousedown', e => startDrag(item, e.clientX, e.clientY));
                    btn.addEventListener('touchstart', e => {
                        e.preventDefault();
                        startDrag(item, e.touches[0].clientX, e.touches[0].clientY);
                    }, { passive: false });

                    warehouseEl.appendChild(btn);
                });
            }

            function renderRightPan() {
                rightWeightsContainer.innerHTML = '';
                placedWeights.forEach(item => {
                    const chip = document.createElement('button');
                    chip.title = '点击取下该砝码';
                    chip.className = `px-1.5 py-1 rounded bg-gradient-to-b ${item.color} border text-white font-bold text-[10px] shadow-sm pointer-events-auto hover:opacity-85 active:scale-90 transition`;
                    chip.textContent = `${item.weight}kg`;
                    chip.addEventListener('click', () => {
                        if (AppState.isVerified) return;
                        SoundFX.pop();
                        item.used = false;
                        placedWeights = placedWeights.filter(w => w.id !== item.id);
                        renderWarehouse();
                        renderRightPan();
                        updatePhysicsTilt(true);
                    });
                    rightWeightsContainer.appendChild(chip);
                });
            }

            function updatePhysicsTilt(checkPass = true) {
                const rightTotal = placedWeights.reduce((sum, w) => sum + w.weight, 0);
                rightWeightDisplay.textContent = rightTotal;

                // 计算力矩倾角：左侧重则逆时针倾斜（负角度），右侧重则顺时针倾斜（正角度）
                const diff = rightTotal - targetWeight;
                const angleDeg = Math.max(-18, Math.min(18, diff * 1.45));

                beamEl.style.transform = `rotate(${angleDeg}deg)`;
                // 托盘反向旋转以保持垂直悬挂物理效果
                leftPanEl.style.transform = `rotate(${-angleDeg}deg)`;
                rightPanEl.style.transform = `rotate(${-angleDeg}deg)`;

                if (diff === 0) {
                    angleTag.textContent = '⚖️ 完美平衡 0.0°';
                    angleTag.className = 'px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-700 font-bold';
                    if (checkPass) {
                        setTimeout(() => {
                            handleVerificationSuccess(`左右托盘均达 ${targetWeight}kg，天平力矩完美归零！`);
                        }, 420);
                    }
                } else if (diff < 0) {
                    angleTag.textContent = `↙ 左侧偏重 (${Math.abs(diff)}kg)`;
                    angleTag.className = 'px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 font-medium';
                    if (checkPass) setStatus('active', `还差 ${Math.abs(diff)}kg 即可平衡`);
                } else {
                    angleTag.textContent = `↘ 右侧过重 (+${diff}kg)`;
                    angleTag.className = 'px-2.5 py-1 rounded-lg bg-rose-100 text-rose-700 font-medium';
                    if (checkPass) {
                        SoundFX.error();
                        setStatus('error', `右侧超重 ${diff}kg！点击托盘上的砝码可取下`);
                    }
                }
            }

            function startDrag(item, clientX, clientY) {
                if (AppState.isVerified || AppState.currentMode !== 5) return;
                startTimer();
                SoundFX.pop();
                Telemetry.record(clientX, clientY);
                activeDragItem = item;

                dragGhost = document.createElement('div');
                dragGhost.className = `w-12 h-11 rounded-t-xl rounded-b-md bg-gradient-to-b ${item.color} border text-white font-bold text-xs flex flex-col items-center justify-center shadow-xl pointer-events-none`;
                dragGhost.style.position = 'fixed';
                dragGhost.style.zIndex = '9999';
                dragGhost.innerHTML = `<span>${item.weight}kg</span>`;
                document.body.appendChild(dragGhost);
                moveGhost(clientX, clientY);
            }

            function moveGhost(clientX, clientY) {
                if (!dragGhost) return;
                Telemetry.record(clientX, clientY);
                dragGhost.style.left = `${clientX - 24}px`;
                dragGhost.style.top = `${clientY - 22}px`;

                // 检测是否靠近右侧托盘区域
                const panRect = rightPanEl.getBoundingClientRect();
                const isNear = clientX >= panRect.left - 35 && clientX <= panRect.right + 35 &&
                               clientY >= panRect.top - 45 && clientY <= panRect.bottom + 35;
                rightDropZone.classList.toggle('ring-indigo-400', isNear);
                rightDropZone.classList.toggle('scale-110', isNear);
            }

            function endDrag(clientX, clientY) {
                if (!activeDragItem || !dragGhost) return;
                rightDropZone.classList.remove('ring-indigo-400', 'scale-110');

                const panRect = rightPanEl.getBoundingClientRect();
                const isDroppedOnPan = clientX >= panRect.left - 45 && clientX <= panRect.right + 45 &&
                                       clientY >= panRect.top - 60 && clientY <= panRect.bottom + 45;

                if (isDroppedOnPan) {
                    SoundFX.snap();
                    activeDragItem.used = true;
                    placedWeights.push(activeDragItem);
                    renderWarehouse();
                    renderRightPan();
                    updatePhysicsTilt(true);
                }

                dragGhost.remove();
                dragGhost = null;
                activeDragItem = null;
            }

            window.addEventListener('mousemove', e => {
                if (activeDragItem) moveGhost(e.clientX, e.clientY);
            });
            window.addEventListener('mouseup', e => {
                if (activeDragItem) endDrag(e.clientX, e.clientY);
            });
            window.addEventListener('touchmove', e => {
                if (activeDragItem) moveGhost(e.touches[0].clientX, e.touches[0].clientY);
            }, { passive: true });
            window.addEventListener('touchend', e => {
                if (activeDragItem) endDrag(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
            });

            return { init };
        })();
  }

  const FIVE_HTML = {
    1: `                    <div id="mode1View" class="w-full flex flex-col items-center">
                        <div class="relative w-full max-w-[360px] rounded-2xl overflow-hidden shadow-inner border border-zinc-700 bg-zinc-800">
                            <canvas id="puzzleBgCanvas" class="w-full h-auto block"></canvas>
                            <canvas id="puzzlePieceCanvas" class="absolute top-0 left-0 h-full pointer-events-none drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"></canvas>
                        </div>
                        <!-- 滑块轨道 -->
                        <div id="sliderTrack1" class="relative w-full max-w-[360px] h-12 mt-4 bg-zinc-800 rounded-xl border border-zinc-700 flex items-center justify-center overflow-hidden touch-none-zone">
                            <div id="sliderFill1" class="absolute left-0 top-0 bottom-0 bg-indigo-500/20 w-0 pointer-events-none transition-colors"></div>
                            <span id="sliderText1" class="text-xs sm:text-sm text-zinc-400 font-medium pointer-events-none shimmer-bar">向右拖动滑块填充拼图 →</span>
                            <div id="sliderThumb1" class="absolute left-0 top-0 bottom-0 w-12 bg-zinc-900 rounded-xl shadow-md border border-zinc-700 flex items-center justify-center cursor-grab active:cursor-grabbing text-indigo-600 font-bold text-lg hover:bg-indigo-50 transition-colors">
                                ➔
                            </div>
                        </div>
                    </div>
`,
    2: `                    <div id="mode2View" class="w-full flex flex-col items-center">
                        <div class="relative w-48 h-48 sm:w-52 sm:h-52 rounded-full p-2 bg-gradient-to-tr from-zinc-800 to-zinc-900 shadow-inner border-4 border-white flex items-center justify-center">
                            <!-- 顶部 0° 标准刻度指示针 -->
                            <div class="absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center">
                                <span class="text-[10px] font-bold bg-indigo-600 text-white px-1.5 py-0.2 rounded">正上方 0°</span>
                                <div class="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-t-[8px] border-t-indigo-600"></div>
                            </div>
                            <!-- 旋转画布 -->
                            <canvas id="rotateCanvas" class="w-full h-full rounded-full shadow-md bg-zinc-900"></canvas>
                        </div>
                        <!-- 角度滑块轨道 -->
                        <div id="sliderTrack2" class="relative w-full max-w-[360px] h-12 mt-5 bg-zinc-800 rounded-xl border border-zinc-700 flex items-center justify-center overflow-hidden touch-none-zone">
                            <div id="sliderFill2" class="absolute left-0 top-0 bottom-0 bg-purple-500/20 w-0 pointer-events-none"></div>
                            <span id="sliderText2" class="text-xs sm:text-sm text-zinc-400 font-medium pointer-events-none">拖动滑块旋转小火箭至正上方 ↻</span>
                            <div id="sliderThumb2" class="absolute left-0 top-0 bottom-0 w-12 bg-zinc-900 rounded-xl shadow-md border border-zinc-700 flex items-center justify-center cursor-grab active:cursor-grabbing text-purple-600 font-bold text-lg">
                                ↻
                            </div>
                        </div>
                    </div>
`,
    3: `                    <div id="mode3View" class="w-full flex flex-col items-center">
                        <div class="relative w-full max-w-[380px] rounded-2xl overflow-hidden border-2 border-zinc-700 bg-slate-900 shadow-inner touch-none-zone">
                            <canvas id="mazeCanvas" class="w-full h-auto block cursor-pointer"></canvas>
                            <div class="absolute top-2.5 left-3 right-3 flex justify-between items-center pointer-events-none text-[11px] font-medium">
                                <span class="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">按住飞船沿蓝色通道飞行</span>
                                <span id="mazeProgressBadge" class="px-2 py-0.5 rounded bg-slate-800/80 text-slate-300">进度: 0%</span>
                            </div>
                        </div>
                    </div>
`,
    4: `                    <div id="mode4View" class="w-full flex flex-col items-center gap-5">
                        <!-- 待分类物品池 -->
                        <div id="trashItemsPool" class="w-full min-h-[88px] p-3 rounded-2xl bg-zinc-900 border border-dashed border-zinc-600 flex flex-wrap items-center justify-center gap-3 touch-none-zone">
                            <!-- 动态生成可拖拽卡片 -->
                        </div>
                        <!-- 三个目标垃圾桶 -->
                        <div id="trashBinsGrid" class="w-full grid grid-cols-3 gap-2.5 sm:gap-3">
                            <div data-bin="recyclable" class="trash-bin flex flex-col items-center justify-center p-3 rounded-2xl bg-blue-950/60 border-2 border-blue-500/50 transition-all">
                                <span class="text-2xl sm:text-3xl mb-1">♻️</span>
                                <span class="text-xs sm:text-sm font-bold text-blue-300">可回收物</span>
                                <span class="text-[10px] text-blue-400 mt-0.5">纸张/塑料/玻璃</span>
                                <div class="bin-count mt-1.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300">已投: 0</div>
                            </div>
                            <div data-bin="organic" class="trash-bin flex flex-col items-center justify-center p-3 rounded-2xl bg-emerald-950/60 border-2 border-emerald-500/50 transition-all">
                                <span class="text-2xl sm:text-3xl mb-1">🥬</span>
                                <span class="text-xs sm:text-sm font-bold text-emerald-300">厨余垃圾</span>
                                <span class="text-[10px] text-emerald-400 mt-0.5">果皮/剩菜/骨头</span>
                                <div class="bin-count mt-1.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">已投: 0</div>
                            </div>
                            <div data-bin="hazardous" class="trash-bin flex flex-col items-center justify-center p-3 rounded-2xl bg-rose-950/60 border-2 border-rose-500/50 transition-all">
                                <span class="text-2xl sm:text-3xl mb-1">🔋</span>
                                <span class="text-xs sm:text-sm font-bold text-rose-300">有害垃圾</span>
                                <span class="text-[10px] text-rose-400 mt-0.5">电池/灯管/过期药</span>
                                <div class="bin-count mt-1.5 text-xs font-semibold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300">已投: 0</div>
                            </div>
                        </div>
                    </div>
`,
    5: `                    <div id="mode5View" class="w-full flex flex-col items-center">
                        <!-- 天平视觉展示舞台 -->
                        <div class="relative w-full h-48 bg-gradient-to-b from-zinc-900 to-zinc-950 rounded-2xl border border-zinc-700/80 flex flex-col items-center justify-end pb-4 overflow-hidden">
                            <!-- 顶部状态提示 -->
                            <div class="absolute top-3 left-3 right-3 flex justify-between items-center text-xs">
                                <span class="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 font-semibold">左侧目标: <strong id="leftWeightDisplay">15</strong> kg</span>
                                <span id="balanceAngleTag" class="px-2.5 py-1 rounded-lg bg-zinc-800/80 text-zinc-200 font-medium">倾斜中...</span>
                                <span class="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 font-semibold">右侧当前: <strong id="rightWeightDisplay">0</strong> kg</span>
                            </div>

                            <!-- 旋转横梁组件 -->
                            <div id="scaleBeam" class="scale-beam relative w-64 sm:w-72 h-2.5 bg-slate-700 rounded-full z-10 mb-14 flex justify-between items-center">
                                <!-- 左侧托盘（固定目标砝码） -->
                                <div id="leftPan" class="scale-pan-counter relative -left-2 top-1 flex flex-col items-center">
                                    <div class="w-0.5 h-8 bg-slate-400"></div>
                                    <div class="w-20 h-3 bg-amber-500 rounded-b-lg shadow-sm"></div>
                                    <!-- 左侧红色大砝码 -->
                                    <div class="absolute bottom-3 w-12 h-11 bg-gradient-to-b from-amber-500 to-amber-600 rounded-t-lg rounded-b-sm border border-amber-700 flex flex-col items-center justify-center text-white shadow">
                                        <div class="w-4 h-1.5 bg-amber-300 rounded-full mb-0.5"></div>
                                        <span id="leftBlockLabel" class="text-xs font-bold">15kg</span>
                                    </div>
                                </div>

                                <!-- 中心支点轴 -->
                                <div class="w-4 h-4 rounded-full bg-indigo-500 border-2 border-white shadow"></div>

                                <!-- 右侧托盘（可放置用户拖拽砝码） -->
                                <div id="rightPan" class="scale-pan-counter relative -right-2 top-1 flex flex-col items-center">
                                    <div class="w-0.5 h-8 bg-slate-400"></div>
                                    <div id="rightPanDropZone" class="w-24 h-4 bg-indigo-500 rounded-b-lg shadow-sm transition-all ring-2 ring-transparent"></div>
                                    <!-- 放置后的砝码堆叠区 -->
                                    <div id="rightPanWeights" class="absolute bottom-4 flex flex-wrap-reverse justify-center gap-0.5 w-24 pointer-events-none"></div>
                                </div>
                            </div>

                            <!-- 中心底座支柱 -->
                            <div class="absolute bottom-4 w-3 h-16 bg-slate-600 rounded-t-md"></div>
                            <div class="w-28 h-3 bg-slate-700 rounded-full shadow"></div>
                        </div>

                        <!-- 底部可选砝码仓库 -->
                        <div class="w-full mt-3">
                            <p class="text-xs text-zinc-400 text-center mb-2">将下方砝码拖入右侧托盘（点击已放砝码可取下）</p>
                            <div id="weightsWarehouse" class="flex flex-wrap items-center justify-center gap-2.5 p-2.5 rounded-2xl bg-zinc-800/80 border border-zinc-700 min-h-[62px] touch-none-zone">
                                <!-- 动态生成砝码 -->
                            </div>
                        </div>
                    </div>`,
  };
  const fiveMounted = {};
  const twentyMounted = {};
  const FIVE_MODULES = [null, () => PuzzleCaptcha, () => RotationCaptcha, () => MazeCaptcha, () => TrashCaptcha, () => ScaleCaptcha];
  let fiveBuilt = false;
  let current = null;

  function ensureFive(root) {
    if (fiveBuilt) return;
    const holder = document.createElement('div');
    holder.className = 'w-full flex flex-col items-center';
    holder.innerHTML = [1, 2, 3, 4, 5].map(n =>
      `<div data-five-mode="${n}" style="display:none" class="w-full flex flex-col items-center">${FIVE_HTML[n]}</div>`
    ).join('');
    root.appendChild(holder);
    buildFiveModules();
    for (let n = 1; n <= 5; n++) fiveMounted[n] = holder.querySelector(`[data-five-mode="${n}"]`);
    fiveBuilt = true;
  }

  const clear = (el) => { el.innerHTML = ''; };

  function leave() {
    if (!current) return;
    if (current.group === 'five') {
      current.el.style.display = 'none';
      AppState.currentMode = 0;
    } else {
      try { current.cleanup && current.cleanup(); } catch (e) {}
      current.el.remove();
      delete twentyMounted[current.mode];
    }
    current = null;
    if (statusEl) statusEl.textContent = '';
  }

  window.initExtraCaptcha = function (mode, root, onVerified, status) {
    leave();
    host = root;
    statusEl = status || null;
    notify = onVerified || (() => {});
    verified = false;
    notify(false);
    State.isStageSolved = false;
    State.currentId = 0;

    if (mode.startsWith('f')) {
      const n = Number(mode.slice(1));
      ensureFive(root);
      const item = fiveMounted[n];
      item.style.display = '';
      AppState.currentMode = n;
      if (item.dataset.solved !== '1') FIVE_MODULES[n]().init();
      if (item.dataset.solved === '1') {
        verified = true;
        AppState.isVerified = true;
        setStatus('success', '验证通过');
        notify(true);
      } else {
        AppState.isVerified = false;
      }
      current = { group: 'five', mode, el: item };
    } else {
      const n = Number(mode.slice(1));
      const cfg = CAPTCHAS.find(c => c.id === n);
      if (!cfg) return () => {};
      const el = document.createElement('div');
      el.className = 'w-full';
      root.appendChild(el);
      const cleanup = cfg.mount(el);
      twentyMounted[mode] = el;
      current = { group: 'twenty', mode, el, cleanup };
    }
    return () => leave();
  };
})();
